import { defineStore } from 'pinia'
import { db } from '../db/db'
import { useLiveQuery } from '../composables/useLiveQuery'
import type { Exercise } from '../types'

export const useExercisesStore = defineStore('exercises', () => {
  const exercises = useLiveQuery(() => db.exercises.toArray(), [] as Exercise[])

  async function addExercise(exercise: Omit<Exercise, 'id'>): Promise<number> {
    return db.exercises.add(exercise as Exercise)
  }

  async function updateExercise(id: number, changes: Partial<Exercise>): Promise<void> {
    await db.exercises.update(id, changes)
  }

  async function deleteExercise(id: number): Promise<void> {
    await db.exercises.delete(id)
  }

  return { exercises, addExercise, updateExercise, deleteExercise }
})
