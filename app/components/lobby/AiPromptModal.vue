<template>
  <UModal
    :open="open"
    :title="isHot ? '⚡ AI Chế Kèo Nóng' : isStudio ? '✨ AI soạn nháp bộ bài' : '✨ AI chế bài theo hội mình'"
    :description="
      isHot
        ? 'Kể nhanh chuyện vừa xảy ra tại bàn, AI đẻ ngay 1 kèo troll cho lượt kế tiếp.'
        : isStudio
          ? 'Kể câu chuyện của nhóm, AI soạn nháp các lá bài để bạn sửa lại từng lá.'
          : 'Kể câu chuyện / chủ đề của nhóm, AI chế thêm bài riêng trộn vào ván.'
    "
    :dismissible="!isProcessing"
    @update:open="(val: boolean) => emit('update:open', val)"
  >
    <template #body>
      <div class="space-y-4">
        <!-- Xem trước -->
        <template v-if="result">
          <p class="text-xs font-bold text-zinc-300">
            {{ result.source === 'static' ? '📦 AI đang bận, bốc giúp từ kho bài có sẵn' : `🤖 AI (${sourceLabel}) vừa chế xong` }}
            · {{ result.cards.length }} lá · còn {{ result.remainingQuota }} lượt AI hôm nay
          </p>
          <ul class="max-h-72 space-y-2 overflow-y-auto pr-1">
            <li
              v-for="card in result.cards"
              :key="card.id"
              class="rounded-2xl border border-white/10 bg-zinc-900/80 p-3"
            >
              <p class="text-sm font-extrabold text-white">{{ card.title }}</p>
              <p class="mt-0.5 text-xs leading-relaxed text-zinc-300">{{ card.content }}</p>
            </li>
          </ul>
          <div class="grid grid-cols-2 gap-2">
            <button
              type="button"
              class="min-h-12 rounded-xl border border-white/15 bg-white/5 text-sm font-extrabold text-zinc-100 transition active:translate-y-0.5"
              @click="result = null"
            >
              ↺ Chế lại
            </button>
            <button
              type="button"
              class="min-h-12 rounded-xl bg-gradient-to-r from-cyan-400 to-pink-500 text-sm font-black text-zinc-950 transition active:translate-y-0.5"
              @click="accept"
            >
              {{ isHot ? '⚡ Nhét vào lượt tới' : isStudio ? '✅ Đưa vào bộ bài' : '✅ Nhận bộ bài này' }}
            </button>
          </div>
        </template>

        <template v-else>
          <div>
            <label for="ai-prompt" class="text-xs font-extrabold uppercase tracking-wider text-zinc-400">
              {{ isHot ? 'Chuyện gì vừa xảy ra?' : 'Câu chuyện / chủ đề nhóm' }}
            </label>
            <textarea
              id="ai-prompt"
              v-model="prompt"
              rows="3"
              maxlength="200"
              :disabled="isProcessing"
              class="mt-1.5 w-full rounded-2xl border border-white/15 bg-zinc-900/80 p-3 text-base text-white placeholder:text-zinc-500 focus:border-cyan-400 focus:outline-none"
              :placeholder="isHot ? 'VD: Tuấn vừa làm đổ ly bia lên áo Linh...' : 'VD: Hội bạn cấp 3 họp lớp, có 2 cặp mới cưới...'"
            />
            <div class="mt-1.5 flex flex-wrap gap-1.5">
              <button
                v-for="chip in chips"
                :key="chip"
                type="button"
                class="min-h-10 rounded-full border border-white/15 bg-white/5 px-3 text-xs font-bold text-zinc-200 transition active:translate-y-0.5"
                :disabled="isProcessing"
                @click="prompt = chip"
              >
                {{ chip }}
              </button>
            </div>
          </div>

          <div v-if="!isHot">
            <p class="text-xs font-extrabold uppercase tracking-wider text-zinc-400">Số lá</p>
            <div class="mt-1.5 grid grid-cols-3 gap-2">
              <button
                v-for="n in countOptions"
                :key="n"
                type="button"
                class="min-h-12 rounded-xl border text-sm font-extrabold transition active:translate-y-0.5"
                :class="count === n ? 'border-cyan-400 bg-cyan-500/20 text-cyan-100' : 'border-white/15 bg-white/5 text-zinc-300'"
                :aria-pressed="count === n"
                :disabled="isProcessing"
                @click="count = n"
              >
                {{ n }} lá
              </button>
            </div>
          </div>

          <div ref="turnstileEl" class="flex min-h-[65px] justify-center" />

          <p v-if="!online" class="text-center text-xs font-semibold text-amber-300" role="alert">
            📴 Đang mất mạng — AI tạm nghỉ, cứ chơi tiếp bằng kho bài có sẵn nhé!
          </p>
          <p v-else-if="errorMessage" class="text-center text-xs font-semibold text-amber-300" role="alert">
            {{ errorMessage }}
          </p>
          <p v-if="isProcessing" class="text-center text-xs font-semibold text-cyan-200" aria-live="polite">
            {{ loadingLine }}
          </p>

          <button
            type="button"
            class="min-h-14 w-full rounded-2xl bg-gradient-to-r from-cyan-400 to-pink-500 text-base font-black text-zinc-950 shadow-lg transition active:translate-y-0.5 disabled:opacity-40"
            :disabled="!canSubmit"
            @click="generate"
          >
            {{ isProcessing ? 'Đang chế kèo...' : cooldownLeft > 0 ? `⏳ Chờ ${cooldownLeft}s` : isHot ? '⚡ Chế kèo ngay' : '✨ Chế bài' }}
          </button>
        </template>
      </div>
    </template>
  </UModal>
</template>

<script setup lang="ts">
import { useIntervalFn, useNow, useOnline } from '@vueuse/core'
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useTurnstile } from '~/composables/useTurnstile'
import type { Card, VibeLevel } from '~~/shared/types/game'

interface AiResult {
  cards: Card[]
  source: 'gemini' | 'groq' | 'openrouter' | 'static'
  remainingQuota: number
}

const props = defineProps<{
  open: boolean
  purpose: 'opening' | 'hot_card' | 'studio'
  vibe: VibeLevel
  playerNames?: string[]
}>()
const emit = defineEmits<{ 'update:open': [value: boolean]; accept: [cards: Card[]] }>()

const HOT_COOLDOWN_MS = 60_000
const LOADING_LINES = [
  '🍳 AI đang rang kèo cho nóng...',
  '🧠 Đang hóng drama của hội mình...',
  '🎲 Đang xào bài thêm chút muối...',
  '🍻 Chờ xíu, AI đang nhấp một ngụm lấy cảm hứng...',
]

const online = useOnline()
const now = useNow({ scheduler: (cb) => useIntervalFn(cb, 1000) })
// Shared so the table's ⚡ button shows the same countdown
const hotCooldownUntil = useState<number>('latkeo-ai-hot-cooldown', () => 0)

const isHot = computed(() => props.purpose === 'hot_card')
const isStudio = computed(() => props.purpose === 'studio')
// Studio drafts can be bigger (server caps at 20); opening cards stay 10-12 so the table is not flooded
const countOptions = computed(() => (isStudio.value ? [10, 15, 20] : [10, 11, 12]))
const prompt = ref('')
const count = ref(12)
const isProcessing = ref(false)
const errorMessage = ref('')
const result = ref<AiResult | null>(null)
const loadingLine = ref(LOADING_LINES[0])
const turnstileEl = ref<HTMLElement | null>(null)
// The widget lives in the form view only (modal body mounts lazily, preview replaces the form)
const { token, reset: resetTurnstile } = useTurnstile(turnstileEl, {
  missingKeyMessage: 'AI chưa được bật trên máy chủ này. Cứ chơi bằng kho bài có sẵn nhé!',
  onError: (message) => {
    errorMessage.value = message
  },
})
let loadingTimer: ReturnType<typeof setInterval> | undefined

const chips = computed(() =>
  isHot.value
    ? ['Có người vừa trốn phạt', 'Ai đó vừa nghe điện thoại người yêu', 'Có người đi vệ sinh quá lâu', 'Vừa có ai làm đổ ly']
    : ['Họp lớp cấp 3', 'Team công ty đi team building', 'Hội bạn thân lâu ngày gặp lại', 'Tiệc sinh nhật bất ngờ'],
)
const cooldownLeft = computed(() =>
  isHot.value ? Math.max(0, Math.ceil((hotCooldownUntil.value - now.value.getTime()) / 1000)) : 0,
)
const canSubmit = computed(
  () => online.value && !isProcessing.value && prompt.value.trim().length >= 2 && Boolean(token.value) && cooldownLeft.value === 0,
)
const sourceLabel = computed(() => ({ gemini: 'Gemini', groq: 'Groq', openrouter: 'OpenRouter', static: 'Kho tĩnh' })[result.value?.source ?? 'static'])

function readError(err: unknown): { message?: string; retryAfter?: number } {
  if (typeof err !== 'object' || err === null || !('data' in err)) return {}
  const body = err.data
  if (typeof body !== 'object' || body === null) return {}
  const message = 'message' in body && typeof body.message === 'string' ? body.message : undefined
  const inner = 'data' in body && typeof body.data === 'object' && body.data !== null ? body.data : null
  const retryAfter = inner && 'retryAfterSeconds' in inner && typeof inner.retryAfterSeconds === 'number' ? inner.retryAfterSeconds : undefined
  return { message, retryAfter }
}

async function generate() {
  if (!canSubmit.value) return
  isProcessing.value = true
  errorMessage.value = ''
  let i = 0
  loadingTimer = setInterval(() => {
    i = (i + 1) % LOADING_LINES.length
    loadingLine.value = LOADING_LINES[i]
  }, 1500)
  try {
    result.value = await $fetch<AiResult>('/api/ai/generate-deck', {
      method: 'POST',
      body: {
        purpose: props.purpose,
        vibe: props.vibe,
        prompt: prompt.value.trim(),
        playerNames: props.playerNames?.slice(0, 16),
        count: isHot.value ? 1 : count.value,
        turnstileToken: token.value,
      },
    })
    if (isHot.value) hotCooldownUntil.value = Date.now() + HOT_COOLDOWN_MS
    useTrackEvent('ai_generate', { purpose: props.purpose, source: result.value.source })
  } catch (err) {
    const { message, retryAfter } = readError(err)
    if (retryAfter) hotCooldownUntil.value = Date.now() + retryAfter * 1000
    errorMessage.value = message ?? 'Mạng chập chờn, AI chưa trả lời. Bấm thử lại hoặc chơi tiếp bằng kho bài có sẵn nhé!'
  } finally {
    clearInterval(loadingTimer)
    isProcessing.value = false
    resetTurnstile()
  }
}

function accept() {
  if (!result.value || result.value.cards.length === 0) return
  emit('accept', result.value.cards)
  emit('update:open', false)
}

watch(
  () => props.open,
  (isOpen) => {
    if (!isOpen) return
    result.value = null
    if (!countOptions.value.includes(count.value)) count.value = countOptions.value[0]!
    errorMessage.value = ''
  },
)

onBeforeUnmount(() => {
  clearInterval(loadingTimer)
})
</script>
