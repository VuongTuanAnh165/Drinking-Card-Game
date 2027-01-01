import { computed, onScopeDispose, ref } from 'vue'
import { useSoundAndHaptics } from '~/composables/useSoundAndHaptics'
import { useUserLocalStore } from '~/stores/userLocalStore'
import { type FormatCardSpeechParams, formatCardForSpeech } from '~/utils/ttsFormatter'

export type NarratorProvider = 'native' | 'elevenlabs' | 'gemini' | null

export interface VoiceCandidate {
  name: string
  lang: string
  localService?: boolean
}

const MAX_CACHE_ENTRIES = 30
const audioCache = new Map<string, { url: string; provider: 'elevenlabs' | 'gemini' }>()

const isSpeaking = ref(false)
const isLoadingCloud = ref(false)
const activeProvider = ref<NarratorProvider>(null)
const lastError = ref<string | null>(null)
const nativeVoices = ref<SpeechSynthesisVoice[]>([])

type MicDuckListener = (speaking: boolean) => void
const micDuckListeners = new Set<MicDuckListener>()

let activeAudioEl: HTMLAudioElement | null = null
let activeAbort: AbortController | null = null
let speakEpoch = 0
let voicesHooked = false

/**
 * Picks the highest-quality Vietnamese voice available on the device.
 * Strictly returns null when no `vi` voice exists so an English voice never mangles Vietnamese diacritics.
 */
export function pickBestVietnameseVoice<T extends VoiceCandidate>(voices: readonly T[]): T | null {
  const viVoices = voices.filter((v) => /^vi([-_]|$)/i.test(v.lang.trim()))
  if (viVoices.length === 0) return null

  const score = (v: T): number => {
    let s = 0
    if (/natural|online|hoaimy|namminh/i.test(v.name)) s += 100
    if (/enhanced|premium|linh|google/i.test(v.name)) s += 60
    if (v.localService) s += 20
    if (/^vi[-_]vn$/i.test(v.lang.trim())) s += 10
    return s
  }

  return [...viVoices].sort((a, b) => score(b) - score(a))[0] ?? null
}

function notifyMicDuck(speaking: boolean) {
  for (const listener of micDuckListeners) {
    try {
      listener(speaking)
    } catch {
      // Never let a listener break narrator cleanup
    }
  }
}

function setCacheEntry(text: string, url: string, provider: 'elevenlabs' | 'gemini') {
  if (audioCache.has(text)) {
    audioCache.delete(text)
  } else if (audioCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = audioCache.keys().next().value
    if (oldestKey !== undefined) {
      const oldest = audioCache.get(oldestKey)
      if (oldest) URL.revokeObjectURL(oldest.url)
      audioCache.delete(oldestKey)
    }
  }
  audioCache.set(text, { url, provider })
}

function refreshNativeVoices() {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return
  try {
    nativeVoices.value = window.speechSynthesis.getVoices()
  } catch {
    nativeVoices.value = []
  }
}

function ensureVoicesHooked() {
  if (voicesHooked || typeof window === 'undefined' || !('speechSynthesis' in window)) return
  voicesHooked = true
  refreshNativeVoices()
  window.speechSynthesis.addEventListener?.('voiceschanged', refreshNativeVoices)
}

/** Registers a listener (used by useVideoCall) to soft-mute outgoing mic while MC narrator speaks. */
export function registerNarratorMicDuck(listener: MicDuckListener): () => void {
  micDuckListeners.add(listener)
  return () => {
    micDuckListeners.delete(listener)
  }
}

function stopAllPlayback() {
  speakEpoch++
  activeAbort?.abort()
  activeAbort = null
  isLoadingCloud.value = false

  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel()
    } catch {
      // Ignore on restricted WebViews
    }
  }

  if (activeAudioEl) {
    try {
      activeAudioEl.pause()
      activeAudioEl.currentTime = 0
    } catch {
      // Ignore
    }
    activeAudioEl = null
  }

  if (isSpeaking.value) {
    isSpeaking.value = false
    notifyMicDuck(false)
  }
}

function playNativeVoice(text: string, voice: SpeechSynthesisVoice, epoch: number): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      resolve(false)
      return
    }
    try {
      const utter = new SpeechSynthesisUtterance(text)
      utter.voice = voice
      utter.lang = voice.lang || 'vi-VN'
      utter.rate = 1.03
      utter.pitch = 1.0
      utter.volume = 0.95

      let settled = false
      const finish = (ok: boolean) => {
        if (settled) return
        settled = true
        if (epoch === speakEpoch) {
          isSpeaking.value = false
          notifyMicDuck(false)
        }
        resolve(ok)
      }

      utter.onstart = () => {
        if (epoch !== speakEpoch) return
        activeProvider.value = 'native'
        isSpeaking.value = true
        notifyMicDuck(true)
      }
      utter.onend = () => finish(true)
      utter.onerror = () => finish(false)

      window.speechSynthesis.cancel()
      window.speechSynthesis.speak(utter)
      // Some iOS Safari builds do not fire onstart synchronously; mark speaking immediately
      if (epoch === speakEpoch) {
        activeProvider.value = 'native'
        isSpeaking.value = true
        notifyMicDuck(true)
      }
    } catch {
      resolve(false)
    }
  })
}

async function playBlobUrl(url: string, provider: 'elevenlabs' | 'gemini', epoch: number): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof Audio === 'undefined') {
      resolve(false)
      return
    }
    const audio = new Audio(url)
    audio.volume = 0.95
    activeAudioEl = audio

    let settled = false
    const finish = (ok: boolean) => {
      if (settled) return
      settled = true
      if (activeAudioEl === audio) activeAudioEl = null
      if (epoch === speakEpoch) {
        isSpeaking.value = false
        notifyMicDuck(false)
      }
      resolve(ok)
    }

    audio.onended = () => finish(true)
    audio.onerror = () => finish(false)

    if (epoch !== speakEpoch) {
      finish(false)
      return
    }
    activeProvider.value = provider
    isSpeaking.value = true
    notifyMicDuck(true)

    audio.play().catch(() => finish(false))
  })
}

export function useCardNarrator() {
  ensureVoicesHooked()
  const userStore = useUserLocalStore()
  const { isEffectiveAudioMuted } = useSoundAndHaptics()

  const bestNativeVoice = computed(() => pickBestVietnameseVoice(nativeVoices.value))
  const hasNativeVietnameseVoice = computed(() => Boolean(bestNativeVoice.value))

  async function tryCloudTts(text: string, epoch: number): Promise<boolean> {
    const cached = audioCache.get(text)
    if (cached) {
      setCacheEntry(text, cached.url, cached.provider)
      return playBlobUrl(cached.url, cached.provider, epoch)
    }

    const controller = new AbortController()
    activeAbort = controller
    isLoadingCloud.value = true
    try {
      const res = await fetch('/api/tts/speak', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
        signal: controller.signal,
      })
      if (epoch !== speakEpoch) return false
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { message?: string } | null
        lastError.value = body?.message ?? 'Giọng MC AI tạm thời bận hoặc đã hết lượt hôm nay.'
        return false
      }
      const headerProv = res.headers.get('x-tts-provider')
      const provider: 'elevenlabs' | 'gemini' = headerProv === 'elevenlabs' ? 'elevenlabs' : 'gemini'
      const blob = await res.blob()
      if (epoch !== speakEpoch) return false
      const url = URL.createObjectURL(blob)
      setCacheEntry(text, url, provider)
      return await playBlobUrl(url, provider, epoch)
    } catch {
      return false
    } finally {
      if (activeAbort === controller) activeAbort = null
      isLoadingCloud.value = false
    }
  }

  async function speakText(
    text: string,
    opts: { manual?: boolean; forcePreferCloud?: boolean } = {},
  ): Promise<boolean> {
    const clean = text.trim()
    if (!clean) return false

    // Auto-read respects Smart TV Audio Routing; manual tap on speaker icon always plays on this device
    if (!opts.manual && isEffectiveAudioMuted.value) return false

    stopAllPlayback()
    lastError.value = null
    const epoch = speakEpoch
    refreshNativeVoices()

    const preferCloud = opts.forcePreferCloud ?? Boolean(userStore.audioPrefs.ttsPreferCloud)
    const nativeVoice = bestNativeVoice.value

    if (preferCloud) {
      const cloudOk = await tryCloudTts(clean, epoch)
      if (cloudOk || epoch !== speakEpoch) return cloudOk
      if (nativeVoice) {
        lastError.value = null
        return playNativeVoice(clean, nativeVoice, epoch)
      }
    } else {
      if (nativeVoice) {
        const nativeOk = await playNativeVoice(clean, nativeVoice, epoch)
        if (nativeOk || epoch !== speakEpoch) return nativeOk
      }
      const cloudOk = await tryCloudTts(clean, epoch)
      if (cloudOk || epoch !== speakEpoch) return cloudOk
    }

    if (epoch === speakEpoch && !lastError.value) {
      lastError.value = '🔇 Thiết bị chưa cài gói giọng Tiếng Việt hoặc đã hết lượt MC AI hôm nay.'
    }
    return false
  }

  function speakCard(
    params: FormatCardSpeechParams,
    opts: { manual?: boolean; forcePreferCloud?: boolean } = {},
  ): Promise<boolean> {
    return speakText(formatCardForSpeech(params), opts)
  }

  function toggleCardSpeech(params: FormatCardSpeechParams) {
    if (isSpeaking.value || isLoadingCloud.value) {
      stopAllPlayback()
      return
    }
    void speakCard(params, { manual: true })
  }

  onScopeDispose(() => {
    stopAllPlayback()
  })

  return {
    isSpeaking,
    isLoadingCloud,
    activeProvider,
    lastError,
    hasNativeVietnameseVoice,
    speakText,
    speakCard,
    toggleCardSpeech,
    stopSpeaking: stopAllPlayback,
  }
}
