<script setup lang="ts">
import type { AmbientTheme } from '~/components/ui/AmbientBackground.vue'

const activeTheme = useState<AmbientTheme>('latkeo-theme', () => 'party')

useHead({
  htmlAttrs: {
    'data-theme': activeTheme,
  },
})

// Site-wide share card; social crawlers need absolute image URLs
const ogImage = `${useRuntimeConfig().public.siteUrl.replace(/\/+$/, '')}/og-image.png`
useSeoMeta({
  ogType: 'website',
  ogSiteName: 'LẬT KÈO',
  ogLocale: 'vi_VN',
  ogImage,
  ogImageWidth: 1200,
  ogImageHeight: 630,
  ogImageType: 'image/png',
  ogImageAlt: 'LẬT KÈO — Lật bài là tới, Không lối thoát!',
  twitterCard: 'summary_large_image',
  twitterImage: ogImage,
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
