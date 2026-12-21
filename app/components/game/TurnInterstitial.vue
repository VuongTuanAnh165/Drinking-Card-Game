<template>
  <Transition name="overlay">
    <div
      v-if="visible && currentPlayer"
      class="fixed inset-0 z-40 flex flex-col items-center justify-between overflow-hidden bg-zinc-950/95 px-6 pt-10 pb-[max(2.5rem,env(safe-area-inset-bottom))] text-center"
      style="backdrop-filter: blur(12px);"
      @click="emit('ready')"
    >
      <div
        class="flex items-center gap-2 rounded-full border px-4 py-1.5 text-xs font-bold"
        :class="turnDirection === 1 ? 'border-white/15 bg-white/5 text-zinc-300' : 'border-amber-400/50 bg-amber-500/15 text-amber-200'"
      >
        <span
          :key="turnDirection"
          class="inline-block text-base"
          :class="turnDirection === 1 ? 'animate-orbit' : 'animate-orbit-reverse'"
          aria-hidden="true"
        >{{ turnDirection === 1 ? '↻' : '↺' }}</span>
        <span>{{ turnDirection === 1 ? 'Vòng thuận chiều' : 'Vòng đảo chiều!' }}</span>
      </div>

      <div class="max-w-sm space-y-5">
        <!-- Con dấu chốt phạt -->
        <div
          v-if="penaltyNotice && penaltyNotice.lines.length > 0"
          :key="noticeKey"
          class="animate-stamp space-y-1.5 rounded-2xl border-[3px] border-dashed border-rose-400/80 bg-rose-500/10 px-4 py-3 text-left text-sm text-rose-50 shadow-[0_0_30px_rgba(244,63,94,0.3)]"
        >
          <p class="text-center text-base font-black uppercase tracking-[0.3em] text-rose-300">Chốt phạt!</p>
          <p
            v-for="line in penaltyNotice.lines"
            :key="`${line.uid}-${line.isLinked}`"
            :class="line.isLinked ? 'text-pink-200' : ''"
          >
            <span class="mr-1 text-lg">{{ line.icon }}</span>
            <span class="font-bold">{{ line.avatar }} {{ line.name }}</span>
            <span v-if="line.isLinked" class="font-bold"> (🔗 Cạ cứng kéo theo)</span>:
            {{ line.text }}
          </p>
        </div>

        <!-- Spotlight người kế tiếp -->
        <div class="relative mx-auto h-32 w-32">
          <div
            aria-hidden="true"
            class="animate-breathe absolute -inset-6 rounded-full"
            style="background: radial-gradient(circle, var(--theme-glow-primary), transparent 70%);"
          />
          <div
            aria-hidden="true"
            class="animate-breathe absolute -inset-1 rounded-[2rem] border-2"
            style="border-color: var(--theme-accent-primary); box-shadow: 0 0 28px var(--theme-glow-primary);"
          />
          <div class="relative flex h-full w-full items-center justify-center rounded-[1.8rem] border border-white/15 bg-zinc-900 text-7xl">
            {{ currentPlayer.avatar }}
          </div>
        </div>

        <div>
          <p class="text-xs font-extrabold uppercase tracking-[0.25em]" style="color: var(--theme-accent-primary);">
            Chuyền máy cho
          </p>
          <h2 class="mt-1 text-4xl font-black text-white sm:text-5xl">
            {{ currentPlayer.name }}
          </h2>
          <p class="mt-2 text-sm text-zinc-400">{{ tagline }}</p>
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
  </Transition>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { PendingPenaltyNotice } from '~/stores/gameStore'
import type { Player } from '~~/shared/types/game'

const props = defineProps<{
  visible: boolean
  currentPlayer: Player | null
  turnDirection: 1 | -1
  penaltyNotice?: PendingPenaltyNotice | null
}>()

const emit = defineEmits<{
  ready: []
}>()

const TAGLINES = [
  'Hít một hơi thật sâu, lá này có thể "căng" đấy!',
  'Cả bàn đang nhìn bạn đó nha 👀',
  'Run tay thì cứ nói, không ai cười đâu... chắc vậy.',
  'Nhân phẩm lên đi nào!',
  'Lá tiếp theo đã được xào kỹ cho bạn.',
  'Không chịu chơi thì chịu uống nhé!',
]

// Stable per player + notice so it does not flicker on re-render
const tagline = computed(() => {
  const seed = (props.currentPlayer?.id ?? '').length + (props.penaltyNotice?.lines.length ?? 0) + (props.currentPlayer?.name.length ?? 0)
  return TAGLINES[seed % TAGLINES.length] ?? ''
})

const noticeKey = computed(() => props.penaltyNotice?.lines.map((l) => l.uid).join('|') ?? '')
</script>
