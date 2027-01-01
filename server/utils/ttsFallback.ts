import { GoogleGenAI } from '@google/genai'

export type CloudTtsProvider = 'elevenlabs' | 'gemini'

export interface TtsAudioResult {
  audio: Buffer
  contentType: 'audio/mpeg' | 'audio/wav'
  provider: CloudTtsProvider
}

export interface TtsProviderStep {
  name: string
  provider: CloudTtsProvider
  timeoutMs: number
  call: (text: string, signal: AbortSignal) => Promise<{ audio: Buffer; contentType: 'audio/mpeg' | 'audio/wav' }>
}

export interface TtsKeys {
  elevenlabsApiKey: string
  elevenlabsVoiceId: string
  geminiApiKey: string
  geminiTtsModel: string
}

export const TTS_BUDGET_MS = 5500
const MIN_STEP_MS = 500
const DEFAULT_ELEVENLABS_VOICE_ID = '21m00Tcm4TlvDq8ikWAM'
const GEMINI_TTS_PRIMARY_DEFAULT = 'gemini-3.8-flash-lite-tts'
const GEMINI_TTS_SECONDARY = 'gemini-3.8-flash-tts'

/**
 * Wraps raw signed 16-bit little-endian PCM bytes (default 24kHz mono, Gemini TTS output)
 * in a standard 44-byte RIFF/WAVE header so iOS Safari and Chrome can play it natively.
 */
export function pcm24kToWav(
  pcm: Buffer,
  sampleRate = 24000,
  numChannels = 1,
  bitsPerSample = 16,
): Buffer {
  const byteRate = sampleRate * numChannels * (bitsPerSample / 8)
  const blockAlign = numChannels * (bitsPerSample / 8)
  const header = Buffer.alloc(44)

  header.write('RIFF', 0, 'ascii')
  header.writeUInt32LE(36 + pcm.length, 4)
  header.write('WAVE', 8, 'ascii')
  header.write('fmt ', 12, 'ascii')
  header.writeUInt32LE(16, 16) // PCM fmt chunk size
  header.writeUInt16LE(1, 20) // AudioFormat = 1 (PCM)
  header.writeUInt16LE(numChannels, 22)
  header.writeUInt32LE(sampleRate, 24)
  header.writeUInt32LE(byteRate, 28)
  header.writeUInt16LE(blockAlign, 32)
  header.writeUInt16LE(bitsPerSample, 34)
  header.write('data', 36, 'ascii')
  header.writeUInt32LE(pcm.length, 40)

  return Buffer.concat([header, pcm])
}

function elevenLabsStep(apiKey: string, voiceId: string): TtsProviderStep['call'] {
  const safeVoiceId = voiceId.trim() || DEFAULT_ELEVENLABS_VOICE_ID
  const url = `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(safeVoiceId)}?output_format=mp3_22050_32`
  return async (text, signal) => {
    const res = await fetch(url, {
      method: 'POST',
      signal,
      headers: {
        'xi-api-key': apiKey,
        'Content-Type': 'application/json',
        Accept: 'audio/mpeg',
      },
      body: JSON.stringify({
        text,
        model_id: 'eleven_flash_v2_5',
        language_code: 'vi',
        voice_settings: {
          stability: 0.45,
          similarity_boost: 0.75,
        },
      }),
    })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const audio = Buffer.from(await res.arrayBuffer())
    if (audio.length < 256) throw new Error('Empty audio buffer')
    return { audio, contentType: 'audio/mpeg' }
  }
}

function geminiTtsStep(apiKey: string, model: string): TtsProviderStep['call'] {
  return async (text, signal) => {
    const ai = new GoogleGenAI({ apiKey, httpOptions: { apiVersion: 'v1beta' } })
    const res = await ai.models.generateContent({
      model,
      contents: `Hãy đọc to tự nhiên, vui vẻ và rõ ràng bằng tiếng Việt như MC bàn tiệc: ${text}`,
      config: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          languageCode: 'vi-VN',
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: 'Kore' },
          },
        },
        abortSignal: signal,
      },
    })

    const parts = res.candidates?.[0]?.content?.parts ?? []
    const inline = parts.find((p) => p.inlineData?.data)?.inlineData
    if (!inline?.data) throw new Error('No audio inlineData returned')

    const rawBytes = Buffer.from(inline.data, 'base64')
    if (rawBytes.length < 64) throw new Error('Audio payload too small')

    const mime = (inline.mimeType ?? '').toLowerCase()
    if (mime.includes('wav')) {
      return { audio: rawBytes, contentType: 'audio/wav' }
    }
    if (mime.includes('mpeg') || mime.includes('mp3')) {
      return { audio: rawBytes, contentType: 'audio/mpeg' }
    }
    return { audio: pcm24kToWav(rawBytes, 24000, 1, 16), contentType: 'audio/wav' }
  }
}

export function buildTtsProviderSteps(keys: TtsKeys): TtsProviderStep[] {
  const steps: TtsProviderStep[] = []
  if (keys.elevenlabsApiKey) {
    steps.push({
      name: 'elevenlabs/flash_v2_5',
      provider: 'elevenlabs',
      timeoutMs: 3000,
      call: elevenLabsStep(keys.elevenlabsApiKey, keys.elevenlabsVoiceId),
    })
  }
  if (keys.geminiApiKey) {
    const primary = keys.geminiTtsModel || GEMINI_TTS_PRIMARY_DEFAULT
    steps.push({
      name: primary,
      provider: 'gemini',
      timeoutMs: 3800,
      call: geminiTtsStep(keys.geminiApiKey, primary),
    })
    if (primary !== GEMINI_TTS_SECONDARY) {
      steps.push({
        name: GEMINI_TTS_SECONDARY,
        provider: 'gemini',
        timeoutMs: 2200,
        call: geminiTtsStep(keys.geminiApiKey, GEMINI_TTS_SECONDARY),
      })
    }
  }
  return steps
}

export async function runTtsCascade(
  text: string,
  steps: readonly TtsProviderStep[],
  opts: { budgetMs?: number; now?: () => number; log?: (msg: string) => void } = {},
): Promise<TtsAudioResult | null> {
  const now = opts.now ?? Date.now
  const deadline = now() + (opts.budgetMs ?? TTS_BUDGET_MS)

  for (const step of steps) {
    const left = deadline - now()
    if (left < MIN_STEP_MS) break
    const timeout = Math.min(step.timeoutMs, left)
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), timeout)
    try {
      const timedOut = new Promise<never>((_, reject) => {
        controller.signal.addEventListener('abort', () => reject(new Error('timeout')))
      })
      const out = await Promise.race([timedOut, step.call(text, controller.signal)])
      return { ...out, provider: step.provider }
    } catch (err) {
      opts.log?.(`[tts] ${step.name}: ${err instanceof Error ? err.message : 'lỗi'}`)
    } finally {
      clearTimeout(timer)
    }
  }

  return null
}
