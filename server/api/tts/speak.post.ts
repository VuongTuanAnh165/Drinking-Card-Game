import { TtsSpeakInputSchema } from '#shared/schemas/gameSchemas'
import {
  TTS_COOKIE_NAME,
  TTS_IP_DAILY_LIMIT,
  clientIp,
  consumeIpQuota,
  consumeTtsDeviceQuota,
  decodeDeviceCookie,
  encodeDeviceCookie,
  resolveHmacSecret,
} from '../../utils/rateLimit'
import { TTS_BUDGET_MS, buildTtsProviderSteps, runTtsCascade } from '../../utils/ttsFallback'

export default defineEventHandler(async (event) => {
  const parsed = TtsSpeakInputSchema.safeParse(await readBody(event).catch(() => null))
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    throw createError({
      statusCode: 400,
      message: issue && issue.code !== 'invalid_type' ? issue.message : 'Nội dung cần đọc không hợp lệ.',
    })
  }

  const config = useRuntimeConfig(event)
  const steps = buildTtsProviderSteps({
    elevenlabsApiKey: config.elevenlabsApiKey,
    elevenlabsVoiceId: config.elevenlabsVoiceId,
    geminiApiKey: config.geminiApiKey,
    geminiTtsModel: config.geminiTtsModel,
  })
  if (steps.length === 0) {
    throw createError({
      statusCode: 503,
      message: 'Giọng MC AI đám mây chưa được cấu hình. Máy vẫn dùng được giọng đọc Tiếng Việt có sẵn nhé!',
    })
  }

  const now = Date.now()
  const secret = resolveHmacSecret(config.hmacSecretKey, import.meta.dev)
  const ip = clientIp(event)

  const device = consumeTtsDeviceQuota(decodeDeviceCookie(getCookie(event, TTS_COOKIE_NAME), secret, now))

  try {
    await consumeIpQuota(getAdminDb(), {
      ip,
      secret,
      limit: TTS_IP_DAILY_LIMIT,
      now,
      prefix: 'tts',
      limitMessage: `Mạng này đã dùng hết ${TTS_IP_DAILY_LIMIT} lượt MC AI hôm nay. Bạn vẫn dùng được giọng đọc Tiếng Việt trên máy nhé!`,
    })
  } catch (error) {
    if (isError(error)) throw error
    // Local dev without Firebase Admin still works cleanly using the signed cookie cap
    if (!import.meta.dev) {
      console.warn('[tts/speak] firestore', error)
      throw createError({
        statusCode: 503,
        message: 'Máy chủ MC AI đang bận, thử lại sau ít phút nhé!',
      })
    }
  }

  const result = await runTtsCascade(parsed.data.text, steps, {
    budgetMs: Math.min(TTS_BUDGET_MS, 7000 - (Date.now() - now)),
    log: (msg) => console.warn(msg),
  })

  if (!result) {
    throw createError({
      statusCode: 503,
      message: 'Giọng MC AI tạm thời bận hoặc hết hạn mức. Thử chuyển sang giọng Tiếng Việt của máy nhé!',
    })
  }

  // Only charge the device cookie once audio was actually generated
  setCookie(event, TTS_COOKIE_NAME, encodeDeviceCookie(device, secret), {
    httpOnly: true,
    secure: !import.meta.dev,
    sameSite: 'lax',
    path: '/api/tts',
    maxAge: 2 * 24 * 3600,
  })

  setResponseHeader(event, 'Content-Type', result.contentType)
  setResponseHeader(event, 'X-TTS-Provider', result.provider)
  setResponseHeader(event, 'Cache-Control', 'private, max-age=3600')
  return result.audio
})
