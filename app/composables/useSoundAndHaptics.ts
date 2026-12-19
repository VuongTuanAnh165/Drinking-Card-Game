import { Howler } from 'howler'
import { computed, onUnmounted, ref, watch } from 'vue'
import type { VibeLevel } from '~~/shared/types/game'
import { useUserLocalStore } from '~/stores/userLocalStore'

export type SfxName =
  | 'flip'
  | 'swipe'
  | 'shuffle'
  | 'tick'
  | 'heartbeat'
  | 'alarm-boom'
  | 'clink'
  | 'fanfare'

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
const isWakeLockActive = ref(false)

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  if (sharedAudioCtx) return sharedAudioCtx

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

function synthSfx(ctx: AudioContext, name: SfxName) {
  const now = ctx.currentTime

  if (name === 'flip' || name === 'swipe') {
    // Crisp filtered noise whoosh + soft snap
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(name === 'flip' ? 280 : 210, now)
    osc.frequency.exponentialRampToValueAtTime(name === 'flip' ? 680 : 420, now + 0.09)
    gain.gain.setValueAtTime(0.14, now)
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(now)
    osc.stop(now + 0.12)
    return
  }

  if (name === 'shuffle') {
    for (let i = 0; i < 4; i++) {
      const t = now + i * 0.045
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(220 + i * 55, t)
      osc.frequency.exponentialRampToValueAtTime(140, t + 0.035)
      gain.gain.setValueAtTime(0.09, t)
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.04)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(t)
      osc.stop(t + 0.045)
    }
    return
  }

  if (name === 'tick') {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'square'
    osc.frequency.setValueAtTime(980, now)
    osc.frequency.exponentialRampToValueAtTime(620, now + 0.035)
    gain.gain.setValueAtTime(0.07, now)
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(now)
    osc.stop(now + 0.045)
    return
  }

  if (name === 'heartbeat') {
    const beatOffsets = [0, 0.14]
    for (const offset of beatOffsets) {
      const t = now + offset
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(offset === 0 ? 78 : 66, t)
      osc.frequency.exponentialRampToValueAtTime(34, t + 0.11)
      gain.gain.setValueAtTime(0.24, t)
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.13)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(t)
      osc.stop(t + 0.14)
    }
    return
  }

  if (name === 'alarm-boom') {
    // Low boom + alert chime
    const bass = ctx.createOscillator()
    const bassGain = ctx.createGain()
    bass.type = 'sawtooth'
    bass.frequency.setValueAtTime(150, now)
    bass.frequency.exponentialRampToValueAtTime(40, now + 0.48)
    bassGain.gain.setValueAtTime(0.22, now)
    bassGain.gain.exponentialRampToValueAtTime(0.001, now + 0.5)
    bass.connect(bassGain)
    bassGain.connect(ctx.destination)
    bass.start(now)
    bass.stop(now + 0.52)

    const siren = ctx.createOscillator()
    const sirenGain = ctx.createGain()
    siren.type = 'triangle'
    siren.frequency.setValueAtTime(520, now)
    siren.frequency.setValueAtTime(660, now + 0.15)
    siren.frequency.setValueAtTime(440, now + 0.3)
    sirenGain.gain.setValueAtTime(0.14, now)
    sirenGain.gain.exponentialRampToValueAtTime(0.001, now + 0.46)
    siren.connect(sirenGain)
    sirenGain.connect(ctx.destination)
    siren.start(now)
    siren.stop(now + 0.48)
    return
  }

  if (name === 'clink') {
    // Glass clink chime
    const freqs = [1568, 2349]
    for (const freq of freqs) {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(freq, now)
      gain.gain.setValueAtTime(0.1, now)
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(now)
      osc.stop(now + 0.3)
    }
    return
  }

  if (name === 'fanfare') {
    const notes = [523.25, 659.25, 783.99, 1046.5]
    notes.forEach((freq, idx) => {
      const t = now + idx * 0.08
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(freq, t)
      gain.gain.setValueAtTime(0.12, t)
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.26)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(t)
      osc.stop(t + 0.28)
    })
  }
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

  function playSfx(name: SfxName) {
    if (name === 'flip') vibrate(18)
    else if (name === 'heartbeat') vibrate([24, 60, 24])
    else if (name === 'alarm-boom') vibrate([120, 60, 160])
    else if (name === 'clink') vibrate([20, 40, 20])
    else if (name === 'fanfare') vibrate([30, 50, 40])

    if (!userStore.audioPrefs.sfxEnabled || isEffectiveAudioMuted.value) return
    const ctx = getAudioContext()
    if (!ctx) return
    if (ctx.state === 'suspended') {
      void ctx.resume().then(() => {
        isAudioUnlocked.value = ctx.state === 'running'
        synthSfx(ctx, name)
      })
      return
    }
    synthSfx(ctx, name)
  }

  function setBgmTheme(theme: AudioTheme) {
    activeTheme.value = theme
    if (userStore.audioPrefs.bgmEnabled && !isEffectiveAudioMuted.value && isAudioUnlocked.value) {
      startProceduralBgm(theme)
    }
  }

  function syncBgmPlayback() {
    if (userStore.audioPrefs.bgmEnabled && !isEffectiveAudioMuted.value) {
      void unlockAudio().then((ok) => {
        if (ok) startProceduralBgm(activeTheme.value)
      })
    } else {
      stopProceduralBgm()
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
    smartAudioMutedByScreen,
    screenAudioOverride,
    isEffectiveAudioMuted,
    unlockAudio,
    playSfx,
    vibrate,
    setBgmTheme,
    syncBgmPlayback,
    setSmartMutedByScreen,
    setScreenAudioOverride,
    requestWakeLock,
    releaseWakeLock,
    stopBgm: stopProceduralBgm,
  }
}
