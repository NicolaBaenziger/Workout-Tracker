import { describe, expect, it } from 'vitest'
import {
  calculateEstimated1RM,
  calculateMaxWeight,
  calculateVolume,
  estimate1RM,
  findPRs,
  getExerciseHistory,
} from './stats'
import type { Workout, WorkoutExercise } from '../types'

describe('calculateVolume', () => {
  it('sums reps * weight across completed sets only', () => {
    const exercise: WorkoutExercise = {
      exerciseId: 1,
      sets: [
        { reps: 10, weight: 50, completed: true },
        { reps: 8, weight: 55, completed: true },
        { reps: 10, weight: 50, completed: false },
      ],
    }
    expect(calculateVolume(exercise)).toBe(10 * 50 + 8 * 55)
  })
})

describe('calculateMaxWeight', () => {
  it('returns the heaviest completed set', () => {
    const exercise: WorkoutExercise = {
      exerciseId: 1,
      sets: [
        { reps: 10, weight: 50, completed: true },
        { reps: 5, weight: 70, completed: true },
        { reps: 3, weight: 100, completed: false },
      ],
    }
    expect(calculateMaxWeight(exercise)).toBe(70)
  })

  it('returns 0 when no sets are completed', () => {
    const exercise: WorkoutExercise = { exerciseId: 1, sets: [{ reps: 10, weight: 50, completed: false }] }
    expect(calculateMaxWeight(exercise)).toBe(0)
  })
})

describe('estimate1RM', () => {
  it('returns the weight itself for a single rep', () => {
    expect(estimate1RM(100, 1)).toBe(100)
  })

  it('applies the Epley formula for multiple reps', () => {
    expect(estimate1RM(100, 10)).toBeCloseTo(100 * (1 + 10 / 30), 5)
  })

  it('returns 0 for invalid inputs', () => {
    expect(estimate1RM(0, 10)).toBe(0)
    expect(estimate1RM(100, 0)).toBe(0)
  })
})

describe('calculateEstimated1RM', () => {
  it('picks the highest estimated 1RM among completed sets', () => {
    const exercise: WorkoutExercise = {
      exerciseId: 1,
      sets: [
        { reps: 10, weight: 60, completed: true },
        { reps: 3, weight: 80, completed: true },
      ],
    }
    const expected = Math.max(estimate1RM(60, 10), estimate1RM(80, 3))
    expect(calculateEstimated1RM(exercise)).toBeCloseTo(expected, 5)
  })
})

function makeWorkout(date: string, exercises: WorkoutExercise[]): Workout {
  return { date, name: 'Session', source: { type: 'blank' }, exercises }
}

describe('getExerciseHistory', () => {
  it('extracts only sessions containing the exercise, sorted chronologically', () => {
    const exerciseId = 1
    const workouts: Workout[] = [
      makeWorkout('2026-01-10', [{ exerciseId, sets: [{ reps: 10, weight: 60, completed: true }] }]),
      makeWorkout('2026-01-03', [{ exerciseId, sets: [{ reps: 10, weight: 55, completed: true }] }]),
      makeWorkout('2026-01-05', [{ exerciseId: 2, sets: [{ reps: 10, weight: 40, completed: true }] }]),
    ]

    const history = getExerciseHistory(workouts, exerciseId)

    expect(history).toHaveLength(2)
    expect(history[0].date).toBe('2026-01-03')
    expect(history[1].date).toBe('2026-01-10')
    expect(history[0].maxWeight).toBe(55)
  })
})

describe('findPRs', () => {
  it('flags a session as a PR only when it beats every prior max weight', () => {
    const history = [
      { date: '1', maxWeight: 50, volume: 0, estimated1RM: 0 },
      { date: '2', maxWeight: 55, volume: 0, estimated1RM: 0 },
      { date: '3', maxWeight: 52, volume: 0, estimated1RM: 0 },
      { date: '4', maxWeight: 60, volume: 0, estimated1RM: 0 },
    ]
    expect(findPRs(history)).toEqual([true, true, false, true])
  })
})
