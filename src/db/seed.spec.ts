import { describe, expect, it } from 'vitest'
import { TrainingDB } from './db'
import { seedSampleData } from './seed'

function freshDb(): TrainingDB {
  return new TrainingDB(`test-db-${Math.random().toString(36).slice(2)}`)
}

describe('seedSampleData', () => {
  it('populates routines, mesocycles and workouts on an empty database, and returns true', async () => {
    const db = freshDb()
    const seeded = await seedSampleData(db)
    expect(seeded).toBe(true)

    const [routines, mesocycles, workouts] = await Promise.all([db.routines.toArray(), db.mesocycles.toArray(), db.workouts.toArray()])
    expect(routines.length).toBeGreaterThan(0)
    expect(mesocycles.length).toBeGreaterThan(0)
    expect(workouts.length).toBeGreaterThan(0)

    expect(mesocycles.some((m) => m.status === 'active')).toBe(true)
    expect(mesocycles.some((m) => m.status === 'completed')).toBe(true)
  })

  it('is a no-op on repeated calls (no duplicate rows)', async () => {
    const db = freshDb()
    await seedSampleData(db)
    const [routineCountFirst, mesocycleCountFirst, workoutCountFirst] = await Promise.all([
      db.routines.count(),
      db.mesocycles.count(),
      db.workouts.count(),
    ])

    const seededAgain = await seedSampleData(db)
    expect(seededAgain).toBe(false)

    const [routineCountSecond, mesocycleCountSecond, workoutCountSecond] = await Promise.all([
      db.routines.count(),
      db.mesocycles.count(),
      db.workouts.count(),
    ])
    expect(routineCountSecond).toBe(routineCountFirst)
    expect(mesocycleCountSecond).toBe(mesocycleCountFirst)
    expect(workoutCountSecond).toBe(workoutCountFirst)
  })

  it('skips seeding when the database already has a routine, mesocycle, or workout', async () => {
    const db = freshDb()
    await db.routines.add({ name: 'Existing Routine', exercises: [] })

    const seeded = await seedSampleData(db)
    expect(seeded).toBe(false)

    const mesocycles = await db.mesocycles.toArray()
    const workouts = await db.workouts.toArray()
    expect(mesocycles).toHaveLength(0)
    expect(workouts).toHaveLength(0)
  })

  it('references only exercise ids that exist in the exercises table', async () => {
    const db = freshDb()
    await seedSampleData(db)

    const exercises = await db.exercises.toArray()
    const validIds = new Set(exercises.map((e) => e.id))

    const routines = await db.routines.toArray()
    for (const routine of routines) {
      for (const ex of routine.exercises) {
        expect(validIds.has(ex.exerciseId)).toBe(true)
      }
    }

    const mesocycles = await db.mesocycles.toArray()
    for (const mesocycle of mesocycles) {
      for (const day of mesocycle.days) {
        for (const ex of day.exercises) {
          expect(validIds.has(ex.exerciseId)).toBe(true)
        }
      }
    }

    const workouts = await db.workouts.toArray()
    expect(workouts.length).toBeGreaterThan(0)
    for (const workout of workouts) {
      for (const ex of workout.exercises) {
        expect(validIds.has(ex.exerciseId)).toBe(true)
      }
    }
  })
})
