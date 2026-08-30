<script setup lang="ts">
import { ref, computed } from 'vue'
import { Line } from 'vue-chartjs'
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Tooltip,
  Legend,
} from 'chart.js'
import { useWorkoutsStore } from '../stores/workouts'
import { useExercisesStore } from '../stores/exercises'
import { getExerciseHistory, findPRs } from '../lib/stats'

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Tooltip, Legend)

const workoutsStore = useWorkoutsStore()
const exercisesStore = useExercisesStore()

const selectedExerciseId = ref<number | null>(null)

const history = computed(() =>
  selectedExerciseId.value === null ? [] : getExerciseHistory(workoutsStore.workouts, selectedExerciseId.value),
)
const prs = computed(() => findPRs(history.value))
const prCount = computed(() => prs.value.filter(Boolean).length)

const latestSession = computed(() => (history.value.length ? history.value[history.value.length - 1] : null))
const previousSession = computed(() => (history.value.length > 1 ? history.value[history.value.length - 2] : null))
const oneRmDelta = computed(() =>
  latestSession.value && previousSession.value ? latestSession.value.estimated1RM - previousSession.value.estimated1RM : null,
)

const labels = computed(() => history.value.map((h) => new Date(h.date).toLocaleDateString()))

const weightChartData = computed(() => ({
  labels: labels.value,
  datasets: [
    {
      label: 'Max weight (kg)',
      data: history.value.map((h) => h.maxWeight),
      borderColor: '#22d3ee',
      backgroundColor: '#22d3ee',
      tension: 0.2,
    },
  ],
}))

const volumeChartData = computed(() => ({
  labels: labels.value,
  datasets: [
    {
      label: 'Volume (kg)',
      data: history.value.map((h) => h.volume),
      borderColor: '#a78bfa',
      backgroundColor: '#a78bfa',
      tension: 0.2,
    },
  ],
}))

const chartOptions = {
  responsive: true,
  plugins: { legend: { labels: { color: '#e5e7eb' } } },
  scales: {
    x: { ticks: { color: '#9ca3af' }, grid: { color: '#1f2937' } },
    y: { ticks: { color: '#9ca3af' }, grid: { color: '#1f2937' } },
  },
}
</script>

<template>
  <div class="flex flex-col gap-6">
    <h1 class="text-xl font-semibold text-gray-100">Stats</h1>

    <select v-model.number="selectedExerciseId" class="rounded border border-gray-700 bg-gray-950 px-3 py-2 text-gray-100">
      <option :value="null" disabled>Select an exercise</option>
      <option v-for="ex in exercisesStore.exercises" :key="ex.id" :value="ex.id">{{ ex.name }}</option>
    </select>

    <template v-if="selectedExerciseId !== null">
      <p v-if="!history.length" class="text-sm text-gray-500">No logged sessions for this exercise yet.</p>
      <template v-else>
        <div class="rounded-lg border border-gray-800 bg-gray-900 p-4">
          <div class="flex items-end justify-between gap-4">
            <div>
              <p class="text-xs uppercase tracking-wide text-gray-500">Est. 1RM (latest session)</p>
              <p class="mt-1 text-3xl font-semibold text-cyan-400">{{ latestSession!.estimated1RM.toFixed(1) }}kg</p>
              <p v-if="oneRmDelta !== null" class="mt-1 text-sm" :class="oneRmDelta! < 0 ? 'text-amber-400' : 'text-gray-400'">
                {{ oneRmDelta! >= 0 ? '+' : '' }}{{ oneRmDelta!.toFixed(1) }}kg vs previous session
              </p>
            </div>
            <div class="text-right">
              <p class="text-xs uppercase tracking-wide text-gray-500">PRs logged</p>
              <p class="mt-1 text-2xl font-semibold text-gray-100">{{ prCount }}</p>
            </div>
          </div>
        </div>

        <div class="rounded-lg border border-gray-800 bg-gray-900 p-4">
          <h2 class="mb-2 text-sm font-medium text-gray-300">Weight progression</h2>
          <Line :data="weightChartData" :options="chartOptions" />
        </div>
        <div class="rounded-lg border border-gray-800 bg-gray-900 p-4">
          <h2 class="mb-2 text-sm font-medium text-gray-300">Volume trend</h2>
          <Line :data="volumeChartData" :options="chartOptions" />
        </div>
        <ul class="flex flex-col gap-1 text-sm">
          <li v-for="(h, i) in history" :key="i" class="flex items-center justify-between rounded bg-gray-900 px-3 py-1.5">
            <span class="text-gray-400">{{ new Date(h.date).toLocaleDateString() }}</span>
            <span class="text-gray-200">
              {{ h.maxWeight }}kg max · {{ h.volume }}kg volume
              <span v-if="prs[i]" class="ml-1 rounded bg-cyan-500/20 px-1.5 py-0.5 text-xs text-cyan-400">PR</span>
            </span>
          </li>
        </ul>
      </template>
    </template>
  </div>
</template>
