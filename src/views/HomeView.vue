<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useMesocyclesStore } from '../stores/mesocycles'
import { useWorkoutsStore } from '../stores/workouts'

const mesocyclesStore = useMesocyclesStore()
const workoutsStore = useWorkoutsStore()

onMounted(() => {
  mesocyclesStore.syncCompletedStatus()
})

const activeMesocycle = computed(() => mesocyclesStore.mesocycles.find((m) => m.status === 'active'))
const activeWeek = computed(() => (activeMesocycle.value ? mesocyclesStore.currentWeekOf(activeMesocycle.value) : null))
const recentWorkouts = computed(() => workoutsStore.workouts.slice(0, 5))

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString()
}
</script>

<template>
  <div class="flex flex-col gap-6">
    <div>
      <h1 class="text-2xl font-semibold text-gray-100">Training App</h1>
      <p class="mt-1 text-sm text-gray-400">Plan it, log it, watch it climb.</p>
    </div>

    <RouterLink
      to="/log"
      class="rounded-lg bg-cyan-500 px-4 py-3 text-center text-base font-medium text-gray-950 hover:bg-cyan-400 active:bg-cyan-600"
    >
      Start Workout
    </RouterLink>

    <section v-if="activeMesocycle" class="rounded-lg border border-gray-800 bg-gray-900 p-4">
      <h2 class="text-sm font-medium text-gray-300">Active mesocycle</h2>
      <p class="mt-1 text-lg text-gray-100">{{ activeMesocycle.name }}</p>
      <p class="text-sm text-cyan-400">Week {{ activeWeek }} of {{ activeMesocycle.durationWeeks }}</p>
      <RouterLink to="/mesocycles" class="mt-2 inline-block text-sm text-gray-400 underline active:text-gray-200">View cycle</RouterLink>
    </section>
    <section v-else class="rounded-lg border border-dashed border-gray-800 p-4 text-sm text-gray-400">
      No active mesocycle.
      <RouterLink to="/mesocycles" class="text-cyan-400 underline active:text-cyan-300">Start one</RouterLink>
      to plan a progressive block.
    </section>

    <section>
      <h2 class="mb-2 text-sm font-medium text-gray-300">Recent workouts</h2>
      <ul v-if="recentWorkouts.length" class="flex flex-col gap-2">
        <li v-for="w in recentWorkouts" :key="w.id">
          <RouterLink
            :to="`/history/${w.id}`"
            class="flex items-center justify-between rounded-lg border border-gray-800 bg-gray-900 px-4 py-3 hover:border-gray-700 active:border-gray-700 active:bg-gray-800"
          >
            <span class="text-gray-100">{{ w.name }}</span>
            <span class="text-sm text-gray-500">{{ formatDate(w.date) }}</span>
          </RouterLink>
        </li>
      </ul>
      <p v-else class="text-sm text-gray-500">No workouts logged yet.</p>
    </section>
  </div>
</template>
