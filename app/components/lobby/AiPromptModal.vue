<template>
  <UModal
    :open="open"
    :title="isHot ? '⚡ AI Chế Kèo Nóng' : '✨ AI soạn nháp bộ bài'"
    :description="
      isHot
        ? 'Kể nhanh chuyện vừa xảy ra tại bàn, AI đẻ ngay 1 kèo troll cho lượt kế tiếp.'
        : 'Kể câu chuyện của nhóm, AI soạn nháp các lá bài để bạn sửa lại từng lá.'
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
              {{ isHot ? '⚡ Nhét vào lượt tới' : '✅ Đưa vào bộ bài' }}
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
              maxlength="400"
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
                v-for="n in [10, 15, 20]"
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
import { useIntervalFn, useNow } from '@vueuse/core'
import { computed, ref, watch } from 'vue'
import { type AiResult, type AiTableMode, useAiDeckRequest } from '~/composables/useAiDeckRequest'
import { toAiPlayers } from '~/utils/scenario'
import type { Card, Player, VibeLevel } from '~~/shared/types/game'

const props = defineProps<{
  open: boolean
  purpose: 'hot_card' | 'studio'
  vibe: VibeLevel
  players?: Player[]
  tableMode?: AiTableMode
}>()
const emit = defineEmits<{ 'update:open': [value: boolean]; accept: [cards: Card[]] }>()

const HOT_COOLDOWN_MS = 60_000

const now = useNow({ scheduler: (cb) => useIntervalFn(cb, 1000) })
// Shared so the table's ⚡ button shows the same countdown
const hotCooldownUntil = useState<number>('latkeo-ai-hot-cooldown', () => 0)

const isHot = computed(() => props.purpose === 'hot_card')
const prompt = ref('')
const count = ref(10)
const result = ref<AiResult | null>(null)
const turnstileEl = ref<HTMLElement | null>(null)
// The widget lives in the form view only (modal body mounts lazily, preview replaces the form)
const { online, isProcessing, errorMessage, loadingLine, isReady, request } = useAiDeckRequest(turnstileEl)

const chips = computed(() =>
  isHot.value
    ? ['Có người vừa trốn phạt', 'Ai đó vừa nghe điện thoại người yêu', 'Có người đi vệ sinh quá lâu', 'Vừa có ai làm đổ ly']
    : ['Họp lớp cấp 3', 'Team công ty đi team building', 'Hội bạn thân lâu ngày gặp lại', 'Tiệc sinh nhật bất ngờ'],
)
const cooldownLeft = computed(() =>
  isHot.value ? Math.max(0, Math.ceil((hotCooldownUntil.value - now.value.getTime()) / 1000)) : 0,
)
const canSubmit = computed(() => isReady.value && prompt.value.trim().length >= 2 && cooldownLeft.value === 0)
const sourceLabel = computed(() => ({ gemini: 'Gemini', groq: 'Groq', openrouter: 'OpenRouter', static: 'Kho tĩnh' })[result.value?.source ?? 'static'])

async function generate() {
  if (!canSubmit.value) return
  result.value = await request(
    {
      purpose: props.purpose,
      vibe: props.vibe,
      prompt: prompt.value.trim(),
      players: props.players ? toAiPlayers(props.players) : undefined,
      tableMode: props.tableMode,
      count: isHot.value ? 1 : count.value,
    },
    (seconds) => {
      hotCooldownUntil.value = Date.now() + seconds * 1000
    },
  )
  if (result.value && isHot.value) hotCooldownUntil.value = Date.now() + HOT_COOLDOWN_MS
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
    errorMessage.value = ''
  },
)
</script>
