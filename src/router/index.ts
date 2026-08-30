import { createRouter, createWebHistory } from 'vue-router'

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'home', component: () => import('../views/HomeView.vue') },
    { path: '/exercises', name: 'exercises', component: () => import('../views/ExercisesView.vue') },
    { path: '/routines', name: 'routines', component: () => import('../views/RoutinesView.vue') },
    { path: '/mesocycles', name: 'mesocycles', component: () => import('../views/MesocyclesView.vue') },
    { path: '/log', name: 'log', component: () => import('../views/LogWorkoutView.vue') },
    { path: '/history', name: 'history', component: () => import('../views/HistoryView.vue') },
    {
      path: '/history/:id',
      name: 'workout-detail',
      component: () => import('../views/WorkoutDetailView.vue'),
      props: true,
    },
    { path: '/stats', name: 'stats', component: () => import('../views/StatsView.vue') },
  ],
})
