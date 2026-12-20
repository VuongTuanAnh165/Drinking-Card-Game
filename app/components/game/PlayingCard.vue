<template>
  <div
    ref="gestureSurfaceRef"
    class="relative mx-auto w-full max-w-[min(340px,62dvh)] select-none touch-none"
    style="perspective: 1200px;"
  >
    <div
      ref="cardWrapperRef"
      class="card-3d-preserve relative aspect-[5/7] w-full cursor-pointer will-change-transform"
      @click="handleTap"
    >
      <!-- MẶT LƯNG LÁ BÀI (CHƯA LẬT) -->
      <div
        class="card-face-hidden absolute inset-0 flex flex-col items-center justify-between rounded-[26px] border-2 border-white/20 bg-zinc-950 p-6 shadow-[0_24px_60px_rgba(0,0,0,0.65)]"
        :style="{
          background:
            'radial-gradient(circle at 30% 20%, var(--theme-glow-primary), transparent 60%), radial-gradient(circle at 75% 85%, var(--theme-glow-secondary), transparent 55%), #09090b',
        }"
      >
        <div class="flex w-full items-center justify-between text-xs font-bold uppercase tracking-widest text-white/50">
          <span>{{ isHotCard ? '⚡ KÈO NÓNG' : 'LẬT KÈO' }}</span>
          <span>{{ suitRankBadge || 'PARTY DECK' }}</span>
        </div>

        <div class="flex flex-col items-center text-center">
          <div
            class="mb-4 flex h-24 w-24 items-center justify-center rounded-3xl border border-white/20 bg-white/5 text-5xl shadow-inner"
          >
            {{ isHotCard ? '⚡' : card.suit ? suitSymbol : '🃏' }}
          </div>
          <p class="text-2xl font-extrabold tracking-tight text-white">
            LẬT KÈO
          </p>
          <p class="mt-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-cyan-300/80">
            {{ canInteract ? 'Chạm hoặc vuốt để lật bài' : 'Đang chờ người chơi lật bài' }}
          </p>
        </div>

        <div class="w-full rounded-2xl border border-white/10 bg-white/5 px-3 py-2.5 text-center">
          <p class="text-xs text-zinc-300">
            Lượt của
            <span class="font-extrabold text-white">{{ currentPlayer.avatar }} {{ currentPlayer.name }}</span>
          </p>
        </div>
      </div>

      <!-- MẶT TRƯỚC LÁ BÀI (ĐÃ LẬT) -->
      <div
        class="card-face-hidden absolute inset-0 flex flex-col justify-between rounded-[26px] border-2 bg-zinc-950 p-5 shadow-[0_24px_60px_rgba(0,0,0,0.7)]"
        :class="[cardAccentClass, { 'holo-shimmer': hasHolographicEffect }]"
        style="transform: rotateY(180deg);"
      >
        <!-- Header: Loại thẻ + Độ nóng -->
        <div class="flex items-start justify-between gap-2">
          <div class="flex flex-wrap items-center gap-1.5">
            <span
              class="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wider"
              :class="badgeStyleClass"
            >
              {{ cardTypeMeta.emoji }} {{ cardTypeMeta.label }}
            </span>
            <span
              v-if="isHotCard || card.isAiGenerated"
              class="inline-flex items-center rounded-full border border-fuchsia-400/50 bg-fuchsia-500/20 px-2 py-1 text-[10px] font-extrabold uppercase text-fuchsia-200"
            >
              ⚡ AI
            </span>
          </div>

          <div class="flex items-center gap-1.5">
            <span
              v-if="card.rank && card.suit"
              class="rounded-xl border border-white/15 bg-white/10 px-2.5 py-1 text-sm font-black"
              :class="isRedSuit ? 'text-rose-400' : 'text-white'"
            >
              {{ card.rank }}{{ suitSymbol }}
            </span>
            <span
              v-else
              class="rounded-full bg-white/5 px-2 py-1 text-xs"
              :title="`Độ nóng cấp ${card.intensity}`"
            >
              {{ '🔥'.repeat(card.intensity) }}
            </span>
          </div>
        </div>

        <!-- Nội dung chính -->
        <div class="my-auto flex flex-col items-center py-3 text-center">
          <h3 class="text-xl font-extrabold leading-snug text-white sm:text-2xl">
            {{ resolvedTitle }}
          </h3>
          <p class="mt-3 text-base font-medium leading-relaxed text-zinc-100 sm:text-[17px]">
            {{ resolvedContent }}
          </p>

          <div
            v-if="card.requiresVote"
            class="mt-3 inline-flex items-center gap-1.5 rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1 text-[11px] font-bold text-amber-200"
          >
            🗳️ Cần cả bàn chấm Đạt / Phạt
          </div>
        </div>

        <!-- Footer: Mức phạt thông minh 2 tầng (Có cồn / Không cồn) -->
        <div
          class="rounded-2xl border px-3.5 py-2.5"
          :class="
            penaltyInfo.isNonAlcohol
              ? 'border-emerald-400/35 bg-emerald-500/10'
              : 'border-white/15 bg-white/5'
          "
        >
          <div class="flex items-center justify-between gap-2 text-xs">
            <span class="font-semibold text-zinc-400">
              {{ penaltyInfo.isNonAlcohol ? 'Chế độ Không cồn:' : 'Nếu chịu phạt:' }}
            </span>
            <span
              class="font-extrabold"
              :class="penaltyInfo.isNonAlcohol ? 'text-emerald-300' : 'text-amber-300'"
            >
              {{ penaltyInfo.icon }} {{ penaltyInfo.text }}
            </span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useDrag } from '@vueuse/gesture'
import gsap from 'gsap'
import { computed, onMounted, ref, watch } from 'vue'
import { SUIT_LABELS } from '~/data/decks/kings-cup'
import { resolvePlayerPenalty } from '~/data/penalties'
import type { Card, CardType, PenaltyType, Player } from '~~/shared/types/game'

const props = withDefaults(
  defineProps<{
    card: Card
    resolvedTitle: string
    resolvedContent: string
    currentPlayer: Player
    defaultPenalty: PenaltyType
    isFlipped: boolean
    canInteract?: boolean
    isHotCard?: boolean
  }>(),
  {
    canInteract: true,
    isHotCard: false,
  },
)

const emit = defineEmits<{
  flip: []
  swipeComplete: []
  swipePenalty: []
}>()

const gestureSurfaceRef = ref<HTMLElement | null>(null)
const cardWrapperRef = ref<HTMLElement | null>(null)

const CARD_TYPE_META: Record<CardType, { label: string; emoji: string }> = {
  truth: { label: 'Thật', emoji: '🤫' },
  dare: { label: 'Thách', emoji: '🔥' },
  function: { label: 'Chức Năng', emoji: '🃏' },
  global_rule: { label: 'Luật Ngầm', emoji: '📜' },
  group: { label: 'Cả Bàn', emoji: '🎉' },
  duel: { label: 'Đấu Đôi', emoji: '⚔️' },
  time_bomb: { label: 'Bom Hẹn Giờ', emoji: '💣' },
}

const cardTypeMeta = computed(() => CARD_TYPE_META[props.card.type])

const suitSymbol = computed(() => (props.card.suit ? SUIT_LABELS[props.card.suit].symbol : ''))
const isRedSuit = computed(
  () => props.card.suit === 'hearts' || props.card.suit === 'diamonds',
)
const suitRankBadge = computed(() =>
  props.card.rank && props.card.suit ? `${props.card.rank}${suitSymbol.value}` : '',
)

const hasHolographicEffect = computed(
  () =>
    props.card.intensity === 3 ||
    props.card.vibe === 'spicy_18' ||
    Boolean(props.card.isAiGenerated) ||
    props.card.rank === 'K',
)

const penaltyInfo = computed(() =>
  resolvePlayerPenalty(
    props.currentPlayer,
    props.defaultPenalty,
    props.card.penaltyWeight ?? 2,
    props.card.id.length,
  ),
)

const cardAccentClass = computed(() => {
  switch (props.card.type) {
    case 'truth':
      return 'border-cyan-400/60'
    case 'dare':
      return 'border-pink-500/60'
    case 'function':
      return 'border-amber-400/70'
    case 'global_rule':
      return 'border-violet-400/70'
    case 'group':
      return 'border-emerald-400/60'
    case 'duel':
      return 'border-orange-400/70'
    case 'time_bomb':
      return 'border-rose-500/80'
  }
})

const badgeStyleClass = computed(() => {
  switch (props.card.type) {
    case 'truth':
      return 'border-cyan-400/40 bg-cyan-500/15 text-cyan-200'
    case 'dare':
      return 'border-pink-500/40 bg-pink-500/15 text-pink-200'
    case 'function':
      return 'border-amber-400/45 bg-amber-500/15 text-amber-200'
    case 'global_rule':
      return 'border-violet-400/45 bg-violet-500/15 text-violet-200'
    case 'group':
      return 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
    case 'duel':
      return 'border-orange-400/45 bg-orange-500/15 text-orange-200'
    case 'time_bomb':
      return 'border-rose-500/50 bg-rose-500/20 text-rose-200'
  }
})

function animateFlip(flipped: boolean, immediate = false) {
  const el = cardWrapperRef.value
  if (!el) return
  gsap.to(el, {
    rotateY: flipped ? 180 : 0,
    x: 0,
    y: 0,
    rotateZ: 0,
    duration: immediate ? 0 : 0.52,
    ease: 'back.out(1.4)',
  })
}

onMounted(() => {
  animateFlip(props.isFlipped, true)
})

watch(
  () => props.isFlipped,
  (flipped) => {
    animateFlip(flipped)
  },
)

watch(
  () => props.card.id,
  () => {
    animateFlip(props.isFlipped, true)
  },
)

function handleTap() {
  if (!props.canInteract || props.isFlipped) return
  emit('flip')
}

useDrag(
  (state) => {
    if (!props.canInteract) return
    const el = cardWrapperRef.value
    if (!el) return

    const [mx, my] = state.movement
    if (state.dragging) {
      const clampedX = Math.max(-140, Math.min(140, mx))
      const clampedY = Math.max(-110, Math.min(80, my))
      gsap.set(el, {
        x: clampedX,
        y: clampedY,
        rotateZ: clampedX * 0.06,
      })
      return
    }

    // Released
    if (!props.isFlipped && (Math.abs(mx) > 65 || my < -65 || state.velocity > 0.6)) {
      gsap.to(el, { x: 0, y: 0, rotateZ: 0, duration: 0.2 })
      emit('flip')
      return
    }

    if (props.isFlipped && mx > 105) {
      gsap.to(el, { x: 0, y: 0, rotateZ: 0, duration: 0.25, ease: 'power2.out' })
      emit('swipeComplete')
      return
    }

    if (props.isFlipped && mx < -105) {
      gsap.to(el, { x: 0, y: 0, rotateZ: 0, duration: 0.25, ease: 'power2.out' })
      emit('swipePenalty')
      return
    }

    gsap.to(el, {
      x: 0,
      y: 0,
      rotateZ: 0,
      duration: 0.35,
      ease: 'elastic.out(1, 0.55)',
    })
  },
  {
    domTarget: gestureSurfaceRef,
    filterTaps: true,
  },
)
</script>
