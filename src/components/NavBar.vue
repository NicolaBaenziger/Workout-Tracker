<script setup lang="ts">
import { House, ClipboardList, ListChecks, Repeat, Dumbbell, Clock, ChartColumn } from '@lucide/vue'

const links = [
  { to: '/', label: 'Home', icon: House },
  { to: '/log', label: 'Log', icon: ClipboardList },
  { to: '/routines', label: 'Routines', icon: ListChecks },
  { to: '/mesocycles', label: 'Cycles', icon: Repeat },
  { to: '/exercises', label: 'Exercises', icon: Dumbbell },
  { to: '/history', label: 'History', icon: Clock },
  { to: '/stats', label: 'Stats', icon: ChartColumn },
]
</script>

<template>
  <nav
    class="sticky bottom-0 z-10 flex justify-around border-t border-gray-800 bg-gray-900/95 backdrop-blur sm:sticky sm:top-0 sm:bottom-auto sm:justify-start sm:gap-6 sm:border-t-0 sm:border-b sm:px-6 sm:py-3"
    style="padding-bottom: env(safe-area-inset-bottom)"
  >
    <RouterLink
      v-for="link in links"
      :key="link.to"
      :to="link.to"
      class="flex min-h-11 flex-1 flex-col items-center justify-center gap-0.5 px-2 py-3.5 text-center text-xs text-gray-400 active:bg-gray-800 sm:flex-none sm:flex-row sm:gap-1.5 sm:px-3 sm:text-sm"
      active-class="text-cyan-400"
      exact-active-class="text-cyan-400"
    >
      <component :is="link.icon" :size="18" />
      {{ link.label }}
    </RouterLink>
  </nav>
</template>
