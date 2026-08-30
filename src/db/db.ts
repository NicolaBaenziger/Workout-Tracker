import Dexie, { type Table } from 'dexie'
import type { Exercise, Mesocycle, Routine, Workout } from '../types'

export class TrainingDB extends Dexie {
  exercises!: Table<Exercise, number>
  routines!: Table<Routine, number>
  mesocycles!: Table<Mesocycle, number>
  workouts!: Table<Workout, number>

  constructor(name = 'training-app') {
    super(name)
    this.version(1).stores({
      exercises: '++id, name, muscleGroup',
      routines: '++id, name',
      mesocycles: '++id, name, status',
      workouts: '++id, date',
    })
  }
}

export const db = new TrainingDB()

export const DEFAULT_EXERCISES: Omit<Exercise, 'id'>[] = [
  { name: 'Bench Press', muscleGroup: 'Chest' },
  { name: 'Squat', muscleGroup: 'Legs' },
  { name: 'Deadlift', muscleGroup: 'Back' },
  { name: 'Overhead Press', muscleGroup: 'Shoulders' },
  { name: 'Barbell Row', muscleGroup: 'Back' },
  { name: 'Pull-up', muscleGroup: 'Back' },
  { name: 'Bicep Curl', muscleGroup: 'Arms' },
  { name: 'Tricep Pushdown', muscleGroup: 'Arms' },
]

export async function seedDefaultExercises(database: TrainingDB = db): Promise<void> {
  const count = await database.exercises.count()
  if (count === 0) {
    await database.exercises.bulkAdd(DEFAULT_EXERCISES)
  }
}
