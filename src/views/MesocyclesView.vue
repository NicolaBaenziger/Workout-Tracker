<script setup lang="ts">
import { ref, computed } from 'vue'
import { useMesocyclesStore } from '../stores/mesocycles'
import { useExercisesStore } from '../stores/exercises'
import { useWorkoutsStore } from '../stores/workouts'
import { buildWeekPerformanceHistory, calculateWeekTarget, suggestNextCycleStartWeight } from '../lib/progression'
import type { Mesocycle, MesocycleDay, MesocycleExercise } from '../types'

const mesocyclesStore = useMesocyclesStore()
const exercisesStore = useExercisesStore()
const workoutsStore = useWorkoutsStore()

const showBuilder = ref(false)
const name = ref('')
const durationWeeks = ref(6)
const days = ref<MesocycleDay[]>([])
const activeDayIndex = ref<number | null>(null)
const newDayLabel = ref('')

const pickExerciseId = ref<number | null>(null)
const pickSets = ref(3)
const pickRepMin = ref(8)
const pickRepMax = ref(12)
const pickStartWeight = ref(20)
const pickIncrement = ref(2.5)

const expandedId = ref<number | null>(null)

function exerciseName(id: number): string {
  return exercisesStore.exercises.find((e) => e.id === id)?.name ?? 'Unknown exercise'
}

function addDay() {
  if (!newDayLabel.value.trim()) return
  days.value.push({ dayLabel: newDayLabel.value.trim(), exercises: [] })
  activeDayIndex.value = days.value.length - 1
  newDayLabel.value = ''
}

function removeDay(index: number) {
  days.value.splice(index, 1)
  if (activeDayIndex.value === index) activeDayIndex.value = null
}

function addExerciseToActiveDay() {
  if (activeDayIndex.value === null || pickExerciseId.value === null) return
  const exercise: MesocycleExercise = {
    exerciseId: pickExerciseId.value,
    targetSets: pickSets.value,
    repRangeMin: pickRepMin.value,
    repRangeMax: pickRepMax.value,
    startWeight: pickStartWeight.value,
    weightIncrementPerWeek: pickIncrement.value,
    progressionType: 'linear',
  }
  days.value[activeDayIndex.value].exercises.push(exercise)
  pickExerciseId.value = null
}

function removeExerciseFromDay(dayIndex: number, exIndex: number) {
  days.value[dayIndex].exercises.splice(exIndex, 1)
}

function resetBuilder() {
  showBuilder.value = false
  name.value = ''
  durationWeeks.value = 6
  days.value = []
  activeDayIndex.value = null
}

async function saveMesocycle() {
  if (!name.value.trim() || days.value.length === 0) return
  await mesocyclesStore.addMesocycle({
    name: name.value.trim(),
    startDate: new Date().toISOString(),
    durationWeeks: durationWeeks.value,
    status: 'active',
    days: days.value,
  })
  resetBuilder()
}

function startNextCycle(previous: Mesocycle) {
  showBuilder.value = true
  name.value = `${previous.name} (next)`
  durationWeeks.value = previous.durationWeeks
  days.value = previous.days.map((day) => ({
    dayLabel: day.dayLabel,
    exercises: day.exercises.map((ex) => {
      const history = buildWeekPerformanceHistory(
        workoutsStore.workouts,
        previous.id!,
        day.dayLabel,
        ex.exerciseId,
        ex.repRangeMin,
        ex.targetSets,
      )
      return { ...ex, startWeight: suggestNextCycleStartWeight(ex, previous.durationWeeks, 0.05, history) }
    }),
  }))
}

/** This week's computed target for one mesocycle-day exercise, factoring in logged performance. */
function weekTargetFor(m: Mesocycle, day: MesocycleDay, ex: MesocycleExercise) {
  const week = mesocyclesStore.currentWeekOf(m)
  const history = buildWeekPerformanceHistory(workoutsStore.workouts, m.id!, day.dayLabel, ex.exerciseId, ex.repRangeMin, ex.targetSets)
  return calculateWeekTarget(ex, week, { durationWeeks: m.durationWeeks, history })
}

async function completeMesocycle(id: number) {
  await mesocyclesStore.completeMesocycle(id)
}

async function deleteMesocycle(id: number) {
  if (!window.confirm('Delete this mesocycle? This will permanently remove its plan and progression history.')) return
  await mesocyclesStore.deleteMesocycle(id)
}

const sortedMesocycles = computed(() =>
  [...mesocyclesStore.mesocycles].sort((a, b) => new Date(b.startDate).getTime() - new Date(a.startDate).getTime()),
)
</script>

<template>
  <div class="flex flex-col gap-6">
    <div class="flex items-center justify-between">
      <h1 class="text-xl font-semibold text-gray-100">Mesocycles</h1>
      <button class="rounded bg-cyan-500 px-3 py-1.5 text-sm font-medium text-gray-950 hover:bg-cyan-400 active:bg-cyan-600" @click="showBuilder = !showBuilder">
        {{ showBuilder ? 'Cancel' : 'New cycle' }}
      </button>
    </div>

    <form v-if="showBuilder" class="flex flex-col gap-3 rounded-lg border border-gray-800 bg-gray-900 p-4" @submit.prevent="saveMesocycle">
      <input v-model="name" type="text" placeholder="Cycle name (e.g. Strength Block 1)" class="rounded border border-gray-700 bg-gray-950 px-3 py-2 text-gray-100" />
      <label class="flex items-center gap-2 text-sm text-gray-300">
        Duration (weeks)
        <input v-model.number="durationWeeks" type="number" inputmode="numeric" min="1" class="w-16 rounded border border-gray-700 bg-gray-950 px-2 py-1 text-gray-100" />
      </label>

      <div class="flex gap-2">
        <input v-model="newDayLabel" type="text" placeholder="Day label (e.g. Day A)" class="flex-1 rounded border border-gray-700 bg-gray-950 px-3 py-2 text-gray-100" />
        <button type="button" class="rounded bg-gray-700 px-3 py-2 text-sm text-gray-100 active:bg-gray-600" @click="addDay">Add day</button>
      </div>

      <div v-for="(day, dIndex) in days" :key="dIndex" class="rounded border border-gray-800 bg-gray-950/60 p-3">
        <div class="mb-2 flex items-center justify-between">
          <p class="font-medium text-gray-200">{{ day.dayLabel }}</p>
          <div class="flex items-center gap-1">
            <button type="button" class="rounded px-2 py-1.5 text-sm text-cyan-400 active:bg-gray-800 active:text-cyan-300" @click="activeDayIndex = dIndex">Add exercise here</button>
            <button type="button" class="rounded px-2 py-1.5 text-sm text-red-400 active:bg-gray-800 active:text-red-300" @click="removeDay(dIndex)">Remove day</button>
          </div>
        </div>
        <ul v-if="day.exercises.length" class="flex flex-col gap-1 text-sm">
          <li v-for="(ex, eIndex) in day.exercises" :key="eIndex" class="flex items-center justify-between rounded bg-gray-950 px-2 py-1">
            <span class="text-gray-300">
              {{ exerciseName(ex.exerciseId) }} — {{ ex.targetSets }}×{{ ex.repRangeMin }}-{{ ex.repRangeMax }} starting {{ ex.startWeight }}kg (+{{ ex.weightIncrementPerWeek }}kg/wk)
            </span>
            <button type="button" class="-m-2 p-2 text-red-400 active:text-red-300" @click="removeExerciseFromDay(dIndex, eIndex)">Remove</button>
          </li>
        </ul>

        <div v-if="activeDayIndex === dIndex" class="mt-2 flex flex-col gap-2 rounded bg-gray-900/60 p-3">
          <select v-model.number="pickExerciseId" class="rounded border border-gray-700 bg-gray-900 px-3 py-2 text-gray-100">
            <option :value="null" disabled>Exercise</option>
            <option v-for="ex in exercisesStore.exercises" :key="ex.id" :value="ex.id">{{ ex.name }}</option>
          </select>
          <div class="grid grid-cols-3 gap-2 sm:grid-cols-6">
            <label class="flex flex-col gap-0.5">
              <span class="text-[10px] uppercase tracking-wide text-gray-500">Sets</span>
              <input v-model.number="pickSets" type="number" inputmode="numeric" min="1" class="w-full rounded border border-gray-700 bg-gray-900 px-2 py-2 text-gray-100" placeholder="Sets" />
            </label>
            <label class="flex flex-col gap-0.5">
              <span class="text-[10px] uppercase tracking-wide text-gray-500">Min reps</span>
              <input v-model.number="pickRepMin" type="number" inputmode="numeric" min="1" class="w-full rounded border border-gray-700 bg-gray-900 px-2 py-2 text-gray-100" placeholder="Min reps" />
            </label>
            <label class="flex flex-col gap-0.5">
              <span class="text-[10px] uppercase tracking-wide text-gray-500">Max reps</span>
              <input v-model.number="pickRepMax" type="number" inputmode="numeric" min="1" class="w-full rounded border border-gray-700 bg-gray-900 px-2 py-2 text-gray-100" placeholder="Max reps" />
            </label>
            <label class="flex flex-col gap-0.5">
              <span class="text-[10px] uppercase tracking-wide text-gray-500">Start kg</span>
              <input v-model.number="pickStartWeight" type="number" inputmode="decimal" min="0" step="0.5" class="w-full rounded border border-gray-700 bg-gray-900 px-2 py-2 text-gray-100" placeholder="Start kg" />
            </label>
            <label class="flex flex-col gap-0.5">
              <span class="text-[10px] uppercase tracking-wide text-gray-500">kg/week</span>
              <input v-model.number="pickIncrement" type="number" inputmode="decimal" step="0.5" class="w-full rounded border border-gray-700 bg-gray-900 px-2 py-2 text-gray-100" placeholder="kg/week" />
            </label>
            <button type="button" class="self-end rounded bg-gray-700 px-3 py-2 text-sm text-gray-100 active:bg-gray-600" @click="addExerciseToActiveDay">Add</button>
          </div>
        </div>
      </div>

      <button type="submit" class="rounded bg-cyan-500 px-3 py-2 font-medium text-gray-950 hover:bg-cyan-400 active:bg-cyan-600">Save cycle</button>
    </form>

    <ul class="flex flex-col gap-2">
      <li v-for="m in sortedMesocycles" :key="m.id" class="rounded-lg border border-gray-800 bg-gray-900 p-3">
        <div class="flex items-center justify-between">
          <div>
            <p class="text-gray-100">{{ m.name }}</p>
            <p class="text-sm" :class="m.status === 'active' ? 'text-cyan-400' : 'text-gray-500'">
              {{ m.status === 'active' ? `Week ${mesocyclesStore.currentWeekOf(m)} of ${m.durationWeeks}` : 'Completed' }}
            </p>
          </div>
          <div class="flex items-center gap-1 text-sm">
            <button class="rounded px-2 py-2 text-gray-400 active:bg-gray-800 active:text-gray-200" @click="expandedId = expandedId === m.id ? null : (m.id ?? null)">
              {{ expandedId === m.id ? 'Hide' : 'Details' }}
            </button>
            <button v-if="m.status === 'active'" class="rounded px-2 py-2 text-cyan-400 active:bg-gray-800 active:text-cyan-300" @click="completeMesocycle(m.id!)">Complete</button>
            <button v-else class="rounded px-2 py-2 text-cyan-400 active:bg-gray-800 active:text-cyan-300" @click="startNextCycle(m)">Start next</button>
            <button class="ml-1 rounded border-l border-gray-800 py-2 pr-2 pl-3 text-red-400 active:bg-gray-800 active:text-red-300" @click="deleteMesocycle(m.id!)">Delete</button>
          </div>
        </div>

        <div v-if="expandedId === m.id" class="mt-3 flex flex-col gap-3 border-t border-gray-800 pt-3">
          <div v-for="(day, dIndex) in m.days" :key="dIndex">
            <p class="text-sm font-medium text-gray-300">{{ day.dayLabel }}</p>
            <ul class="mt-1 flex flex-col gap-1 text-sm text-gray-400">
              <li v-for="(ex, eIndex) in day.exercises" :key="eIndex">
                {{ exerciseName(ex.exerciseId) }} —
                <span v-if="m.status === 'active'">
                  this week: {{ ex.targetSets }}×{{ ex.repRangeMin }}-{{ ex.repRangeMax }} @
                  {{ weekTargetFor(m, day, ex).targetWeight }}kg
                  <span v-if="weekTargetFor(m, day, ex).isDeload" class="text-amber-400">(deload)</span>
                </span>
                <span v-else>started {{ ex.startWeight }}kg (+{{ ex.weightIncrementPerWeek }}kg/wk)</span>
              </li>
            </ul>
          </div>
        </div>
      </li>
    </ul>
    <p v-if="!sortedMesocycles.length" class="text-sm text-gray-500">No mesocycles yet.</p>
  </div>
</template>
