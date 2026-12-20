<template>
  <div
    v-if="visible && currentPlayer"
    class="fixed inset-0 z-40 flex flex-col items-center justify-between bg-zinc-950/95 px-6 pt-10 pb-[max(2.5rem,env(safe-area-inset-bottom))] text-center"
    style="backdrop-filter: blur(12px);"
    @click="emit('ready')"
  >
    <div class="flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-1.5 text-xs font-bold text-zinc-300">
      <span>{{ turnDirection === 1 ? '↻ Vòng thuận chiều' : '↺ Vòng đảo chiều' }}</span>
    </div>

    <div class="max-w-sm space-y-4">
      <div
        v-if="penaltyNotice && penaltyNotice.lines.length > 0"
        class="space-y-1.5 rounded-2xl border border-amber-400/35 bg-amber-500/10 p-3 text-left text-xs text-amber-100"
      >
        <p class="font-extrabold uppercase tracking-wider text-amber-300">Vừa chốt phạt</p>
        <p
          v-for="line in penaltyNotice.lines"
          :key="`${line.uid}-${line.isLinked}`"
          :class="line.isLinked ? 'text-pink-200' : ''"
        >
          <span class="font-bold">{{ line.avatar }} {{ line.name }}</span>
          <span v-if="line.isLinked" class="font-bold"> (🔗 Cạ cứng kéo theo)</span>:
          {{ line.icon }} {{ line.text }}
        </p>
      </div>

      <div class="mx-auto flex h-24 w-24 items-center justify-center rounded-3xl border-2 border-cyan-400/60 bg-cyan-500/15 text-5xl shadow-[0_0_40px_rgba(6,182,212,0.28)]">
        {{ currentPlayer.avatar }}
      </div>

      <div>
        <p class="text-xs font-extrabold uppercase tracking-[0.25em] text-cyan-300">
          Chuyền máy cho
        </p>
        <h2 class="mt-1 text-3xl font-black text-white sm:text-4xl">
          {{ currentPlayer.name }}
        </h2>
        <p v-if="currentPlayer.isNonAlcohol" class="mt-1.5 text-xs font-bold text-emerald-300">
          🥤 Chế độ Không cồn: {{ currentPlayer.customPenaltyText || 'Đồ uống không cồn' }}
        </p>
      </div>
    </div>

    <button
      type="button"
      class="min-h-14 w-full max-w-sm rounded-2xl bg-gradient-to-r from-cyan-400 to-pink-500 px-6 text-base font-black text-zinc-950 shadow-lg transition active:translate-y-0.5"
      @click.stop="emit('ready')"
    >
      Tôi là {{ currentPlayer.name }} — Chạm để rút bài!
    </button>
  </div>
</template>

<script setup lang="ts">
import type { PendingPenaltyNotice } from '~/stores/gameStore'
import type { Player } from '~~/shared/types/game'

defineProps<{
  visible: boolean
  currentPlayer: Player | null
  turnDirection: 1 | -1
  penaltyNotice?: PendingPenaltyNotice | null
}>()

const emit = defineEmits<{
  ready: []
}>()
</script>
