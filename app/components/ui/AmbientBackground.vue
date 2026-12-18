<script setup lang="ts">
import type { VibeLevel } from '~~/shared/types/game'

export type AmbientTheme = VibeLevel | 'kings_cup'

interface ThemePalette {
  bg: string
  primaryGlow: string
  secondaryGlow: string
  gridLine: string
}

const props = withDefaults(
  defineProps<{
    theme?: AmbientTheme
  }>(),
  {
    theme: 'party',
  },
)

const THEME_PALETTES: Record<AmbientTheme, ThemePalette> = {
  chill: {
    bg: '#09090B',
    primaryGlow: 'rgba(6, 182, 212, 0.22)',
    secondaryGlow: 'rgba(236, 72, 153, 0.18)',
    gridLine: 'rgba(6, 182, 212, 0.06)',
  },
  party: {
    bg: '#09090B',
    primaryGlow: 'rgba(6, 182, 212, 0.24)',
    secondaryGlow: 'rgba(236, 72, 153, 0.22)',
    gridLine: 'rgba(236, 72, 153, 0.06)',
  },
  couple: {
    bg: '#1A050A',
    primaryGlow: 'rgba(244, 63, 94, 0.26)',
    secondaryGlow: 'rgba(251, 191, 36, 0.18)',
    gridLine: 'rgba(244, 63, 94, 0.07)',
  },
  spicy_18: {
    bg: '#0F0518',
    primaryGlow: 'rgba(225, 29, 72, 0.26)',
    secondaryGlow: 'rgba(245, 158, 11, 0.2)',
    gridLine: 'rgba(225, 29, 72, 0.07)',
  },
  kings_cup: {
    bg: '#041C15',
    primaryGlow: 'rgba(234, 179, 8, 0.22)',
    secondaryGlow: 'rgba(16, 185, 129, 0.22)',
    gridLine: 'rgba(234, 179, 8, 0.06)',
  },
}

const palette = computed(() => THEME_PALETTES[props.theme])

const topOrbStyle = computed(() => ({
  background: `radial-gradient(circle, ${palette.value.primaryGlow} 0%, transparent 70%)`,
}))

const bottomOrbStyle = computed(() => ({
  background: `radial-gradient(circle, ${palette.value.secondaryGlow} 0%, transparent 70%)`,
}))

const gridStyle = computed(() => ({
  backgroundImage: `linear-gradient(to right, ${palette.value.gridLine} 1px, transparent 1px), linear-gradient(to bottom, ${palette.value.gridLine} 1px, transparent 1px)`,
  backgroundSize: '42px 42px',
}))
</script>

<template>
  <div
    :data-theme="props.theme"
    class="pointer-events-none fixed inset-0 -z-10 overflow-hidden transition-colors duration-500"
    :style="{ backgroundColor: palette.bg }"
    aria-hidden="true"
  >
    <!-- Subtle Tabletop Neon Grid -->
    <div class="absolute inset-0 opacity-60" :style="gridStyle" />

    <!-- Static GPU-friendly radial glow orbs (no blur filter animation) -->
    <div
      class="absolute -top-28 -left-24 h-[28rem] w-[28rem] rounded-full opacity-90 will-change-transform"
      :style="topOrbStyle"
    />
    <div
      class="absolute -right-24 -bottom-28 h-[30rem] w-[30rem] rounded-full opacity-85 will-change-transform"
      :style="bottomOrbStyle"
    />

    <!-- Soft center tabletop vignette -->
    <div
      class="absolute inset-0"
      style="background: radial-gradient(circle at 50% 42%, transparent 30%, rgba(0, 0, 0, 0.55) 100%);"
    />
  </div>
</template>
