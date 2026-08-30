import type { MesocycleExercise, Workout, WorkoutSet } from '../types'

const MS_PER_WEEK = 7 * 24 * 60 * 60 * 1000

/** Weight is cut by this fraction on a mesocycle's final week, as a simple built-in deload. */
const DELOAD_FACTOR = 0.9

export interface WeekTarget {
  week: number
  targetWeight: number
  repRangeMin: number
  repRangeMax: number
  targetSets: number
  isDeload: boolean
}

export interface WeekPerformance {
  week: number
  hitTarget: boolean
}

export interface ProgressionContext {
  /** Total length of the mesocycle; the final week is treated as a deload. */
  durationWeeks: number
  /** Logged results for prior weeks of this exercise, used to hold weight after a missed week. */
  history?: WeekPerformance[]
}

/**
 * Whether all prescribed sets were completed and every one met the week's minimum rep target.
 * Returns false (treated as a miss by calculateWeekTarget's autoregulation — it holds rather than
 * advances) if fewer than targetSets were completed, even if the ones logged hit their reps.
 */
export function didHitWeekTarget(sets: WorkoutSet[], repRangeMin: number, targetSets: number): boolean {
  const completed = sets.filter((s) => s.completed)
  if (completed.length < targetSets) return false
  return completed.every((s) => s.reps >= repRangeMin)
}

/**
 * Builds the per-week hit/miss history for one exercise on one mesocycle day, from logged workouts.
 * Feeds calculateWeekTarget's autoregulation — it doesn't advance weight past a week that was missed.
 * If more than one workout was logged for the same week, the most recently dated one wins.
 */
export function buildWeekPerformanceHistory(
  workouts: Workout[],
  mesocycleId: number,
  dayLabel: string,
  exerciseId: number,
  repRangeMin: number,
  targetSets: number,
): WeekPerformance[] {
  const byWeek = new Map<number, { date: string; hitTarget: boolean }>()
  for (const workout of workouts) {
    if (workout.source.type !== 'mesocycle') continue
    if (workout.source.refId !== mesocycleId || workout.source.dayLabel !== dayLabel) continue
    const exercise = workout.exercises.find((e) => e.exerciseId === exerciseId)
    if (!exercise) continue

    const week = workout.source.week
    const existing = byWeek.get(week)
    if (!existing || new Date(workout.date).getTime() >= new Date(existing.date).getTime()) {
      byWeek.set(week, { date: workout.date, hitTarget: didHitWeekTarget(exercise.sets, repRangeMin, targetSets) })
    }
  }
  return Array.from(byWeek, ([week, { hitTarget }]) => ({ week, hitTarget }))
}

/**
 * Weekly target weight, with autoregulation and a final-week deload:
 * - Advances by weightIncrementPerWeek only after a week that hit its rep target; holds after a miss.
 *   With no logged result for a week, assumes it was on track (permissive default for missing data).
 * - The mesocycle's final week is a deload: the working weight built up through the prior week, cut by DELOAD_FACTOR.
 */
export function calculateWeekTarget(exercise: MesocycleExercise, week: number, context: ProgressionContext): WeekTarget {
  if (week < 1) throw new RangeError('week must be >= 1')

  const { durationWeeks, history = [] } = context
  const isDeloadWeek = durationWeeks > 1 && week === durationWeeks
  const workingWeek = isDeloadWeek ? week - 1 : week

  let weight = exercise.startWeight
  for (let w = 2; w <= workingWeek; w++) {
    const priorResult = history.find((h) => h.week === w - 1)
    const hitPriorWeek = priorResult ? priorResult.hitTarget : true
    if (hitPriorWeek) weight += exercise.weightIncrementPerWeek
  }

  if (isDeloadWeek) {
    weight = Math.round(weight * DELOAD_FACTOR * 100) / 100
  }

  return {
    week,
    targetWeight: weight,
    repRangeMin: exercise.repRangeMin,
    repRangeMax: exercise.repRangeMax,
    targetSets: exercise.targetSets,
    isDeload: isDeloadWeek,
  }
}

/** Which week of the mesocycle `now` falls in, clamped to [1, durationWeeks]. */
export function calculateCurrentWeek(startDate: string, durationWeeks: number, now: Date = new Date()): number {
  const elapsedWeeks = Math.floor((now.getTime() - new Date(startDate).getTime()) / MS_PER_WEEK)
  const week = elapsedWeeks + 1
  return Math.min(Math.max(week, 1), durationWeeks)
}

export function isMesocycleComplete(startDate: string, durationWeeks: number, now: Date = new Date()): boolean {
  const elapsedWeeks = Math.floor((now.getTime() - new Date(startDate).getTime()) / MS_PER_WEEK)
  return elapsedWeeks + 1 > durationWeeks
}

/**
 * Suggested starting weight for a fresh cycle: the *last working week's* weight (i.e. before the
 * final week's deload, so the next cycle doesn't start from an artificially-reduced or
 * artificially-peaked number), plus a small bump.
 */
export function suggestNextCycleStartWeight(
  exercise: MesocycleExercise,
  durationWeeks: number,
  bumpFraction = 0.05,
  history: WeekPerformance[] = [],
): number {
  const lastWorkingWeek = durationWeeks > 1 ? durationWeeks - 1 : durationWeeks
  const peakWeight = calculateWeekTarget(exercise, lastWorkingWeek, { durationWeeks, history }).targetWeight
  return Math.round(peakWeight * (1 + bumpFraction) * 100) / 100
}
