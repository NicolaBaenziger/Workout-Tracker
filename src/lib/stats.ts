import type { Workout, WorkoutExercise } from '../types'

export interface SessionStat {
  date: string
  maxWeight: number
  volume: number
  estimated1RM: number
}

/** Epley formula: 1RM = weight * (1 + reps / 30). */
export function estimate1RM(weight: number, reps: number): number {
  if (reps <= 0 || weight <= 0) return 0
  if (reps === 1) return weight
  return weight * (1 + reps / 30)
}

export function calculateVolume(exercise: WorkoutExercise): number {
  return exercise.sets.filter((s) => s.completed).reduce((sum, s) => sum + s.reps * s.weight, 0)
}

export function calculateMaxWeight(exercise: WorkoutExercise): number {
  const completed = exercise.sets.filter((s) => s.completed)
  if (completed.length === 0) return 0
  return Math.max(...completed.map((s) => s.weight))
}

export function calculateEstimated1RM(exercise: WorkoutExercise): number {
  const completed = exercise.sets.filter((s) => s.completed)
  if (completed.length === 0) return 0
  return Math.max(...completed.map((s) => estimate1RM(s.weight, s.reps)))
}

/** Chronological per-session stats for a single exercise, across all logged workouts. */
export function getExerciseHistory(workouts: Workout[], exerciseId: number): SessionStat[] {
  return workouts
    .map((w) => ({ workout: w, exercise: w.exercises.find((e) => e.exerciseId === exerciseId) }))
    .filter((entry): entry is { workout: Workout; exercise: WorkoutExercise } => entry.exercise !== undefined)
    .map(({ workout, exercise }) => ({
      date: workout.date,
      maxWeight: calculateMaxWeight(exercise),
      volume: calculateVolume(exercise),
      estimated1RM: calculateEstimated1RM(exercise),
    }))
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
}

/** Marks each session as a PR (true) if its max weight exceeds every prior session's. */
export function findPRs(history: SessionStat[]): boolean[] {
  let best = 0
  return history.map((session) => {
    const isPR = session.maxWeight > best
    if (session.maxWeight > best) best = session.maxWeight
    return isPR
  })
}
