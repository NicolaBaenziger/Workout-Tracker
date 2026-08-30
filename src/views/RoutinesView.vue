<script setup lang="ts">
import { ref } from 'vue'
import { useRoutinesStore } from '../stores/routines'
import { useExercisesStore } from '../stores/exercises'
import type { RoutineExercise } from '../types'

const routinesStore = useRoutinesStore()
const exercisesStore = useExercisesStore()

const editingId = ref<number | null>(null)
const name = ref('')
const draftExercises = ref<RoutineExercise[]>([])

const pickExerciseId = ref<number | null>(null)
const pickSets = ref(3)
const pickReps = ref(10)
const pickWeight = ref<number | undefined>(undefined)

function exerciseName(id: number): string {
  return exercisesStore.exercises.find((e) => e.id === id)?.name ?? 'Unknown exercise'
}

function addDraftExercise() {
  if (pickExerciseId.value === null) return
  draftExercises.value.push({
    exerciseId: pickExerciseId.value,
    targetSets: pickSets.value,
    targetReps: pickReps.value,
    targetWeight: pickWeight.value,
  })
  pickExerciseId.value = null
  pickWeight.value = undefined
}

function removeDraftExercise(index: number) {
  draftExercises.value.splice(index, 1)
}

function resetForm() {
  editingId.value = null
  name.value = ''
  draftExercises.value = []
}

function editRoutine(id: number) {
  const routine = routinesStore.routines.find((r) => r.id === id)
  if (!routine) return
  editingId.value = id
  name.value = routine.name
  draftExercises.value = routine.exercises.map((e) => ({ ...e }))
}

async function saveRoutine() {
  if (!name.value.trim() || draftExercises.value.length === 0) return
  if (editingId.value === null) {
    await routinesStore.addRoutine({ name: name.value.trim(), exercises: draftExercises.value })
  } else {
    await routinesStore.updateRoutine(editingId.value, { name: name.value.trim(), exercises: draftExercises.value })
  }
  resetForm()
}

async function deleteRoutine(id: number) {
  if (!window.confirm('Delete this routine? This cannot be undone.')) return
  await routinesStore.deleteRoutine(id)
  if (editingId.value === id) resetForm()
}
</script>

<template>
  <div class="flex flex-col gap-6">
    <h1 class="text-xl font-semibold text-gray-100">Routines</h1>

    <form class="flex flex-col gap-3 rounded-lg border border-gray-800 bg-gray-900 p-4" @submit.prevent="saveRoutine">
      <input
        v-model="name"
        type="text"
        placeholder="Routine name (e.g. Push Day)"
        class="rounded border border-gray-700 bg-gray-950 px-3 py-2 text-gray-100"
      />

      <ul v-if="draftExercises.length" class="flex flex-col gap-1">
        <li
          v-for="(de, i) in draftExercises"
          :key="i"
          class="flex items-center justify-between rounded bg-gray-950 px-3 py-2 text-sm"
        >
          <span class="text-gray-200">
            {{ exerciseName(de.exerciseId) }} — {{ de.targetSets }}×{{ de.targetReps }}
            <template v-if="de.targetWeight">@ {{ de.targetWeight }}kg</template>
          </span>
          <button type="button" class="-m-2 p-2 text-red-400 active:text-red-300" @click="removeDraftExercise(i)">Remove</button>
        </li>
      </ul>

      <div class="flex flex-col gap-2 rounded bg-gray-950 p-3">
        <select v-model.number="pickExerciseId" class="rounded border border-gray-700 bg-gray-900 px-3 py-2 text-gray-100">
          <option :value="null" disabled>Exercise</option>
          <option v-for="ex in exercisesStore.exercises" :key="ex.id" :value="ex.id">{{ ex.name }}</option>
        </select>
        <div class="grid grid-cols-3 gap-2">
          <label class="flex flex-col gap-0.5">
            <span class="text-[10px] uppercase tracking-wide text-gray-500">Sets</span>
            <input v-model.number="pickSets" type="number" inputmode="numeric" min="1" class="rounded border border-gray-700 bg-gray-900 px-2 py-2 text-gray-100" placeholder="Sets" />
          </label>
          <label class="flex flex-col gap-0.5">
            <span class="text-[10px] uppercase tracking-wide text-gray-500">Reps</span>
            <input v-model.number="pickReps" type="number" inputmode="numeric" min="1" class="rounded border border-gray-700 bg-gray-900 px-2 py-2 text-gray-100" placeholder="Reps" />
          </label>
          <label class="flex flex-col gap-0.5">
            <span class="text-[10px] uppercase tracking-wide text-gray-500">Weight (kg)</span>
            <input v-model.number="pickWeight" type="number" inputmode="decimal" min="0" step="0.5" class="rounded border border-gray-700 bg-gray-900 px-2 py-2 text-gray-100" placeholder="kg" />
          </label>
        </div>
        <button type="button" class="self-start rounded bg-gray-700 px-4 py-2 text-sm text-gray-100 active:bg-gray-600" @click="addDraftExercise">Add exercise</button>
      </div>

      <div class="flex gap-2">
        <button type="submit" class="rounded bg-cyan-500 px-3 py-2 font-medium text-gray-950 hover:bg-cyan-400 active:bg-cyan-600">
          {{ editingId === null ? 'Save routine' : 'Update routine' }}
        </button>
        <button v-if="editingId !== null" type="button" class="rounded bg-gray-700 px-3 py-2 text-gray-100 active:bg-gray-600" @click="resetForm">
          Cancel
        </button>
      </div>
    </form>

    <ul class="flex flex-col gap-2">
      <li v-for="r in routinesStore.routines" :key="r.id" class="rounded-lg border border-gray-800 bg-gray-900 p-3">
        <div class="flex items-center justify-between">
          <div>
            <p class="text-gray-100">{{ r.name }}</p>
            <p class="text-sm text-gray-500">{{ r.exercises.length }} exercises</p>
          </div>
          <div class="flex gap-3 text-sm">
            <button class="-m-2 p-2 text-cyan-400 active:text-cyan-300" @click="editRoutine(r.id!)">Edit</button>
            <button class="-m-2 p-2 text-red-400 active:text-red-300" @click="deleteRoutine(r.id!)">Delete</button>
          </div>
        </div>
      </li>
    </ul>
    <p v-if="!routinesStore.routines.length" class="text-sm text-gray-500">No routines yet.</p>
  </div>
</template>
