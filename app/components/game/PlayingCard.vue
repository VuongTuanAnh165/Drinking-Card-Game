<template>
  <div class="mx-auto w-full max-w-[min(340px,58dvh)]">
  <div
    ref="gestureSurfaceRef"
    class="relative w-full select-none touch-none"
    style="perspective: 1200px;"
  >
    <!-- Bóng đổ: nâng lên khi lật -->
    <div
      ref="shadowRef"
      aria-hidden="true"
      class="pointer-events-none absolute inset-x-[10%] -bottom-4 -z-10 h-10 rounded-[50%] bg-black/70 blur-xl"
    />

    <!-- Chồng bài còn lại phía sau -->
    <div
      v-for="layer in stackLayers"
      :key="`stack-${layer}`"
      aria-hidden="true"
      class="pointer-events-none absolute inset-0 rounded-[26px] border border-white/10 bg-zinc-900 transition-opacity duration-500"
      :style="{
        transform: `translate3d(${layer * 3}px, ${layer * 6}px, 0) rotate(${layer % 2 ? layer * 1.6 : -layer * 1.3}deg)`,
        opacity: 0.85 - layer * 0.2,
        zIndex: -layer,
        background: 'radial-gradient(circle at 30% 20%, var(--theme-glow-primary), transparent 65%), #0c0c10',
      }"
    />

    <div
      ref="cardWrapperRef"
      class="card-3d-preserve relative aspect-[5/7] w-full cursor-pointer"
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
            <button
              v-if="showSpeakButton && isFlipped"
              type="button"
              class="inline-flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-xl border px-2 text-xs font-extrabold transition active:scale-95"
              :class="
                isSpeaking
                  ? 'border-cyan-300 bg-cyan-400/25 text-cyan-100'
                  : 'border-white/15 bg-white/10 text-zinc-100 hover:border-cyan-300/60'
              "
              :aria-label="isSpeaking ? 'Dừng đọc lá bài' : 'Nghe MC đọc lá bài'"
              :aria-pressed="isSpeaking"
              @pointerdown.stop
              @touchstart.stop
              @click.stop="emit('toggleSpeak')"
            >
              <span v-if="isLoadingSpeech" class="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/30 border-t-cyan-300" />
              <span v-else-if="isSpeaking" class="inline-flex items-end gap-0.5 h-3.5">
                <span class="tts-bar h-3 w-0.5 rounded-full bg-cyan-200" />
                <span class="tts-bar tts-bar-2 h-3.5 w-0.5 rounded-full bg-cyan-200" />
                <span class="tts-bar tts-bar-3 h-2.5 w-0.5 rounded-full bg-cyan-200" />
              </span>
              <span v-else>🔊</span>
            </button>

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

        <!-- Vệt sáng quét 1 lần sau khi ngửa -->
        <div aria-hidden="true" class="pointer-events-none absolute inset-0 overflow-hidden rounded-[24px]">
          <div ref="glareRef" class="card-glare absolute inset-y-[-20%] left-0 w-1/2 opacity-0" />
        </div>
        <!-- Nháy viền cho lá độ nóng 3 -->
        <div
          ref="stingRef"
          aria-hidden="true"
          class="pointer-events-none absolute inset-0 rounded-[24px] opacity-0"
          :style="{ boxShadow: `inset 0 0 0 3px ${typeColor}, inset 0 0 48px ${typeColor}` }"
        />
        <!-- Phản hồi vuốt: phải = xong, trái = phạt -->
        <div
          ref="glowRightRef"
          aria-hidden="true"
          class="pointer-events-none absolute inset-0 rounded-[24px] opacity-0"
          style="box-shadow: inset 0 0 0 3px #34d399, inset 0 0 56px rgba(52, 211, 153, 0.55);"
        >
          <span class="absolute left-4 top-14 -rotate-12 rounded-xl border-2 border-emerald-300 bg-emerald-500/25 px-3 py-1 text-lg font-black text-emerald-100">
            {{ swipeRightLabel }}
          </span>
        </div>
        <div
          ref="glowLeftRef"
          aria-hidden="true"
          class="pointer-events-none absolute inset-0 rounded-[24px] opacity-0"
          style="box-shadow: inset 0 0 0 3px #fb7185, inset 0 0 56px rgba(244, 63, 94, 0.55);"
        >
          <span class="absolute right-4 top-14 rotate-12 rounded-xl border-2 border-rose-300 bg-rose-500/25 px-3 py-1 text-lg font-black text-rose-100">
            {{ swipeLeftLabel }}
          </span>
        </div>
      </div>
    </div>

    <!-- Vòng tia sáng theo loại thẻ -->
    <div aria-hidden="true" class="pointer-events-none absolute inset-0 z-10">
      <span
        v-for="n in BURST_COUNT"
        :key="`burst-${n}`"
        :ref="(el) => setBurstRef(el, n - 1)"
        class="absolute left-1/2 top-1/2 opacity-0"
        :class="n % 2 ? '-ml-[2px] -mt-3 h-6 w-1 rounded-full' : '-ml-1 -mt-1 h-2 w-2 rounded-full'"
        :style="{ background: typeColor, boxShadow: `0 0 10px ${typeColor}` }"
      />
    </div>
  </div>

  <!-- Tiến độ ván: nhịp 15/50/35 -->
  <div v-if="totalCards > 0" class="mt-4 flex items-center gap-2 px-1">
    <div
      class="relative h-1.5 flex-1 overflow-hidden rounded-full bg-white/10"
      role="progressbar"
      :aria-valuenow="clampedDrawn"
      :aria-valuemax="totalCards"
      :aria-label="`Đã rút ${clampedDrawn} trên ${totalCards} lá`"
    >
      <div
        class="absolute inset-0 origin-left rounded-full transition-transform duration-500 ease-out"
        :style="{ transform: `scaleX(${deckPhase.ratio})`, background: phaseColor, boxShadow: `0 0 8px ${phaseColor}` }"
      />
      <template v-if="showPhases">
        <span class="absolute inset-y-0 left-[20%] w-0.5 bg-zinc-950/80" />
        <span class="absolute inset-y-0 left-[70%] w-0.5 bg-zinc-950/80" />
      </template>
    </div>
    <span class="shrink-0 text-[11px] font-extrabold uppercase tracking-wider tabular-nums" :style="{ color: phaseColor }">
      <template v-if="showPhases">{{ deckPhase.label }} · </template>còn {{ cardsLeft }} lá
    </span>
  </div>
  </div>
</template>

<script setup lang="ts">
import { usePreferredReducedMotion } from '@vueuse/core'
import { useDrag } from '@vueuse/gesture'
import gsap from 'gsap'
import { type ComponentPublicInstance, computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useSoundAndHaptics } from '~/composables/useSoundAndHaptics'
import { getDeckPhase, getStackLayers } from '~/utils/deckPhase'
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
    /** Number of the card currently on the table (1-based) */
    drawnCount?: number
    totalCards?: number
    /** Colour the progress bar by the 15/50/35 heat phases (off for King's Cup) */
    showPhases?: boolean
    /** Empty label = that swipe direction does nothing for this card */
    swipeRightLabel?: string
    swipeLeftLabel?: string
    /** Show 1-tap MC Vietnamese text-to-speech button on the flipped card face */
    showSpeakButton?: boolean
    isSpeaking?: boolean
    isLoadingSpeech?: boolean
  }>(),
  {
    canInteract: true,
    isHotCard: false,
    drawnCount: 0,
    totalCards: 0,
    showPhases: true,
    swipeRightLabel: '',
    swipeLeftLabel: '',
    showSpeakButton: false,
    isSpeaking: false,
    isLoadingSpeech: false,
  },
)

const emit = defineEmits<{
  flip: []
  swipeComplete: []
  swipePenalty: []
  toggleSpeak: []
}>()

const gestureSurfaceRef = ref<HTMLElement | null>(null)
const cardWrapperRef = ref<HTMLElement | null>(null)
const shadowRef = ref<HTMLElement | null>(null)
const glareRef = ref<HTMLElement | null>(null)
const stingRef = ref<HTMLElement | null>(null)
const glowRightRef = ref<HTMLElement | null>(null)
const glowLeftRef = ref<HTMLElement | null>(null)

const BURST_COUNT = 12
const burstEls: HTMLElement[] = []
function setBurstRef(el: Element | ComponentPublicInstance | null, idx: number) {
  if (el instanceof HTMLElement) burstEls[idx] = el
}

const { playSfx, vibrate } = useSoundAndHaptics()
const reducedMotion = usePreferredReducedMotion()
const isReduced = () => reducedMotion.value === 'reduce'

const clampedDrawn = computed(() => Math.min(Math.max(props.drawnCount, 0), props.totalCards))
const cardsLeft = computed(() => Math.max(0, props.totalCards - clampedDrawn.value))
const stackLayers = computed(() => (props.totalCards > 0 ? getStackLayers(cardsLeft.value) : 2))
const deckPhase = computed(() => getDeckPhase(clampedDrawn.value, props.totalCards))
const PHASE_COLORS = { warmup: '#22d3ee', heat: '#f59e0b', peak: '#f43f5e' } as const
const phaseColor = computed(() =>
  props.showPhases ? PHASE_COLORS[deckPhase.value.key] : 'var(--theme-accent-primary)',
)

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

// Colour + chime pitch of the reveal burst per card type
const CARD_TYPE_FX: Record<CardType, { color: string; pitch: number }> = {
  truth: { color: '#22d3ee', pitch: 1 },
  dare: { color: '#ec4899', pitch: 1.12 },
  function: { color: '#fbbf24', pitch: 0.94 },
  global_rule: { color: '#a78bfa', pitch: 0.84 },
  group: { color: '#34d399', pitch: 1.26 },
  duel: { color: '#fb923c', pitch: 1.06 },
  time_bomb: { color: '#f43f5e', pitch: 0.75 },
}
const typeColor = computed(() => CARD_TYPE_FX[props.card.type].color)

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

let restoreTimer: ReturnType<typeof setTimeout> | null = null
let isFlying = false
let flipTl: gsap.core.Timeline | null = null

function killFlipTimeline() {
  flipTl?.kill()
  flipTl = null
}
let wasPastThreshold = false

function clearRestore() {
  if (restoreTimer) clearTimeout(restoreTimer)
  restoreTimer = null
}

function onRevealed() {
  playSfx('reveal', { pitch: CARD_TYPE_FX[props.card.type].pitch, intense: props.card.intensity === 3 })
  if (isReduced()) return

  if (glareRef.value) {
    gsap.fromTo(
      glareRef.value,
      { xPercent: -120, opacity: 1 },
      { xPercent: 260, opacity: 0.2, duration: 0.7, ease: 'power2.inOut' },
    )
  }

  const radius = (cardWrapperRef.value?.offsetWidth ?? 300) * 0.62
  burstEls.forEach((el, i) => {
    const angle = (i / BURST_COUNT) * Math.PI * 2
    const r = radius * (i % 2 ? 1 : 0.8)
    gsap.fromTo(
      el,
      { x: 0, y: 0, scale: 0.3, opacity: 1, rotation: (angle * 180) / Math.PI + 90 },
      { x: Math.cos(angle) * r, y: Math.sin(angle) * r, scale: 1, opacity: 0, duration: 0.65, ease: 'power3.out' },
    )
  })

  if (props.card.intensity === 3) {
    if (stingRef.value) {
      gsap.fromTo(stingRef.value, { opacity: 0 }, { opacity: 1, duration: 0.09, repeat: 3, yoyo: true, ease: 'none' })
    }
    if (gestureSurfaceRef.value) {
      gsap.fromTo(
        gestureSurfaceRef.value,
        { x: -7 },
        { x: 0, duration: 0.45, ease: 'elastic.out(1.2, 0.25)', clearProps: 'x' },
      )
    }
  }
}

function animateFlip(flipped: boolean, immediate = false) {
  const el = cardWrapperRef.value
  if (!el) return
  killFlipTimeline()
  // Every branch below brings the card back to opacity 1, so the fly-out lock can go
  clearRestore()
  isFlying = false
  el.style.willChange = ''
  gsap.killTweensOf(el)
  if (immediate) {
    gsap.set(el, { rotateY: flipped ? 180 : 0, x: 0, y: 0, rotateZ: 0, scale: 1, opacity: 1 })
    return
  }
  if (isReduced()) {
    gsap
      .timeline()
      .to(el, { opacity: 0, duration: 0.1 })
      .set(el, { rotateY: flipped ? 180 : 0, x: 0, y: 0, rotateZ: 0 })
      .to(el, { opacity: 1, duration: 0.14, onComplete: flipped ? onRevealed : undefined })
    return
  }
  if (!flipped) {
    gsap.to(el, { rotateY: 0, scale: 1, x: 0, y: 0, rotateZ: 0, opacity: 1, duration: 0.35, ease: 'power2.out' })
    return
  }

  // Anticipation -> 3D flip with lift -> settle bounce
  el.style.willChange = 'transform'
  const tl = gsap.timeline({
    onComplete: () => {
      el.style.willChange = ''
      flipTl = null
    },
  })
  flipTl = tl
  tl.to(el, { x: 0, y: 0, rotateZ: 0, opacity: 1, duration: 0.4, ease: 'power2.out' }, 0)
    .to(el, { scale: 0.96, duration: 0.08, ease: 'power1.out' }, 0)
    .to(el, { rotateY: 180, scale: 1.06, duration: 0.42, ease: 'power3.inOut' }, 0.08)
    .add(onRevealed, 0.44)
    .to(el, { scale: 1, duration: 0.34, ease: 'back.out(2.4)' }, 0.5)
  if (shadowRef.value) {
    tl.to(shadowRef.value, { scale: 1.25, y: 16, opacity: 0.35, duration: 0.42, ease: 'power2.out' }, 0.08).to(
      shadowRef.value,
      { scale: 1, y: 0, opacity: 1, duration: 0.34, ease: 'power2.out' },
      0.5,
    )
  }
}

function dealIn() {
  const el = cardWrapperRef.value
  if (!el) return
  clearRestore()
  isFlying = false
  killFlipTimeline()
  el.style.willChange = ''
  gsap.killTweensOf(el)
  setGlow(0, 0)
  gsap.set(el, { rotateY: props.isFlipped ? 180 : 0, x: 0, rotateZ: 0 })
  playSfx('deal')
  if (isReduced()) {
    gsap.fromTo(el, { opacity: 0, y: 0, scale: 1 }, { opacity: 1, duration: 0.2 })
    return
  }
  gsap.fromTo(
    el,
    { y: 48, rotateZ: -5, scale: 0.9, opacity: 0 },
    { y: 0, rotateZ: 0, scale: 1, opacity: 1, duration: 0.34, ease: 'back.out(1.7)' },
  )
}

onMounted(() => {
  animateFlip(props.isFlipped, true)
})

// A new card id means a deal (the turn change also resets isFlipped in the same tick)
watch(
  () => [props.card.id, props.isFlipped] as const,
  ([id, flipped], [prevId]) => {
    if (id !== prevId) dealIn()
    else animateFlip(flipped)
  },
)

onBeforeUnmount(() => {
  clearRestore()
  killFlipTimeline()
  gsap.killTweensOf([
    cardWrapperRef.value,
    shadowRef.value,
    glareRef.value,
    stingRef.value,
    gestureSurfaceRef.value,
    glowLeftRef.value,
    glowRightRef.value,
    ...burstEls,
  ].filter((el): el is HTMLElement => Boolean(el)))
})

function setGlow(right: number, left: number) {
  if (glowRightRef.value) gsap.set(glowRightRef.value, { opacity: right })
  if (glowLeftRef.value) gsap.set(glowLeftRef.value, { opacity: left })
}

function handleTap() {
  if (isFlying) return
  if (!props.canInteract) {
    // Locked (not your turn / processing): a small "nope" wobble instead of silence
    const el = cardWrapperRef.value
    if (el && !isReduced()) {
      gsap.fromTo(el, { x: -6 }, { x: 0, duration: 0.4, ease: 'elastic.out(1, 0.3)' })
    }
    vibrate(8)
    return
  }
  if (props.isFlipped) return
  emit('flip')
}

const SWIPE_THRESHOLD = 105
const FLIP_THRESHOLD = 65
// Elastic pull: follows the finger 1:1 at first, then stiffens
const rubber = (d: number, limit: number) => (d * limit) / (Math.abs(d) + limit)

function flyOut(dir: 1 | -1) {
  const el = cardWrapperRef.value
  if (!el) return
  const cardId = props.card.id
  isFlying = true
  playSfx('swipe')
  gsap.to(el, {
    x: dir * (window.innerWidth * 0.75 + 160),
    y: '+=36',
    rotateZ: dir * 26,
    opacity: 0,
    duration: isReduced() ? 0.15 : 0.28,
    ease: 'power2.in',
    onComplete: () => {
      setGlow(0, 0)
      // Stay locked (isFlying) while invisible: released by the restore tween or the next dealIn
      if (props.card.id !== cardId) return
      if (dir > 0) emit('swipeComplete')
      else emit('swipePenalty')
      // If the action was refused or opened a prompt, bring the card back
      clearRestore()
      restoreTimer = setTimeout(() => {
        if (props.card.id === cardId && cardWrapperRef.value) {
          gsap.to(cardWrapperRef.value, {
            x: 0,
            y: 0,
            rotateZ: 0,
            opacity: 1,
            duration: 0.42,
            ease: 'back.out(1.5)',
            onComplete: () => {
              isFlying = false
            },
          })
        } else {
          isFlying = false
        }
      }, 900)
    },
  })
}

useDrag(
  (state) => {
    const el = cardWrapperRef.value
    if (!el || isFlying || !props.canInteract) return

    const [mx, my] = state.movement
    const canRight = props.isFlipped && Boolean(props.swipeRightLabel)
    const canLeft = props.isFlipped && Boolean(props.swipeLeftLabel)

    if (state.dragging) {
      const allowed = mx >= 0 ? canRight || !props.isFlipped : canLeft || !props.isFlipped
      const x = rubber(mx, allowed ? 240 : 40)
      gsap.set(el, { x, y: rubber(my, 90), rotateZ: x * 0.08 })
      if (props.isFlipped) {
        const ratio = Math.max(-1, Math.min(1, mx / SWIPE_THRESHOLD))
        setGlow(canRight ? Math.max(0, ratio) : 0, canLeft ? Math.max(0, -ratio) : 0)
      }
      const past = props.isFlipped
        ? Math.abs(mx) > SWIPE_THRESHOLD && allowed
        : Math.abs(mx) > FLIP_THRESHOLD || my < -FLIP_THRESHOLD
      if (past && !wasPastThreshold) vibrate(12)
      wasPastThreshold = past
      return
    }

    // Released
    wasPastThreshold = false
    const flick = Math.abs(mx) > 40 && state.velocity > 0.8
    if (!props.isFlipped && (Math.abs(mx) > FLIP_THRESHOLD || my < -FLIP_THRESHOLD || state.velocity > 0.6)) {
      gsap.to(el, { x: 0, y: 0, rotateZ: 0, duration: 0.3, ease: 'back.out(1.6)' })
      emit('flip')
      return
    }
    if (canRight && mx > 0 && (mx > SWIPE_THRESHOLD || flick)) {
      flyOut(1)
      return
    }
    if (canLeft && mx < 0 && (mx < -SWIPE_THRESHOLD || flick)) {
      flyOut(-1)
      return
    }

    // Below threshold: spring back
    if (glowRightRef.value && glowLeftRef.value) {
      gsap.to([glowRightRef.value, glowLeftRef.value], { opacity: 0, duration: 0.18 })
    }
    gsap.to(el, { x: 0, y: 0, rotateZ: 0, duration: 0.5, ease: 'elastic.out(1, 0.5)' })
  },
  {
    domTarget: gestureSurfaceRef,
    filterTaps: true,
  },
)
</script>
