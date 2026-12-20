<script setup lang="ts">
import type { NuxtError } from '#app'

const props = defineProps<{ error: NuxtError }>()

const is404 = computed(() => props.error.statusCode === 404)
const view = computed(() =>
  is404.value
    ? {
        icon: '🃏',
        title: 'Lạc bàn rồi!',
        text: 'Trang này không có trên bàn chơi. Có thể link bị gõ nhầm hoặc đã bị dọn đi.',
      }
    : {
        icon: '🍾',
        title: 'Bàn bị đổ nước rồi!',
        text: 'Có lỗi bất ngờ xảy ra. Thử tải lại trang, hoặc chơi 1 máy offline trong lúc chờ nhé.',
      },
)

useSeoMeta({ title: () => `${view.value.title} — LẬT KÈO`, robots: 'noindex, nofollow' })

function go(path: string) {
  void clearError({ redirect: path })
}
</script>

<template>
  <div class="tabletop-viewport flex flex-col items-center justify-center bg-zinc-950 px-6 text-center text-zinc-50">
    <div class="w-full max-w-sm pt-[env(safe-area-inset-top)] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      <p class="text-7xl" aria-hidden="true">{{ view.icon }}</p>
      <p class="mt-4 font-mono text-sm font-bold tracking-[0.3em] text-pink-300">LỖI {{ error.statusCode }}</p>
      <h1 class="mt-2 bg-gradient-to-r from-cyan-300 to-pink-400 bg-clip-text text-4xl font-black text-transparent">
        {{ view.title }}
      </h1>
      <p class="mt-3 text-sm text-zinc-300">{{ view.text }}</p>

      <div class="mt-8 space-y-2.5">
        <button
          type="button"
          class="min-h-14 w-full rounded-2xl bg-gradient-to-r from-cyan-400 to-pink-500 text-base font-black text-zinc-950 shadow-lg transition active:translate-y-0.5"
          @click="go('/')"
        >
          🏠 Về trang chủ
        </button>
        <button
          type="button"
          class="min-h-14 w-full rounded-2xl border border-white/15 bg-zinc-900 text-base font-extrabold text-zinc-100 transition active:translate-y-0.5"
          @click="go('/setup')"
        >
          🃏 Chơi 1 máy
        </button>
      </div>
    </div>
  </div>
</template>
