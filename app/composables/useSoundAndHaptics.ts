import { Howler } from 'howler'
import { computed, onUnmounted, ref, watch } from 'vue'
import type { VibeLevel } from '~~/shared/types/game'
import { useUserLocalStore } from '~/stores/userLocalStore'
import { vary } from '~/utils/deckPhase'

export type SfxName =
  | 'flip'
  | 'swipe'
  | 'shuffle'
  | 'tick'
  | 'heartbeat'
  | 'alarm-boom'
  | 'clink'
  | 'fanfare'
  | 'deal'
  | 'reveal'
  | 'stamp'

export type AudioTheme = VibeLevel | 'kings_cup'

interface BgmNodes {
  masterGain: GainNode
  oscA: OscillatorNode
  oscB: OscillatorNode
  lfo: OscillatorNode
  lfoGain: GainNode
  filter: BiquadFilterNode
}

// Singleton Web Audio state across components in the same browser session
let sharedAudioCtx: AudioContext | null = null
let activeBgmNodes: BgmNodes | null = null
let wakeLockSentinel: WakeLockSentinel | null = null
const isAudioUnlocked = ref(false)
const smartAudioMutedByScreen = ref(false)
const screenAudioOverride = ref(false)
const isCallAudioActive = ref(false)
const isWakeLockActive = ref(false)

// iOS 17+: 'ambient' mixes SFX over Spotify; 'play-and-record' is required while WebRTC mic is open
function setIosAudioSession(type: 'ambient' | 'play-and-record') {
  if (typeof navigator === 'undefined') return
  const nav = navigator as unknown as { audioSession?: { type: string } }
  if (nav.audioSession && nav.audioSession.type !== type) {
    try {
      nav.audioSession.type = type
    } catch {
      // Read-only on some engines
    }
  }
}

function preferAmbientAudioSession() {
  setIosAudioSession(isCallAudioActive.value ? 'play-and-record' : 'ambient')
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  if (sharedAudioCtx) return sharedAudioCtx
  preferAmbientAudioSession()

  const HowlerCtx = (Howler as unknown as { ctx?: AudioContext | null }).ctx
  if (HowlerCtx) {
    sharedAudioCtx = HowlerCtx
    return sharedAudioCtx
  }

  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctx) return null
  sharedAudioCtx = new Ctx()
  return sharedAudioCtx
}

const BGM_THEME_PARAMS: Record<AudioTheme, { baseHz: number; fifthHz: number; lfoHz: number }> = {
  chill: { baseHz: 110, fifthHz: 164.81, lfoHz: 0.35 },
  party: { baseHz: 130.81, fifthHz: 196.0, lfoHz: 0.85 },
  couple: { baseHz: 98.0, fifthHz: 146.83, lfoHz: 0.28 },
  spicy_18: { baseHz: 92.5, fifthHz: 138.59, lfoHz: 0.55 },
  kings_cup: { baseHz: 123.47, fifthHz: 185.0, lfoHz: 0.65 },
}

function stopProceduralBgm() {
  if (!activeBgmNodes) return
  try {
    activeBgmNodes.oscA.stop()
    activeBgmNodes.oscB.stop()
    activeBgmNodes.lfo.stop()
    activeBgmNodes.masterGain.disconnect()
  } catch {
    // AudioNode already stopped
  }
  activeBgmNodes = null
}

function startProceduralBgm(theme: AudioTheme) {
  const ctx = getAudioContext()
  if (!ctx || ctx.state !== 'running') return
  stopProceduralBgm()

  const params = BGM_THEME_PARAMS[theme]
  const now = ctx.currentTime

  const masterGain = ctx.createGain()
  masterGain.gain.setValueAtTime(0.0001, now)
  masterGain.gain.exponentialRampToValueAtTime(0.045, now + 0.8)

  const filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.setValueAtTime(360, now)
  filter.Q.setValueAtTime(1.5, now)

  const oscA = ctx.createOscillator()
  oscA.type = 'sine'
  oscA.frequency.setValueAtTime(params.baseHz, now)

  const oscB = ctx.createOscillator()
  oscB.type = 'triangle'
  oscB.frequency.setValueAtTime(params.fifthHz, now)

  const oscBGain = ctx.createGain()
  oscBGain.gain.setValueAtTime(0.35, now)

  const lfo = ctx.createOscillator()
  lfo.type = 'sine'
  lfo.frequency.setValueAtTime(params.lfoHz, now)

  const lfoGain = ctx.createGain()
  lfoGain.gain.setValueAtTime(140, now)

  lfo.connect(lfoGain)
  lfoGain.connect(filter.frequency)

  oscA.connect(filter)
  oscB.connect(oscBGain)
  oscBGain.connect(filter)
  filter.connect(masterGain)
  masterGain.connect(ctx.destination)

  oscA.start(now)
  oscB.start(now)
  lfo.start(now)

  activeBgmNodes = { masterGain, oscA, oscB, lfo, lfoGain, filter }
}

// Master SFX bus: every effect goes through a limiter so stacked sounds never clip
let sfxBus: GainNode | null = null
let noiseBuffer: AudioBuffer | null = null

function getSfxBus(ctx: AudioContext): GainNode {
  if (sfxBus && sfxBus.context === ctx) return sfxBus
  const limiter = ctx.createDynamicsCompressor()
  limiter.threshold.value = -12
  limiter.knee.value = 6
  limiter.ratio.value = 12
  limiter.attack.value = 0.003
  limiter.release.value = 0.18
  const gain = ctx.createGain()
  gain.gain.value = isCallAudioActive.value ? 0.35 : 0.85
  gain.connect(limiter)
  limiter.connect(ctx.destination)
  sfxBus = gain
  return gain
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (noiseBuffer && noiseBuffer.sampleRate === ctx.sampleRate) return noiseBuffer
  const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  noiseBuffer = buffer
  return buffer
}

interface ToneSpec {
  type: OscillatorType
  f0: number
  f1?: number
  at: number
  dur: number
  vol: number
  attack?: number
}

function tone(ctx: AudioContext, out: AudioNode, s: ToneSpec) {
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  const attack = s.attack ?? 0.004
  osc.type = s.type
  osc.frequency.setValueAtTime(s.f0, s.at)
  if (s.f1) osc.frequency.exponentialRampToValueAtTime(s.f1, s.at + s.dur)
  gain.gain.setValueAtTime(0.0001, s.at)
  gain.gain.exponentialRampToValueAtTime(s.vol, s.at + attack)
  gain.gain.exponentialRampToValueAtTime(0.0001, s.at + s.dur)
  osc.connect(gain)
  gain.connect(out)
  osc.start(s.at)
  osc.stop(s.at + s.dur + 0.02)
}

interface NoiseSpec {
  filter: BiquadFilterType
  f0: number
  f1?: number
  q?: number
  at: number
  dur: number
  vol: number
  attack?: number
}

function noise(ctx: AudioContext, out: AudioNode, s: NoiseSpec) {
  const src = ctx.createBufferSource()
  src.buffer = getNoiseBuffer(ctx)
  src.loop = true
  const filter = ctx.createBiquadFilter()
  filter.type = s.filter
  filter.frequency.setValueAtTime(s.f0, s.at)
  if (s.f1) filter.frequency.exponentialRampToValueAtTime(s.f1, s.at + s.dur)
  filter.Q.value = s.q ?? 1
  const gain = ctx.createGain()
  const attack = s.attack ?? 0.003
  gain.gain.setValueAtTime(0.0001, s.at)
  gain.gain.exponentialRampToValueAtTime(s.vol, s.at + attack)
  gain.gain.exponentialRampToValueAtTime(0.0001, s.at + s.dur)
  src.connect(filter)
  filter.connect(gain)
  gain.connect(out)
  src.start(s.at, Math.random() * 0.5)
  src.stop(s.at + s.dur + 0.02)
}

export interface SfxOptions {
  /** Pitch multiplier, e.g. per card type for the reveal chime */
  pitch?: number
  /** Darker, louder variant (intensity 3 reveal) */
  intense?: boolean
}

function synthSfx(ctx: AudioContext, name: SfxName, opts: SfxOptions = {}) {
  const out = getSfxBus(ctx)
  const now = ctx.currentTime + 0.005
  const p = vary(opts.pitch ?? 1, 0.04)
  const v = vary(1, 0.05)

  switch (name) {
    case 'flip':
      // Paper rush, then the snap of the card landing face up
      noise(ctx, out, { filter: 'bandpass', f0: 2600 * p, f1: 1100 * p, q: 0.9, at: now, dur: 0.1, vol: 0.32 * v, attack: 0.012 })
      tone(ctx, out, { type: 'sine', f0: 150 * p, f1: 70, at: now + 0.07, dur: 0.07, vol: 0.18 * v })
      tone(ctx, out, { type: 'square', f0: 1900 * p, f1: 900, at: now + 0.075, dur: 0.018, vol: 0.05 * v, attack: 0.001 })
      return
    case 'swipe':
      noise(ctx, out, { filter: 'bandpass', f0: 500 * p, f1: 3400 * p, q: 1.4, at: now, dur: 0.24, vol: 0.3 * v, attack: 0.07 })
      return
    case 'deal':
      noise(ctx, out, { filter: 'bandpass', f0: 1900 * p, f1: 1300 * p, q: 1.1, at: now, dur: 0.06, vol: 0.2 * v, attack: 0.008 })
      noise(ctx, out, { filter: 'highpass', f0: 3800 * p, at: now + 0.04, dur: 0.035, vol: 0.12 * v })
      return
    case 'shuffle':
      for (let i = 0; i < 6; i++) {
        const t = now + i * 0.042 + Math.random() * 0.012
        noise(ctx, out, { filter: 'bandpass', f0: vary(2100, 0.15), f1: 1200, q: 1, at: t, dur: 0.045, vol: 0.16 * v, attack: 0.005 })
      }
      return
    case 'tick':
      tone(ctx, out, { type: 'sine', f0: 2100 * p, f1: 1500 * p, at: now, dur: 0.035, vol: 0.12 * v, attack: 0.001 })
      noise(ctx, out, { filter: 'highpass', f0: 5000, at: now, dur: 0.012, vol: 0.08 * v })
      return
    case 'heartbeat':
      for (const [offset, f] of [[0, 64], [0.15, 54]] as const) {
        tone(ctx, out, { type: 'sine', f0: f * p, f1: 32, at: now + offset, dur: 0.16, vol: 0.55 * v, attack: 0.006 })
        noise(ctx, out, { filter: 'lowpass', f0: 240, at: now + offset, dur: 0.08, vol: 0.2 * v })
      }
      return
    case 'alarm-boom':
      // Bass drop + debris noise + short siren on top
      tone(ctx, out, { type: 'sine', f0: 130 * p, f1: 32, at: now, dur: 0.8, vol: 0.75 * v, attack: 0.006 })
      tone(ctx, out, { type: 'sawtooth', f0: 70 * p, f1: 30, at: now, dur: 0.5, vol: 0.16 * v })
      noise(ctx, out, { filter: 'lowpass', f0: 1400, f1: 110, at: now, dur: 0.7, vol: 0.5 * v, attack: 0.004 })
      tone(ctx, out, { type: 'triangle', f0: 880 * p, f1: 440 * p, at: now + 0.02, dur: 0.42, vol: 0.1 * v })
      return
    case 'clink':
      // Two glasses: inharmonic metal partials, the second slightly detuned and late
      for (const [offset, base] of [[0, 1760], [0.07, 1975]] as const) {
        const f = base * p
        tone(ctx, out, { type: 'sine', f0: f, at: now + offset, dur: 0.55, vol: 0.11 * v, attack: 0.002 })
        tone(ctx, out, { type: 'sine', f0: f * 2.76, at: now + offset, dur: 0.32, vol: 0.05 * v, attack: 0.002 })
        tone(ctx, out, { type: 'sine', f0: f * 5.4, at: now + offset, dur: 0.14, vol: 0.025 * v, attack: 0.001 })
      }
      return
    case 'fanfare': {
      const notes = [523.25, 659.25, 783.99, 1046.5]
      notes.forEach((f, i) => {
        const last = i === notes.length - 1
        const t = now + i * 0.075
        tone(ctx, out, { type: 'triangle', f0: f * p, at: t, dur: last ? 0.6 : 0.2, vol: 0.13 * v, attack: 0.006 })
        tone(ctx, out, { type: 'sine', f0: f * 2 * p, at: t, dur: last ? 0.45 : 0.14, vol: 0.04 * v })
      })
      // Closing chord shimmer
      tone(ctx, out, { type: 'sine', f0: 659.25 * p, at: now + 0.225, dur: 0.6, vol: 0.06 * v, attack: 0.02 })
      tone(ctx, out, { type: 'sine', f0: 783.99 * p, at: now + 0.225, dur: 0.6, vol: 0.05 * v, attack: 0.02 })
      return
    }
    case 'reveal': {
      const base = 880 * p
      if (opts.intense) {
        // Sting: low hit + tense minor second on top
        tone(ctx, out, { type: 'sine', f0: 110, f1: 55, at: now, dur: 0.35, vol: 0.45 * v })
        tone(ctx, out, { type: 'sawtooth', f0: base / 2, at: now, dur: 0.3, vol: 0.05 * v })
        tone(ctx, out, { type: 'sawtooth', f0: (base / 2) * 1.06, at: now, dur: 0.3, vol: 0.05 * v })
        noise(ctx, out, { filter: 'highpass', f0: 6000, at: now, dur: 0.25, vol: 0.06 * v, attack: 0.01 })
        return
      }
      tone(ctx, out, { type: 'sine', f0: base, at: now, dur: 0.32, vol: 0.08 * v, attack: 0.004 })
      tone(ctx, out, { type: 'triangle', f0: base * 1.5, at: now + 0.06, dur: 0.38, vol: 0.06 * v, attack: 0.004 })
      tone(ctx, out, { type: 'sine', f0: base * 3, at: now + 0.06, dur: 0.18, vol: 0.02 * v })
      return
    }
    case 'stamp':
      tone(ctx, out, { type: 'sine', f0: 190 * p, f1: 48, at: now, dur: 0.18, vol: 0.6 * v, attack: 0.002 })
      noise(ctx, out, { filter: 'lowpass', f0: 1600, f1: 300, at: now, dur: 0.1, vol: 0.4 * v, attack: 0.001 })
      noise(ctx, out, { filter: 'highpass', f0: 4200, at: now, dur: 0.02, vol: 0.1 * v })
  }
}

// One haptic signature per event; still fires in "Chỉ Rung" mode, skipped when rung is off
const SFX_HAPTICS: Partial<Record<SfxName, number | number[]>> = {
  flip: 15,
  heartbeat: [24, 60, 24],
  'alarm-boom': [120, 50, 160, 50, 240],
  clink: [20, 40, 20],
  fanfare: [30, 50, 40],
  stamp: [45, 35, 80],
}

export function useSoundAndHaptics(defaultTheme: AudioTheme = 'party') {
  const userStore = useUserLocalStore()
  const activeTheme = ref<AudioTheme>(defaultTheme)

  const isEffectiveAudioMuted = computed(
    () => smartAudioMutedByScreen.value && !screenAudioOverride.value,
  )

  async function unlockAudio(): Promise<boolean> {
    if (typeof window === 'undefined') return false
    const ctx = getAudioContext()
    if (!ctx) return false
    try {
      if (ctx.state === 'suspended') {
        await ctx.resume()
      }
      isAudioUnlocked.value = ctx.state === 'running'
      if (
        isAudioUnlocked.value &&
        userStore.audioPrefs.bgmEnabled &&
        !isEffectiveAudioMuted.value &&
        !isCallAudioActive.value &&
        !activeBgmNodes
      ) {
        startProceduralBgm(activeTheme.value)
      }
      return isAudioUnlocked.value
    } catch {
      return false
    }
  }

  function vibrate(pattern: number | number[]) {
    if (typeof navigator === 'undefined' || !userStore.audioPrefs.hapticsEnabled) return
    if (typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(pattern)
      } catch {
        // Ignore on unsupported mobile browsers
      }
    }
  }

  function playSfx(name: SfxName, opts: SfxOptions = {}) {
    const pattern = SFX_HAPTICS[name]
    if (pattern) vibrate(pattern)
    else if (name === 'reveal' && opts.intense) vibrate([30, 40, 30])

    if (!userStore.audioPrefs.sfxEnabled || isEffectiveAudioMuted.value) return
    const ctx = getAudioContext()
    if (!ctx) return
    if (ctx.state === 'suspended') {
      void ctx.resume().then(() => {
        isAudioUnlocked.value = ctx.state === 'running'
        synthSfx(ctx, name, opts)
      })
      return
    }
    synthSfx(ctx, name, opts)
  }

  function setBgmTheme(theme: AudioTheme) {
    activeTheme.value = theme
    if (
      userStore.audioPrefs.bgmEnabled &&
      !isEffectiveAudioMuted.value &&
      !isCallAudioActive.value &&
      isAudioUnlocked.value
    ) {
      startProceduralBgm(theme)
    }
  }

  function syncBgmPlayback() {
    if (userStore.audioPrefs.bgmEnabled && !isEffectiveAudioMuted.value && !isCallAudioActive.value) {
      void unlockAudio().then((ok) => {
        if (ok) startProceduralBgm(activeTheme.value)
      })
    } else {
      stopProceduralBgm()
    }
  }

  /** Switches iOS audio session & ducks SFX while WebRTC call is active so game audio never echoes into mic. */
  function setCallAudioActive(active: boolean) {
    isCallAudioActive.value = active
    setIosAudioSession(active ? 'play-and-record' : 'ambient')
    if (sfxBus) {
      sfxBus.gain.value = active ? 0.35 : 0.85
    }
    if (active) {
      stopProceduralBgm()
    } else {
      syncBgmPlayback()
    }
  }

  function setSmartMutedByScreen(hasScreenAudio: boolean) {
    smartAudioMutedByScreen.value = hasScreenAudio
    if (hasScreenAudio && !screenAudioOverride.value) {
      stopProceduralBgm()
    } else {
      syncBgmPlayback()
    }
  }

  function setScreenAudioOverride(enabled: boolean) {
    screenAudioOverride.value = enabled
    syncBgmPlayback()
  }

  async function requestWakeLock() {
    if (typeof navigator === 'undefined' || !('wakeLock' in navigator)) return
    try {
      wakeLockSentinel = await navigator.wakeLock.request('screen')
      isWakeLockActive.value = true
      wakeLockSentinel.addEventListener('release', () => {
        isWakeLockActive.value = false
      })
    } catch {
      isWakeLockActive.value = false
    }
  }

  async function releaseWakeLock() {
    if (!wakeLockSentinel) return
    try {
      await wakeLockSentinel.release()
    } catch {
      // Already released
    } finally {
      wakeLockSentinel = null
      isWakeLockActive.value = false
    }
  }

  const handleVisibility = () => {
    if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
      void requestWakeLock()
    }
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', handleVisibility)
  }

  watch(
    () => userStore.audioPrefs.bgmEnabled,
    () => {
      syncBgmPlayback()
    },
  )

  onUnmounted(() => {
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', handleVisibility)
    }
  })

  return {
    isAudioUnlocked,
    isWakeLockActive,
    isCallAudioActive,
    smartAudioMutedByScreen,
    screenAudioOverride,
    isEffectiveAudioMuted,
    unlockAudio,
    playSfx,
    vibrate,
    setBgmTheme,
    syncBgmPlayback,
    setCallAudioActive,
    setSmartMutedByScreen,
    setScreenAudioOverride,
    requestWakeLock,
    releaseWakeLock,
    stopBgm: stopProceduralBgm,
  }
}
