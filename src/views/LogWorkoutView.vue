<script setup lang="ts">
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { useRoutinesStore } from '../stores/routines'
import { useMesocyclesStore } from '../stores/mesocycles'
import { useExercisesStore } from '../stores/exercises'
import { useWorkoutsStore } from '../stores/workouts'
import { buildWeekPerformanceHistory, calculateWeekTarget } from '../lib/progression'
import type { WorkoutExercise, WorkoutSource } from '../types'

const routinesStore = useRoutinesStore()
const mesocyclesStore = useMesocyclesStore()
const exercisesStore = useExercisesStore()
const workoutsStore = useWorkoutsStore()
const router = useRouter()

type SourceKind = 'routine' | 'mesocycle' | 'blank' | null
const sourceKind = ref<SourceKind>(null)
const selectedRoutineId = ref<number | null>(null)
const selectedMesocycleId = ref<number | null>(null)
const selectedDayLabel = ref<string | null>(null)

const workoutName = ref('')
const draft = ref<WorkoutExercise[]>([])
const source = ref<WorkoutSource>({ type: 'blank' })

const activeMesocycles = computed(() => mesocyclesStore.mesocycles.filter((m) => m.status === 'active'))
const selectedMesocycle = computed(() => activeMesocycles.value.find((m) => m.id === selectedMesocycleId.value))

const blankPickExerciseId = ref<number | null>(null)

function exerciseName(id: number): string {
  return exercisesStore.exercises.find((e) => e.id === id)?.name ?? 'Unknown exercise'
}

function chooseRoutine(id: number) {
  const routine = routinesStore.routines.find((r) => r.id === id)
  if (!routine) return
  workoutName.value = routine.name
  draft.value = routine.exercises.map((re) => ({
    exerciseId: re.exerciseId,
    sets: Array.from({ length: re.targetSets }, () => ({
      reps: re.targetReps,
      weight: re.targetWeight ?? 0,
      completed: false,
    })),
  }))
  source.value = { type: 'routine', refId: id }
}

function chooseMesocycleDay(dayLabel: string) {
  const meso = selectedMesocycle.value
  if (!meso) return
  const day = meso.days.find((d) => d.dayLabel === dayLabel)
  if (!day) return
  const week = mesocyclesStore.currentWeekOf(meso)
  let isDeloadWeek = false
  draft.value = day.exercises.map((ex) => {
    const history = buildWeekPerformanceHistory(workoutsStore.workouts, meso.id!, day.dayLabel, ex.exerciseId, ex.repRangeMin, ex.targetSets)
    const target = calculateWeekTarget(ex, week, { durationWeeks: meso.durationWeeks, history })
    isDeloadWeek = target.isDeload
    return {
      exerciseId: ex.exerciseId,
      sets: Array.from({ length: target.targetSets }, () => ({
        reps: target.repRangeMax,
        weight: target.targetWeight,
        completed: false,
      })),
    }
  })
  workoutName.value = `${meso.name} — ${day.dayLabel}${isDeloadWeek ? ' (Deload)' : ''}`
  source.value = { type: 'mesocycle', refId: meso.id!, dayLabel: day.dayLabel, week }
}

function startBlank() {
  workoutName.value = 'Workout'
  draft.value = []
  source.value = { type: 'blank' }
}

function addBlankExercise() {
  if (blankPickExerciseId.value === null) return
  draft.value.push({
    exerciseId: blankPickExerciseId.value,
    sets: [{ reps: 10, weight: 0, completed: false }],
  })
  blankPickExerciseId.value = null
}

function addSet(exIndex: number) {
  const sets = draft.value[exIndex].sets
  const last = sets[sets.length - 1]
  sets.push(last ? { ...last, completed: false } : { reps: 10, weight: 0, completed: false })
}

function removeSet(exIndex: number, setIndex: number) {
  draft.value[exIndex].sets.splice(setIndex, 1)
}

function removeExercise(exIndex: number) {
  draft.value.splice(exIndex, 1)
}

async function saveWorkout() {
  if (draft.value.length === 0) return
  const id = await workoutsStore.addWorkout({
    date: new Date().toISOString(),
    name: workoutName.value.trim() || 'Workout',
    source: source.value,
    exercises: draft.value,
  })
  router.push(`/history/${id}`)
}
</script>

<template>
  <div class="flex flex-col gap-6">
    <h1 class="text-xl font-semibold text-gray-100">Log Workout</h1>

    <div v-if="sourceKind === null" class="flex flex-col gap-2">
      <button class="rounded border border-gray-800 bg-gray-900 px-4 py-3 text-left text-gray-100 active:border-gray-700 active:bg-gray-800" @click="sourceKind = 'routine'">
        From a routine
      </button>
      <button class="rounded border border-gray-800 bg-gray-900 px-4 py-3 text-left text-gray-100 active:border-gray-700 active:bg-gray-800" @click="sourceKind = 'mesocycle'">
        From an active mesocycle day
      </button>
      <button class="rounded border border-gray-800 bg-gray-900 px-4 py-3 text-left text-gray-100 active:border-gray-700 active:bg-gray-800" @click="sourceKind = 'blank'; startBlank()">
        Blank workout
      </button>
    </div>

    <div v-else-if="sourceKind === 'routine' && draft.length === 0" class="flex flex-col gap-2">
      <select v-model.number="selectedRoutineId" class="rounded border border-gray-700 bg-gray-950 px-3 py-2 text-gray-100" @change="selectedRoutineId !== null && chooseRoutine(selectedRoutineId)">
        <option :value="null" disabled>Select a routine</option>
        <option v-for="r in routinesStore.routines" :key="r.id" :value="r.id">{{ r.name }}</option>
      </select>
      <button class="self-start p-2 -m-2 text-sm text-gray-400 underline active:text-gray-200" @click="sourceKind = null">Back</button>
    </div>

    <div v-else-if="sourceKind === 'mesocycle' && draft.length === 0" class="flex flex-col gap-2">
      <select v-model.number="selectedMesocycleId" class="rounded border border-gray-700 bg-gray-950 px-3 py-2 text-gray-100">
        <option :value="null" disabled>Select an active cycle</option>
        <option v-for="m in activeMesocycles" :key="m.id" :value="m.id">{{ m.name }}</option>
      </select>
      <select v-if="selectedMesocycle" v-model="selectedDayLabel" class="rounded border border-gray-700 bg-gray-950 px-3 py-2 text-gray-100" @change="selectedDayLabel && chooseMesocycleDay(selectedDayLabel)">
        <option :value="null" disabled>Select a day</option>
        <option v-for="d in selectedMesocycle.days" :key="d.dayLabel" :value="d.dayLabel">{{ d.dayLabel }}</option>
      </select>
      <button class="self-start p-2 -m-2 text-sm text-gray-400 underline active:text-gray-200" @click="sourceKind = null">Back</button>
    </div>

    <div v-if="sourceKind !== null && (draft.length > 0 || sourceKind === 'blank')" class="flex flex-col gap-4">
      <input v-model="workoutName" type="text" class="rounded border border-gray-700 bg-gray-950 px-3 py-2 text-gray-100" placeholder="Workout name" />

      <div v-if="sourceKind === 'blank'" class="flex items-center gap-2 rounded bg-gray-900 p-2">
        <select v-model.number="blankPickExerciseId" class="rounded border border-gray-700 bg-gray-950 px-2 py-1 text-gray-100">
          <option :value="null" disabled>Exercise</option>
          <option v-for="ex in exercisesStore.exercises" :key="ex.id" :value="ex.id">{{ ex.name }}</option>
        </select>
        <button type="button" class="rounded bg-gray-700 px-3 py-1 text-sm text-gray-100 active:bg-gray-600" @click="addBlankExercise">Add exercise</button>
      </div>

      <div v-for="(ex, exIndex) in draft" :key="exIndex" class="rounded-lg border border-gray-800 bg-gray-900 p-3">
        <div class="mb-2 flex items-center justify-between">
          <p class="font-medium text-gray-200">{{ exerciseName(ex.exerciseId) }}</p>
          <button class="-m-2 p-2 text-xs text-red-400 active:text-red-300" @click="removeExercise(exIndex)">Remove</button>
        </div>
        <div class="flex flex-col gap-1">
          <div
            v-for="(s, setIndex) in ex.sets"
            :key="setIndex"
            class="flex flex-wrap items-center gap-2 rounded-md border-l-2 py-1.5 pl-2 transition-colors"
            :class="s.completed ? 'border-cyan-500 bg-gray-950/40 opacity-60' : 'border-transparent'"
          >
            <span class="w-5 text-sm text-gray-500">{{ setIndex + 1 }}</span>
            <input
              v-model.number="s.reps"
              type="number"
              inputmode="numeric"
              min="0"
              class="w-16 rounded border border-gray-700 bg-gray-950 px-2 py-2.5 text-base text-gray-100"
              placeholder="reps"
            />
            <span class="text-sm text-gray-500">×</span>
            <input
              v-model.number="s.weight"
              type="number"
              inputmode="decimal"
              min="0"
              step="0.5"
              class="w-20 rounded border border-gray-700 bg-gray-950 px-2 py-2.5 text-base text-gray-100"
              placeholder="kg"
            />
            <div class="ml-auto flex items-center gap-3">
              <button
                type="button"
                class="min-h-11 min-w-11 rounded-md px-3 py-2 text-sm font-medium transition-colors"
                :class="s.completed ? 'bg-cyan-500 text-gray-950 active:bg-cyan-600' : 'bg-gray-800 text-gray-400 active:bg-gray-700'"
                @click="s.completed = !s.completed"
              >
                Done
              </button>
              <button
                type="button"
                class="flex min-h-11 min-w-11 items-center justify-center rounded-md p-2 text-red-400 active:bg-gray-800 active:text-red-300"
                @click="removeSet(exIndex, setIndex)"
              >
                ✕
              </button>
            </div>
          </div>
        </div>
        <button class="-m-2 mt-2 p-2 text-xs text-cyan-400 active:text-cyan-300" @click="addSet(exIndex)">+ Add set</button>
      </div>

      <button v-if="draft.length" class="rounded bg-cyan-500 px-4 py-3 font-medium text-gray-950 hover:bg-cyan-400 active:bg-cyan-600" @click="saveWorkout">
        Save workout
      </button>
    </div>
  </div>
</template>
