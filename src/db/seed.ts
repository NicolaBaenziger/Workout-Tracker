import { db, seedDefaultExercises, type TrainingDB } from './db'
import { calculateWeekTarget, didHitWeekTarget, type WeekPerformance } from '../lib/progression'
import type { Exercise, Mesocycle, MesocycleExercise, Routine, Workout, WorkoutExercise, WorkoutSet } from '../types'

const DAY_MS = 24 * 60 * 60 * 1000
const WEEK_MS = 7 * DAY_MS

/** A few extra exercises beyond DEFAULT_EXERCISES, added only for variety in the exercise list. */
const EXTRA_EXERCISES: Omit<Exercise, 'id'>[] = [
  { name: 'Leg Press', muscleGroup: 'Legs' },
  { name: 'Lat Pulldown', muscleGroup: 'Back' },
  { name: 'Dumbbell Lunge', muscleGroup: 'Legs' },
]

/** Guarantees the default + extra exercises exist, and returns a name -> id lookup for them. */
async function ensureExercises(database: TrainingDB): Promise<Map<string, number>> {
  await seedDefaultExercises(database)

  const existing = await database.exercises.toArray()
  const existingNames = new Set(existing.map((e) => e.name))
  const toAdd = EXTRA_EXERCISES.filter((e) => !existingNames.has(e.name))
  if (toAdd.length > 0) await database.exercises.bulkAdd(toAdd)

  const all = await database.exercises.toArray()
  const byName = new Map<string, number>()
  for (const exercise of all) {
    if (exercise.id !== undefined) byName.set(exercise.name, exercise.id)
  }
  return byName
}

function repeatSets(count: number, reps: number, weight: number): WorkoutSet[] {
  return Array.from({ length: count }, () => ({ reps, weight, completed: true }))
}

/**
 * Sets for one exercise on one mesocycle week: all prescribed sets at target reps/weight when
 * `hit` is true, or one fewer completed set (a straightforward miss) otherwise.
 */
function buildMesoSets(targetSets: number, repRangeMin: number, repRangeMax: number, weight: number, hit: boolean): WorkoutSet[] {
  if (hit) {
    return Array.from({ length: targetSets }, (_, i) => ({
      reps: i === targetSets - 1 ? repRangeMin : repRangeMax,
      weight,
      completed: true,
    }))
  }
  if (targetSets > 1) {
    return Array.from({ length: targetSets - 1 }, () => ({ reps: repRangeMin, weight, completed: true }))
  }
  return [{ reps: Math.max(repRangeMin - 1, 1), weight, completed: true }]
}

/**
 * Walks one mesocycle exercise week by week, computing each week's target the same way the app
 * does (calculateWeekTarget fed by the running hit/miss history), and logs a matching set of
 * WorkoutSets. `missWeek`, if given, deliberately logs that single week as a miss so the
 * autoregulation "hold" behavior shows up in the next week's target.
 */
function buildExerciseWeeklySets(
  exercise: MesocycleExercise,
  weeks: number[],
  durationWeeks: number,
  missWeek?: number,
): Map<number, WorkoutExercise> {
  const history: WeekPerformance[] = []
  const byWeek = new Map<number, WorkoutExercise>()
  for (const week of weeks) {
    const target = calculateWeekTarget(exercise, week, { durationWeeks, history })
    const hit = week !== missWeek
    const sets = buildMesoSets(target.targetSets, target.repRangeMin, target.repRangeMax, target.targetWeight, hit)
    history.push({ week, hitTarget: didHitWeekTarget(sets, target.repRangeMin, target.targetSets) })
    byWeek.set(week, { exerciseId: exercise.exerciseId, sets })
  }
  return byWeek
}

/**
 * Only seeds routines/mesocycles/workouts + a handful of extra exercises when the app has none of
 * its own yet (dev-only convenience, see main.ts). Returns whether it actually seeded anything.
 */
export async function seedSampleData(database: TrainingDB = db): Promise<boolean> {
  const [routineCount, mesocycleCount, workoutCount] = await Promise.all([
    database.routines.count(),
    database.mesocycles.count(),
    database.workouts.count(),
  ])
  if (routineCount > 0 || mesocycleCount > 0 || workoutCount > 0) return false

  const ids = await ensureExercises(database)
  const exerciseId = (name: string): number => {
    const id = ids.get(name)
    if (id === undefined) throw new Error(`seedSampleData: missing expected exercise "${name}"`)
    return id
  }

  // --- Routines -------------------------------------------------------
  const pushDay: Omit<Routine, 'id'> = {
    name: 'Push Day',
    exercises: [
      { exerciseId: exerciseId('Bench Press'), targetSets: 4, targetReps: 8, targetWeight: 60 },
      { exerciseId: exerciseId('Overhead Press'), targetSets: 3, targetReps: 8, targetWeight: 35 },
      { exerciseId: exerciseId('Tricep Pushdown'), targetSets: 3, targetReps: 12, targetWeight: 25 },
    ],
  }
  const pullDay: Omit<Routine, 'id'> = {
    name: 'Pull Day',
    exercises: [
      { exerciseId: exerciseId('Barbell Row'), targetSets: 4, targetReps: 8, targetWeight: 55 },
      { exerciseId: exerciseId('Pull-up'), targetSets: 3, targetReps: 8 },
      { exerciseId: exerciseId('Bicep Curl'), targetSets: 3, targetReps: 12, targetWeight: 15 },
    ],
  }
  const pushDayId = await database.routines.add(pushDay as Routine)
  const pullDayId = await database.routines.add(pullDay as Routine)

  // --- Mesocycles -------------------------------------------------------
  const now = Date.now()
  const activeDurationWeeks = 6
  const activeStartMs = now - 3 * WEEK_MS
  const activeStartDate = new Date(activeStartMs).toISOString()

  const dayASquat: MesocycleExercise = {
    exerciseId: exerciseId('Squat'),
    targetSets: 4,
    repRangeMin: 5,
    repRangeMax: 8,
    startWeight: 80,
    weightIncrementPerWeek: 2.5,
    progressionType: 'linear',
  }
  const dayABench: MesocycleExercise = {
    exerciseId: exerciseId('Bench Press'),
    targetSets: 4,
    repRangeMin: 5,
    repRangeMax: 8,
    startWeight: 60,
    weightIncrementPerWeek: 1.25,
    progressionType: 'linear',
  }
  const dayBDeadlift: MesocycleExercise = {
    exerciseId: exerciseId('Deadlift'),
    targetSets: 3,
    repRangeMin: 4,
    repRangeMax: 6,
    startWeight: 100,
    weightIncrementPerWeek: 2.5,
    progressionType: 'linear',
  }
  const dayBOhp: MesocycleExercise = {
    exerciseId: exerciseId('Overhead Press'),
    targetSets: 3,
    repRangeMin: 6,
    repRangeMax: 10,
    startWeight: 40,
    weightIncrementPerWeek: 1.25,
    progressionType: 'linear',
  }

  const activeMesocycle: Omit<Mesocycle, 'id'> = {
    name: 'Strength Block',
    startDate: activeStartDate,
    durationWeeks: activeDurationWeeks,
    status: 'active',
    days: [
      { dayLabel: 'Day A', exercises: [dayASquat, dayABench] },
      { dayLabel: 'Day B', exercises: [dayBDeadlift, dayBOhp] },
    ],
  }

  const completedStartDate = new Date(now - 12 * WEEK_MS).toISOString()
  const completedMesocycle: Omit<Mesocycle, 'id'> = {
    name: 'Base Building',
    startDate: completedStartDate,
    durationWeeks: 4,
    status: 'completed',
    days: [
      {
        dayLabel: 'Full Body',
        exercises: [
          {
            exerciseId: exerciseId('Squat'),
            targetSets: 3,
            repRangeMin: 8,
            repRangeMax: 12,
            startWeight: 60,
            weightIncrementPerWeek: 2.5,
            progressionType: 'linear',
          },
          {
            exerciseId: exerciseId('Overhead Press'),
            targetSets: 3,
            repRangeMin: 8,
            repRangeMax: 12,
            startWeight: 30,
            weightIncrementPerWeek: 1.25,
            progressionType: 'linear',
          },
        ],
      },
    ],
  }

  const activeMesocycleId = await database.mesocycles.add(activeMesocycle as Mesocycle)
  await database.mesocycles.add(completedMesocycle as Mesocycle)

  // --- Workout history -------------------------------------------------------
  const workouts: Omit<Workout, 'id'>[] = []

  // Clamp any computed date to "now minus a couple hours" so the current, in-progress week's
  // session never lands in the future.
  const clampedDate = (ms: number): string => new Date(Math.min(ms, now - 2 * 60 * 60 * 1000)).toISOString()
  const mesoDate = (week: number, dayOffsetDays: number): string => clampedDate(activeStartMs + (week - 1) * WEEK_MS + dayOffsetDays * DAY_MS)

  // Day A has run every week so far, including the just-started current week. Day B hasn't hit
  // its current-week session yet. Deadlift's week-2 session is a deliberate miss (one set short),
  // so week 3's target holds instead of advancing while Overhead Press keeps progressing normally.
  const dayAWeeks = [1, 2, 3, 4]
  const dayBWeeks = [1, 2, 3]

  const squatByWeek = buildExerciseWeeklySets(dayASquat, dayAWeeks, activeDurationWeeks)
  const benchByWeek = buildExerciseWeeklySets(dayABench, dayAWeeks, activeDurationWeeks)
  const deadliftByWeek = buildExerciseWeeklySets(dayBDeadlift, dayBWeeks, activeDurationWeeks, 2)
  const ohpByWeek = buildExerciseWeeklySets(dayBOhp, dayBWeeks, activeDurationWeeks)

  for (const week of dayAWeeks) {
    workouts.push({
      date: mesoDate(week, 1),
      name: `${activeMesocycle.name} — Day A`,
      source: { type: 'mesocycle', refId: activeMesocycleId, dayLabel: 'Day A', week },
      exercises: [squatByWeek.get(week)!, benchByWeek.get(week)!],
    })
  }
  for (const week of dayBWeeks) {
    workouts.push({
      date: mesoDate(week, 3),
      name: `${activeMesocycle.name} — Day B`,
      source: { type: 'mesocycle', refId: activeMesocycleId, dayLabel: 'Day B', week },
      exercises: [deadliftByWeek.get(week)!, ohpByWeek.get(week)!],
    })
  }

  // Routine-sourced sessions from the weeks before the mesocycle started, plus a couple sprinkled
  // through it — weights ramp up across sessions so StatsView's charts show a real trend and
  // findPRs picks up new maxes along the way.
  const isoDaysAgo = (days: number): string => clampedDate(now - days * DAY_MS)
  const pushOffsets = [35, 28, 14, 6]
  const benchWeights = [55, 57.5, 60, 62.5]
  const benchReps = [8, 8, 7, 8]
  const ohpWeights = [30, 30, 32.5, 32.5]
  const ohpReps = [8, 8, 7, 8]
  const tricepWeights = [20, 20, 22.5, 25]
  const tricepReps = [12, 12, 10, 12]

  pushOffsets.forEach((daysAgo, i) => {
    workouts.push({
      date: isoDaysAgo(daysAgo),
      name: 'Push Day',
      source: { type: 'routine', refId: pushDayId },
      exercises: [
        { exerciseId: exerciseId('Bench Press'), sets: repeatSets(4, benchReps[i], benchWeights[i]) },
        { exerciseId: exerciseId('Overhead Press'), sets: repeatSets(3, ohpReps[i], ohpWeights[i]) },
        { exerciseId: exerciseId('Tricep Pushdown'), sets: repeatSets(3, tricepReps[i], tricepWeights[i]) },
      ],
    })
  })

  const pullOffsets = [33, 26, 12, 3]
  const rowWeights = [50, 52.5, 55, 57.5]
  const rowReps = [8, 8, 7, 8]
  const pullupReps = [6, 7, 7, 8]
  const curlWeights = [12, 12, 14, 15]
  const curlReps = [10, 10, 10, 12]

  pullOffsets.forEach((daysAgo, i) => {
    workouts.push({
      date: isoDaysAgo(daysAgo),
      name: 'Pull Day',
      source: { type: 'routine', refId: pullDayId },
      exercises: [
        { exerciseId: exerciseId('Barbell Row'), sets: repeatSets(4, rowReps[i], rowWeights[i]) },
        { exerciseId: exerciseId('Pull-up'), sets: repeatSets(3, pullupReps[i], 0) },
        { exerciseId: exerciseId('Bicep Curl'), sets: repeatSets(3, curlReps[i], curlWeights[i]) },
      ],
    })
  })

  await database.workouts.bulkAdd(workouts as Workout[])

  return true
}
