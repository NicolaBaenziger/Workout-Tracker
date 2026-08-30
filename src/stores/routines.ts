import { defineStore } from 'pinia'
import { db } from '../db/db'
import { useLiveQuery } from '../composables/useLiveQuery'
import type { Routine } from '../types'

export const useRoutinesStore = defineStore('routines', () => {
  const routines = useLiveQuery(() => db.routines.toArray(), [] as Routine[])

  async function addRoutine(routine: Omit<Routine, 'id'>): Promise<number> {
    return db.routines.add(routine as Routine)
  }

  async function updateRoutine(id: number, changes: Partial<Routine>): Promise<void> {
    await db.routines.update(id, changes)
  }

  async function deleteRoutine(id: number): Promise<void> {
    await db.routines.delete(id)
  }

  return { routines, addRoutine, updateRoutine, deleteRoutine }
})
