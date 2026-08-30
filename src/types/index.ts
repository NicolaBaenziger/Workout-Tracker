export interface Exercise {
  id?: number
  name: string
  muscleGroup: string
  notes?: string
}

export interface RoutineExercise {
  exerciseId: number
  targetSets: number
  targetReps: number
  targetWeight?: number
}

export interface Routine {
  id?: number
  name: string
  exercises: RoutineExercise[]
}

export type ProgressionType = 'linear'

export interface MesocycleExercise {
  exerciseId: number
  targetSets: number
  repRangeMin: number
  repRangeMax: number
  startWeight: number
  weightIncrementPerWeek: number
  progressionType: ProgressionType
}

export interface MesocycleDay {
  dayLabel: string
  exercises: MesocycleExercise[]
}

export type MesocycleStatus = 'active' | 'completed'

export interface Mesocycle {
  id?: number
  name: string
  startDate: string
  durationWeeks: number
  status: MesocycleStatus
  days: MesocycleDay[]
}

export interface WorkoutSet {
  reps: number
  weight: number
  completed: boolean
}

export interface WorkoutExercise {
  exerciseId: number
  sets: WorkoutSet[]
}

export type WorkoutSource =
  | { type: 'routine'; refId: number }
  | { type: 'mesocycle'; refId: number; dayLabel: string; week: number }
  | { type: 'blank' }

export interface Workout {
  id?: number
  date: string
  name: string
  source: WorkoutSource
  exercises: WorkoutExercise[]
}
