<script setup lang="ts">
import { useWorkoutsStore } from '../stores/workouts'

const workoutsStore = useWorkoutsStore()

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString()
}
</script>

<template>
  <div class="flex flex-col gap-4">
    <h1 class="text-xl font-semibold text-gray-100">History</h1>
    <ul class="flex flex-col gap-2">
      <li v-for="w in workoutsStore.workouts" :key="w.id">
        <RouterLink
          :to="`/history/${w.id}`"
          class="flex items-center justify-between rounded-lg border border-gray-800 bg-gray-900 px-4 py-3 hover:border-gray-700 active:border-gray-700 active:bg-gray-800"
        >
          <div>
            <p class="text-gray-100">{{ w.name }}</p>
            <p class="text-sm text-gray-500">{{ w.exercises.length }} exercises</p>
          </div>
          <span class="text-sm text-gray-500">{{ formatDate(w.date) }}</span>
        </RouterLink>
      </li>
    </ul>
    <p v-if="!workoutsStore.workouts.length" class="text-sm text-gray-500">No workouts logged yet.</p>
  </div>
</template>
