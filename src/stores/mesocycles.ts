import { defineStore } from 'pinia'
import { db } from '../db/db'
import { useLiveQuery } from '../composables/useLiveQuery'
import { calculateCurrentWeek, isMesocycleComplete } from '../lib/progression'
import type { Mesocycle } from '../types'

export const useMesocyclesStore = defineStore('mesocycles', () => {
  const mesocycles = useLiveQuery(() => db.mesocycles.toArray(), [] as Mesocycle[])

  async function addMesocycle(mesocycle: Omit<Mesocycle, 'id'>): Promise<number> {
    return db.mesocycles.add(mesocycle as Mesocycle)
  }

  async function updateMesocycle(id: number, changes: Partial<Mesocycle>): Promise<void> {
    await db.mesocycles.update(id, changes)
  }

  async function deleteMesocycle(id: number): Promise<void> {
    await db.mesocycles.delete(id)
  }

  async function completeMesocycle(id: number): Promise<void> {
    await db.mesocycles.update(id, { status: 'completed' })
  }

  /** Marks any active mesocycle whose duration has elapsed as completed. Call on app load / Home mount. */
  async function syncCompletedStatus(): Promise<void> {
    const active = await db.mesocycles.where('status').equals('active').toArray()
    const now = new Date()
    for (const cycle of active) {
      if (cycle.id !== undefined && isMesocycleComplete(cycle.startDate, cycle.durationWeeks, now)) {
        await db.mesocycles.update(cycle.id, { status: 'completed' })
      }
    }
  }

  function currentWeekOf(mesocycle: Mesocycle, now: Date = new Date()): number {
    return calculateCurrentWeek(mesocycle.startDate, mesocycle.durationWeeks, now)
  }

  return {
    mesocycles,
    addMesocycle,
    updateMesocycle,
    deleteMesocycle,
    completeMesocycle,
    syncCompletedStatus,
    currentWeekOf,
  }
})
