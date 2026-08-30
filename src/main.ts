import { createApp } from 'vue'
import { createPinia } from 'pinia'
import './style.css'
import App from './App.vue'
import { router } from './router'
import { seedDefaultExercises } from './db/db'

seedDefaultExercises()

if (import.meta.env.DEV) {
  import('./db/seed').then(({ seedSampleData }) =>
    seedSampleData().then((seeded) => {
      if (seeded) console.info('[dev] Seeded sample data for local preview.')
    }),
  )
}

createApp(App).use(createPinia()).use(router).mount('#app')
