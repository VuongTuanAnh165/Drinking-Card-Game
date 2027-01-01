import { useOnline } from '@vueuse/core'
import { computed, onBeforeUnmount, ref, type Ref } from 'vue'
import { useTurnstile } from '~/composables/useTurnstile'
import type { toAiPlayers } from '~/utils/scenario'
import type { Card, VibeLevel } from '~~/shared/types/game'

export type AiTableMode = 'local' | 'online_room' | 'online_video'

export interface AiResult {
  cards: Card[]
  source: 'gemini' | 'groq' | 'openrouter' | 'static'
  remainingQuota: number
}

interface AiRequestBody {
  purpose: 'director' | 'hot_card' | 'studio'
  vibe: VibeLevel
  prompt: string
  players?: ReturnType<typeof toAiPlayers>
  tableMode?: AiTableMode
  count: number
}

const LOADING_LINES = [
  '🍳 AI đang rang kèo cho nóng...',
  '🧠 Đang hóng drama của hội mình...',
  '🎲 Đang xào bài thêm chút muối...',
  '🍻 Chờ xíu, AI đang nhấp một ngụm lấy cảm hứng...',
]

function readError(err: unknown): { message?: string; retryAfter?: number } {
  if (typeof err !== 'object' || err === null || !('data' in err)) return {}
  const body = err.data
  if (typeof body !== 'object' || body === null) return {}
  const message = 'message' in body && typeof body.message === 'string' ? body.message : undefined
  const inner = 'data' in body && typeof body.data === 'object' && body.data !== null ? body.data : null
  const retryAfter = inner && 'retryAfterSeconds' in inner && typeof inner.retryAfterSeconds === 'number' ? inner.retryAfterSeconds : undefined
  return { message, retryAfter }
}

/** One AI deck call: Turnstile widget in `turnstileEl`, busy/error state and rotating loading lines. */
export function useAiDeckRequest(turnstileEl: Ref<HTMLElement | null>) {
  const online = useOnline()
  const isProcessing = ref(false)
  const errorMessage = ref('')
  const loadingLine = ref(LOADING_LINES[0])
  const { token, reset: resetTurnstile } = useTurnstile(turnstileEl, {
    missingKeyMessage: 'AI chưa được bật trên máy chủ này. Cứ chơi bằng kho bài có sẵn nhé!',
    onError: (message) => {
      errorMessage.value = message
    },
  })
  const isReady = computed(() => online.value && !isProcessing.value && Boolean(token.value))
  let loadingTimer: ReturnType<typeof setInterval> | undefined

  /** Returns null on failure, with `errorMessage` set; `onRetryAfter` gets the server's hot-card cooldown. */
  async function request(body: AiRequestBody, onRetryAfter?: (seconds: number) => void): Promise<AiResult | null> {
    if (!isReady.value) return null
    isProcessing.value = true
    errorMessage.value = ''
    let i = 0
    loadingTimer = setInterval(() => {
      i = (i + 1) % LOADING_LINES.length
      loadingLine.value = LOADING_LINES[i]
    }, 1500)
    try {
      const result = await $fetch<AiResult>('/api/ai/generate-deck', {
        method: 'POST',
        body: { ...body, turnstileToken: token.value },
      })
      useTrackEvent('ai_generate', { purpose: body.purpose, source: result.source })
      return result
    } catch (err) {
      const { message, retryAfter } = readError(err)
      if (retryAfter) onRetryAfter?.(retryAfter)
      errorMessage.value = message ?? 'Mạng chập chờn, AI chưa trả lời. Bấm thử lại hoặc chơi tiếp bằng kho bài có sẵn nhé!'
      return null
    } finally {
      clearInterval(loadingTimer)
      isProcessing.value = false
      resetTurnstile()
    }
  }

  onBeforeUnmount(() => clearInterval(loadingTimer))

  return { online, isProcessing, errorMessage, loadingLine, isReady, request }
}
