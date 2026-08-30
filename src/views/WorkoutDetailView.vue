<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { useWorkoutsStore } from '../stores/workouts'
import { useExercisesStore } from '../stores/exercises'
import { calculateVolume, calculateMaxWeight, calculateEstimated1RM } from '../lib/stats'

const props = defineProps<{ id: string }>()

const workoutsStore = useWorkoutsStore()
const exercisesStore = useExercisesStore()
const router = useRouter()

const workout = computed(() => workoutsStore.workouts.find((w) => w.id === Number(props.id)))

function exerciseName(exerciseId: number): string {
  return exercisesStore.exercises.find((e) => e.id === exerciseId)?.name ?? 'Unknown exercise'
}

async function remove() {
  if (!workout.value?.id) return
  if (!window.confirm('Delete this workout? This will permanently remove the logged sets and history.')) return
  await workoutsStore.deleteWorkout(workout.value.id)
  router.push('/history')
}
</script>

<template>
  <div v-if="workout" class="flex flex-col gap-4">
    <div class="flex items-center justify-between">
      <div>
        <h1 class="text-xl font-semibold text-gray-100">{{ workout.name }}</h1>
        <p class="text-sm text-gray-500">{{ new Date(workout.date).toLocaleString() }}</p>
      </div>
      <button class="-m-2 rounded p-2 text-sm text-red-400 active:bg-gray-800 active:text-red-300" @click="remove">Delete</button>
    </div>

    <div v-for="(ex, i) in workout.exercises" :key="i" class="rounded-lg border border-gray-800 bg-gray-900 p-3">
      <p class="font-medium text-gray-200">{{ exerciseName(ex.exerciseId) }}</p>
      <ul class="mt-1 flex flex-col gap-0.5 text-sm text-gray-400">
        <li v-for="(s, si) in ex.sets" :key="si" :class="{ 'text-gray-600 line-through': !s.completed }">
          {{ s.reps }} reps × {{ s.weight }}kg
        </li>
      </ul>
      <p class="mt-2 text-xs text-cyan-400">
        Volume: {{ calculateVolume(ex) }}kg · Max: {{ calculateMaxWeight(ex) }}kg · Est. 1RM:
        {{ calculateEstimated1RM(ex).toFixed(1) }}kg
      </p>
    </div>
  </div>
  <p v-else class="text-sm text-gray-500">Workout not found.</p>
</template>
