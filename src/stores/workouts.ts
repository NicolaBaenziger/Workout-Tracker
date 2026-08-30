import { defineStore } from 'pinia'
import { db } from '../db/db'
import { useLiveQuery } from '../composables/useLiveQuery'
import type { Workout } from '../types'

export const useWorkoutsStore = defineStore('workouts', () => {
  const workouts = useLiveQuery(
    () => db.workouts.orderBy('date').reverse().toArray(),
    [] as Workout[],
  )

  async function addWorkout(workout: Omit<Workout, 'id'>): Promise<number> {
    return db.workouts.add(workout as Workout)
  }

  async function deleteWorkout(id: number): Promise<void> {
    await db.workouts.delete(id)
  }

  async function getWorkout(id: number): Promise<Workout | undefined> {
    return db.workouts.get(id)
  }

  return { workouts, addWorkout, deleteWorkout, getWorkout }
})
