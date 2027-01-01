import { describe, expect, it } from 'vitest'
import { formatCardForSpeech, normalizeTextForSpeech } from '~/utils/ttsFormatter'
import { pickBestVietnameseVoice } from '~/composables/useCardNarrator'
import { TtsSpeakInputSchema } from '~~/shared/schemas/gameSchemas'
import {
  TTS_DEVICE_DAILY_LIMIT,
  consumeTtsDeviceQuota,
  quotaDay,
} from '~~/server/utils/rateLimit'
import {
  type TtsProviderStep,
  pcm24kToWav,
  runTtsCascade,
} from '~~/server/utils/ttsFallback'

describe('ttsFormatter', () => {
  it('xóa sạch emoji và chuyển ký hiệu thời gian, phần trăm thành tiếng Việt tự nhiên', () => {
    const out = normalizeTextForSpeech('🔥 Nhìn mắt 15s không cười — thua uống 50% 🍻!')
    expect(out).not.toMatch(/🔥|🍻|—/)
    expect(out).toContain('15 giây')
    expect(out).toContain('nửa ly')
  })

  it('đọc chuẩn lá bài Tây King’s Cup và giữ độ dài <= 320 ký tự', () => {
    const kcSpeech = formatCardForSpeech({
      card: { type: 'dare', rank: 'K', suit: 'spades' },
      resolvedTitle: 'Cốc Vua 👑',
      resolvedContent: 'Minh rót đồ uống vào Cốc Vua giữa bàn!',
      penaltyText: 'Cạn ly 100%',
    })
    expect(kcSpeech).toContain('Lá Ca Bích: Cốc Vua.')
    expect(kcSpeech).toContain('Minh rót đồ uống vào Cốc Vua giữa bàn!')
    expect(kcSpeech.length).toBeLessThanOrEqual(320)

    const dareSpeech = formatCardForSpeech({
      card: { type: 'dare' },
      resolvedTitle: 'Hát chay 🎤',
      resolvedContent: 'Hát 1 câu trong 10s.',
      penaltyText: 'Uống 1 ngụm nước lọc 🥤',
    })
    expect(dareSpeech).toContain('Thẻ Thách: Hát chay.')
    expect(dareSpeech).toContain('10 giây')
    expect(dareSpeech).toContain('Nếu chịu phạt: Uống 1 ngụm nước lọc.')
    expect(TtsSpeakInputSchema.safeParse({ text: dareSpeech }).success).toBe(true)
  })
})

describe('pickBestVietnameseVoice', () => {
  it('ưu tiên giọng Natural/Online (HoaiMy) hơn Linh/Google và không bao giờ chọn giọng tiếng Anh', () => {
    const picked = pickBestVietnameseVoice([
      { name: 'Samantha', lang: 'en-US', localService: true },
      { name: 'Google Tiếng Việt', lang: 'vi-VN', localService: false },
      { name: 'Linh', lang: 'vi-VN', localService: true },
      { name: 'Microsoft HoaiMy Online (Natural) - Vietnamese', lang: 'vi-VN', localService: false },
    ])
    expect(picked?.name).toContain('HoaiMy')

    const onlyEnglish = pickBestVietnameseVoice([
      { name: 'Samantha', lang: 'en-US', localService: true },
      { name: 'Google US English', lang: 'en-US', localService: false },
    ])
    expect(onlyEnglish).toBeNull()
  })
})

describe('pcm24kToWav & runTtsCascade', () => {
  it('đóng gói chuẩn 44-byte RIFF/WAVE header cho PCM 24kHz 16-bit mono', () => {
    const pcm = Buffer.from([1, 2, 3, 4, 5, 6, 7, 8])
    const wav = pcm24kToWav(pcm, 24000, 1, 16)
    expect(wav.length).toBe(44 + pcm.length)
    expect(wav.toString('ascii', 0, 4)).toBe('RIFF')
    expect(wav.readUInt32LE(4)).toBe(36 + pcm.length)
    expect(wav.toString('ascii', 8, 12)).toBe('WAVE')
    expect(wav.toString('ascii', 12, 16)).toBe('fmt ')
    expect(wav.readUInt16LE(20)).toBe(1) // PCM
    expect(wav.readUInt16LE(22)).toBe(1) // Mono
    expect(wav.readUInt32LE(24)).toBe(24000)
    expect(wav.readUInt32LE(28)).toBe(48000)
    expect(wav.readUInt16LE(32)).toBe(2)
    expect(wav.readUInt16LE(34)).toBe(16)
    expect(wav.toString('ascii', 36, 40)).toBe('data')
    expect(wav.readUInt32LE(40)).toBe(pcm.length)
    expect(wav.subarray(44).equals(pcm)).toBe(true)
  })

  it('trượt mượt từ ElevenLabs (lỗi 429) xuống Gemini WAV 24kHz và trả null khi cả hai đều lỗi', async () => {
    const fakeWav = pcm24kToWav(Buffer.alloc(128))
    const steps: TtsProviderStep[] = [
      {
        name: 'elevenlabs',
        provider: 'elevenlabs',
        timeoutMs: 1000,
        call: async () => {
          throw new Error('HTTP 429')
        },
      },
      {
        name: 'gemini-lite',
        provider: 'gemini',
        timeoutMs: 1000,
        call: async () => ({ audio: fakeWav, contentType: 'audio/wav' }),
      },
    ]

    const res = await runTtsCascade('Thẻ Thách: Hát một câu vui nhé.', steps)
    expect(res?.provider).toBe('gemini')
    expect(res?.contentType).toBe('audio/wav')
    expect(res?.audio.equals(fakeWav)).toBe(true)

    const allFail = await runTtsCascade('Thử lỗi', [steps[0]!])
    expect(allFail).toBeNull()
  })

  it('giới hạn đúng 12 lượt Cloud TTS mỗi thiết bị mỗi ngày', () => {
    const day = quotaDay(Date.now())
    let state = { day, count: 0, lastHotAt: 0 }
    for (let i = 0; i < TTS_DEVICE_DAILY_LIMIT; i++) {
      state = consumeTtsDeviceQuota(state)
    }
    expect(state.count).toBe(TTS_DEVICE_DAILY_LIMIT)
    expect(() => consumeTtsDeviceQuota(state)).toThrow()
  })
})
