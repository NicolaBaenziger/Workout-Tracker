<script setup lang="ts">
import NavBar from './components/NavBar.vue'
</script>

<template>
  <div class="flex min-h-screen flex-col sm:flex-col-reverse">
    <NavBar />
    <main class="mx-auto w-full max-w-2xl flex-1 px-4 py-6">
      <RouterView />
    </main>
  </div>
</template>
