import { describe, expect, it } from 'vitest'
import { DEFAULT_EXERCISES, TrainingDB, seedDefaultExercises } from './db'

function freshDb(): TrainingDB {
  return new TrainingDB(`test-db-${Math.random().toString(36).slice(2)}`)
}

describe('TrainingDB', () => {
  it('stores and retrieves an exercise', async () => {
    const db = freshDb()
    const id = await db.exercises.add({ name: 'Bench Press', muscleGroup: 'Chest' })
    const stored = await db.exercises.get(id)
    expect(stored?.name).toBe('Bench Press')
  })

  it('stores a mesocycle with nested days and exercises', async () => {
    const db = freshDb()
    const id = await db.mesocycles.add({
      name: 'Block 1',
      startDate: new Date().toISOString(),
      durationWeeks: 4,
      status: 'active',
      days: [
        {
          dayLabel: 'Day A',
          exercises: [
            {
              exerciseId: 1,
              targetSets: 3,
              repRangeMin: 8,
              repRangeMax: 12,
              startWeight: 50,
              weightIncrementPerWeek: 2.5,
              progressionType: 'linear',
            },
          ],
        },
      ],
    })
    const stored = await db.mesocycles.get(id)
    expect(stored?.days[0].exercises[0].startWeight).toBe(50)
  })

  it('stores a workout and can query it back by id', async () => {
    const db = freshDb()
    const id = await db.workouts.add({
      date: new Date().toISOString(),
      name: 'Push Day',
      source: { type: 'blank' },
      exercises: [{ exerciseId: 1, sets: [{ reps: 10, weight: 40, completed: true }] }],
    })
    const stored = await db.workouts.get(id)
    expect(stored?.exercises[0].sets[0].weight).toBe(40)
  })
})

describe('seedDefaultExercises', () => {
  it('populates the exercise table when empty', async () => {
    const db = freshDb()
    await seedDefaultExercises(db)
    const all = await db.exercises.toArray()
    expect(all).toHaveLength(DEFAULT_EXERCISES.length)
  })

  it('is idempotent across repeated calls', async () => {
    const db = freshDb()
    await seedDefaultExercises(db)
    await seedDefaultExercises(db)
    const all = await db.exercises.toArray()
    expect(all).toHaveLength(DEFAULT_EXERCISES.length)
  })

  it('does not seed when exercises already exist', async () => {
    const db = freshDb()
    await db.exercises.add({ name: 'Custom Exercise', muscleGroup: 'Other' })
    await seedDefaultExercises(db)
    const all = await db.exercises.toArray()
    expect(all).toHaveLength(1)
  })
})
