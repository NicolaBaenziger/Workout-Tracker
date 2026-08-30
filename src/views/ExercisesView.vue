<script setup lang="ts">
import { ref } from 'vue'
import { useExercisesStore } from '../stores/exercises'

const store = useExercisesStore()

const newName = ref('')
const newMuscleGroup = ref('')
const editingId = ref<number | null>(null)
const editName = ref('')
const editMuscleGroup = ref('')

async function addExercise() {
  if (!newName.value.trim()) return
  await store.addExercise({ name: newName.value.trim(), muscleGroup: newMuscleGroup.value.trim() || 'Other' })
  newName.value = ''
  newMuscleGroup.value = ''
}

function startEdit(id: number, name: string, muscleGroup: string) {
  editingId.value = id
  editName.value = name
  editMuscleGroup.value = muscleGroup
}

async function saveEdit() {
  if (editingId.value === null) return
  await store.updateExercise(editingId.value, { name: editName.value.trim(), muscleGroup: editMuscleGroup.value.trim() })
  editingId.value = null
}

async function removeExercise(id: number) {
  if (!window.confirm('Delete this exercise? Routines and mesocycles that reference it will show it as unknown.')) return
  await store.deleteExercise(id)
}
</script>

<template>
  <div class="flex flex-col gap-6">
    <h1 class="text-xl font-semibold text-gray-100">Exercises</h1>

    <form class="flex flex-col gap-2 rounded-lg border border-gray-800 bg-gray-900 p-4" @submit.prevent="addExercise">
      <input
        v-model="newName"
        type="text"
        placeholder="Exercise name"
        class="rounded border border-gray-700 bg-gray-950 px-3 py-2 text-gray-100"
      />
      <input
        v-model="newMuscleGroup"
        type="text"
        placeholder="Muscle group (optional)"
        class="rounded border border-gray-700 bg-gray-950 px-3 py-2 text-gray-100"
      />
      <button type="submit" class="rounded bg-cyan-500 px-3 py-2 font-medium text-gray-950 hover:bg-cyan-400 active:bg-cyan-600">
        Add exercise
      </button>
    </form>

    <ul class="flex flex-col gap-2">
      <li
        v-for="ex in store.exercises"
        :key="ex.id"
        class="rounded-lg border border-gray-800 bg-gray-900 p-3"
      >
        <div v-if="editingId === ex.id" class="flex flex-col gap-2">
          <input v-model="editName" class="rounded border border-gray-700 bg-gray-950 px-3 py-2 text-gray-100" />
          <input v-model="editMuscleGroup" class="rounded border border-gray-700 bg-gray-950 px-3 py-2 text-gray-100" />
          <div class="flex gap-2">
            <button class="rounded bg-cyan-500 px-3 py-2 text-sm text-gray-950 active:bg-cyan-600" @click="saveEdit">Save</button>
            <button class="rounded bg-gray-700 px-3 py-2 text-sm text-gray-100 active:bg-gray-600" @click="editingId = null">Cancel</button>
          </div>
        </div>
        <div v-else class="flex items-center justify-between">
          <div>
            <p class="text-gray-100">{{ ex.name }}</p>
            <p class="text-sm text-gray-500">{{ ex.muscleGroup }}</p>
          </div>
          <div class="flex gap-3 text-sm">
            <button class="-m-2 p-2 text-cyan-400 active:text-cyan-300" @click="startEdit(ex.id!, ex.name, ex.muscleGroup)">Edit</button>
            <button class="-m-2 p-2 text-red-400 active:text-red-300" @click="removeExercise(ex.id!)">Delete</button>
          </div>
        </div>
      </li>
    </ul>
    <p v-if="!store.exercises.length" class="text-sm text-gray-500">No exercises yet.</p>
  </div>
</template>
