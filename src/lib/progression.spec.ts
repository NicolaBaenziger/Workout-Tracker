import { describe, expect, it } from 'vitest'
import {
  buildWeekPerformanceHistory,
  calculateCurrentWeek,
  calculateWeekTarget,
  didHitWeekTarget,
  isMesocycleComplete,
  suggestNextCycleStartWeight,
  type WeekPerformance,
} from './progression'
import type { MesocycleExercise, Workout } from '../types'

const baseExercise: MesocycleExercise = {
  exerciseId: 1,
  targetSets: 3,
  repRangeMin: 8,
  repRangeMax: 12,
  startWeight: 60,
  weightIncrementPerWeek: 2.5,
  progressionType: 'linear',
}

describe('calculateWeekTarget', () => {
  it('returns the start weight in week 1', () => {
    expect(calculateWeekTarget(baseExercise, 1, { durationWeeks: 6 }).targetWeight).toBe(60)
  })

  it('applies linear weight increase for later weeks with no logged history (assumes on track)', () => {
    expect(calculateWeekTarget(baseExercise, 3, { durationWeeks: 6 }).targetWeight).toBe(65)
  })

  it('carries through the rep range and set count unchanged', () => {
    const target = calculateWeekTarget(baseExercise, 2, { durationWeeks: 6 })
    expect(target.repRangeMin).toBe(8)
    expect(target.repRangeMax).toBe(12)
    expect(target.targetSets).toBe(3)
  })

  it('throws for a week below 1', () => {
    expect(() => calculateWeekTarget(baseExercise, 0, { durationWeeks: 6 })).toThrow(RangeError)
  })

  it('advances weight after a week that hit its rep target', () => {
    const history: WeekPerformance[] = [{ week: 1, hitTarget: true }]
    expect(calculateWeekTarget(baseExercise, 2, { durationWeeks: 6, history }).targetWeight).toBe(62.5)
  })

  it('holds weight after a week that missed its rep target', () => {
    const history: WeekPerformance[] = [{ week: 1, hitTarget: false }]
    expect(calculateWeekTarget(baseExercise, 2, { durationWeeks: 6, history }).targetWeight).toBe(60)
  })

  it('resumes advancing once a hit follows a miss, from the held weight', () => {
    const history: WeekPerformance[] = [
      { week: 1, hitTarget: true },
      { week: 2, hitTarget: false },
      { week: 3, hitTarget: true },
    ]
    // week2 advances to 62.5 (week1 was a hit), week3 holds at 62.5 (week2 was a miss),
    // week4 advances to 65 (week3 was a hit).
    expect(calculateWeekTarget(baseExercise, 4, { durationWeeks: 6, history }).targetWeight).toBe(65)
  })

  it('applies a deload on the final week of a multi-week cycle', () => {
    // No history: weeks 1-5 all advance -> week 5 (last working week) = 60 + 2.5*4 = 70
    const target = calculateWeekTarget(baseExercise, 6, { durationWeeks: 6 })
    expect(target.targetWeight).toBeCloseTo(70 * 0.9, 5)
  })

  it('does not deload a single-week cycle', () => {
    expect(calculateWeekTarget(baseExercise, 1, { durationWeeks: 1 }).targetWeight).toBe(60)
  })

  it('deloads from the held weight, not the un-held one, when an earlier week was missed', () => {
    // week1 hits -> week2 advances to 62.5; week2 misses -> week3 (last working week) holds at 62.5.
    const history: WeekPerformance[] = [
      { week: 1, hitTarget: true },
      { week: 2, hitTarget: false },
    ]
    const target = calculateWeekTarget(baseExercise, 4, { durationWeeks: 4, history })
    expect(target.targetWeight).toBeCloseTo(62.5 * 0.9, 5)
  })

  it('flags isDeload only on the final week of a multi-week cycle', () => {
    expect(calculateWeekTarget(baseExercise, 1, { durationWeeks: 6 }).isDeload).toBe(false)
    expect(calculateWeekTarget(baseExercise, 5, { durationWeeks: 6 }).isDeload).toBe(false)
    expect(calculateWeekTarget(baseExercise, 6, { durationWeeks: 6 }).isDeload).toBe(true)
    expect(calculateWeekTarget(baseExercise, 1, { durationWeeks: 1 }).isDeload).toBe(false)
  })
})

describe('didHitWeekTarget', () => {
  it('is true when all prescribed sets were completed and each met the rep minimum', () => {
    expect(
      didHitWeekTarget(
        [
          { reps: 8, weight: 60, completed: true },
          { reps: 9, weight: 60, completed: true },
        ],
        8,
        2,
      ),
    ).toBe(true)
  })

  it('is false when any completed set fell short of the rep minimum', () => {
    expect(
      didHitWeekTarget(
        [
          { reps: 8, weight: 60, completed: true },
          { reps: 6, weight: 60, completed: true },
        ],
        8,
        2,
      ),
    ).toBe(false)
  })

  it('is false when nothing was marked completed', () => {
    expect(didHitWeekTarget([{ reps: 8, weight: 60, completed: false }], 8, 1)).toBe(false)
  })

  it('is false when fewer than targetSets were completed, even if the ones logged hit their reps', () => {
    expect(
      didHitWeekTarget(
        [
          { reps: 8, weight: 60, completed: true },
          { reps: 8, weight: 60, completed: false },
          { reps: 8, weight: 60, completed: false },
        ],
        8,
        3,
      ),
    ).toBe(false)
  })

  it('does not let an incomplete set beyond targetSets prevent a hit once targetSets were met', () => {
    expect(
      didHitWeekTarget(
        [
          { reps: 8, weight: 60, completed: true },
          { reps: 2, weight: 60, completed: false },
        ],
        8,
        1,
      ),
    ).toBe(true)
  })
})

function makeMesocycleWorkout(week: number, exerciseId: number, sets: Workout['exercises'][number]['sets']): Workout {
  return {
    date: '2026-01-01',
    name: 'Session',
    source: { type: 'mesocycle', refId: 1, dayLabel: 'Day A', week },
    exercises: [{ exerciseId, sets }],
  }
}

describe('buildWeekPerformanceHistory', () => {
  it('extracts hit/miss per week for the matching mesocycle, day, and exercise', () => {
    const workouts: Workout[] = [
      makeMesocycleWorkout(1, 1, [{ reps: 8, weight: 60, completed: true }]),
      makeMesocycleWorkout(2, 1, [{ reps: 5, weight: 62.5, completed: true }]),
      makeMesocycleWorkout(1, 2, [{ reps: 10, weight: 40, completed: true }]), // different exercise
    ]

    const history = buildWeekPerformanceHistory(workouts, 1, 'Day A', 1, 8, 1)

    expect(history).toEqual([
      { week: 1, hitTarget: true },
      { week: 2, hitTarget: false },
    ])
  })

  it('ignores workouts from other mesocycles, days, or blank/routine sources', () => {
    const workouts: Workout[] = [
      makeMesocycleWorkout(1, 1, [{ reps: 8, weight: 60, completed: true }]),
      { ...makeMesocycleWorkout(1, 1, [{ reps: 8, weight: 60, completed: true }]), source: { type: 'mesocycle', refId: 2, dayLabel: 'Day A', week: 1 } },
      { ...makeMesocycleWorkout(1, 1, [{ reps: 8, weight: 60, completed: true }]), source: { type: 'blank' } },
    ]

    expect(buildWeekPerformanceHistory(workouts, 1, 'Day A', 1, 8, 1)).toHaveLength(1)
  })

  it('when two workouts are logged for the same week, the most recently dated one wins regardless of array order', () => {
    const earlier = { ...makeMesocycleWorkout(1, 1, [{ reps: 8, weight: 60, completed: true }]), date: '2026-01-01' }
    const later = { ...makeMesocycleWorkout(1, 1, [{ reps: 2, weight: 60, completed: true }]), date: '2026-01-05' }

    // later (a miss) appears first in the array, but should still win over the earlier (a hit) entry.
    expect(buildWeekPerformanceHistory([later, earlier], 1, 'Day A', 1, 8, 1)).toEqual([{ week: 1, hitTarget: false }])
  })
})

describe('calculateCurrentWeek', () => {
  it('is week 1 on the start date', () => {
    const start = '2026-01-01T00:00:00.000Z'
    expect(calculateCurrentWeek(start, 6, new Date(start))).toBe(1)
  })

  it('advances by one every 7 days', () => {
    const start = '2026-01-01T00:00:00.000Z'
    const twoWeeksLater = new Date('2026-01-15T00:00:00.000Z')
    expect(calculateCurrentWeek(start, 6, twoWeeksLater)).toBe(3)
  })

  it('clamps to durationWeeks once the cycle has run past its length', () => {
    const start = '2026-01-01T00:00:00.000Z'
    const wayLater = new Date('2026-06-01T00:00:00.000Z')
    expect(calculateCurrentWeek(start, 6, wayLater)).toBe(6)
  })

  it('clamps to 1 for a start date in the future', () => {
    const start = '2026-06-01T00:00:00.000Z'
    const earlier = new Date('2026-01-01T00:00:00.000Z')
    expect(calculateCurrentWeek(start, 6, earlier)).toBe(1)
  })
})

describe('isMesocycleComplete', () => {
  it('is false while inside the cycle window', () => {
    const start = '2026-01-01T00:00:00.000Z'
    expect(isMesocycleComplete(start, 6, new Date('2026-01-08T00:00:00.000Z'))).toBe(false)
  })

  it('is true once the elapsed weeks exceed durationWeeks', () => {
    const start = '2026-01-01T00:00:00.000Z'
    expect(isMesocycleComplete(start, 2, new Date('2026-01-20T00:00:00.000Z'))).toBe(true)
  })
})

describe('suggestNextCycleStartWeight', () => {
  it('bases the suggestion on the last working week, not the deloaded final week', () => {
    // last working week (5) with no history = 60 + 2.5*4 = 70; final week (6) would be a deload (63).
    const suggested = suggestNextCycleStartWeight(baseExercise, 6, 0.05)
    expect(suggested).toBeCloseTo(70 * 1.05, 1)
  })

  it('reflects held weeks in the history when suggesting the next start weight', () => {
    const history: WeekPerformance[] = [
      { week: 1, hitTarget: true },
      { week: 2, hitTarget: false },
      { week: 3, hitTarget: false },
      { week: 4, hitTarget: false },
    ]
    // weight holds at 62.5 from week 2 onward, so the last working week (5) is still 62.5.
    const suggested = suggestNextCycleStartWeight(baseExercise, 6, 0.05, history)
    expect(suggested).toBeCloseTo(62.5 * 1.05, 1)
  })

  it('is greater than the un-bumped last-working-week weight', () => {
    const suggested = suggestNextCycleStartWeight(baseExercise, 4, 0.05)
    const lastWorkingWeekWeight = calculateWeekTarget(baseExercise, 3, { durationWeeks: 4 }).targetWeight
    expect(suggested).toBeGreaterThan(lastWorkingWeekWeight)
  })
})
