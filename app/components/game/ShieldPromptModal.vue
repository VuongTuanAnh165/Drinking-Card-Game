<template>
  <UModal
    :open="open"
    title="🛡️ Kích hoạt Kim Bài Miễn Tử?"
    :description="
      holder
        ? `${holder.avatar} ${holder.name} đang có ${holder.shields} Kim Bài Miễn Tử!`
        : ''
    "
    :dismissible="false"
  >
    <template #body>
      <div v-if="holder" class="rounded-2xl border border-amber-400/40 bg-amber-500/10 p-4 text-center">
        <div class="text-4xl">🛡️</div>
        <p class="mt-2 text-base font-extrabold text-amber-200">
          {{ holder.name }} sắp phải chịu phạt!
        </p>
        <p class="mt-1 text-xs text-zinc-300">
          Bạn muốn tiêu hao 1 Kim Bài Miễn Tử để thoát nạn ngay lượt này hay giữ lại dùng sau?
        </p>
      </div>
    </template>

    <template #footer>
      <div class="flex w-full gap-2.5">
        <button
          type="button"
          class="min-h-12 flex-1 rounded-xl border border-white/15 bg-white/5 px-3 text-xs font-bold text-zinc-200 transition active:translate-y-0.5"
          @click="emit('decide', false)"
        >
          Chịu phạt (Giữ khiên)
        </button>
        <button
          type="button"
          class="min-h-12 flex-1 rounded-xl bg-amber-400 px-3 text-sm font-extrabold text-zinc-950 transition active:translate-y-0.5"
          @click="emit('decide', true)"
        >
          🛡️ Dùng Khiên Né Phạt!
        </button>
      </div>
    </template>
  </UModal>
</template>

<script setup lang="ts">
import type { Player } from '~~/shared/types/game'

defineProps<{
  open: boolean
  holder: Player | null
}>()

const emit = defineEmits<{
  decide: [useShield: boolean]
}>()
</script>
