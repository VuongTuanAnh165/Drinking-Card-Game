<script setup lang="ts">
import type { AmbientTheme } from '~/components/ui/AmbientBackground.vue'

const activeTheme = useState<AmbientTheme>('latkeo-theme', () => 'party')

useHead({
  htmlAttrs: {
    'data-theme': activeTheme,
  },
})
</script>

<template>
  <UApp>
    <div class="tabletop-viewport relative flex flex-col overflow-x-hidden overflow-y-auto text-zinc-50">
      <AmbientBackground :theme="activeTheme" />
      <NuxtRouteAnnouncer />
      <main class="flex-1 flex flex-col">
        <NuxtPage />
      </main>
    </div>
  </UApp>
</template>
