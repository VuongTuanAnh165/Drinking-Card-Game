import { AiGenerateInputSchema } from '#shared/schemas/gameSchemas'
import { AI_BUDGET_MS, AI_DIRECTOR_BUDGET_MS, buildProviderSteps, runAiCascade } from '../../utils/aiFallback'
import {
  AI_COOKIE_NAME,
  AI_DEVICE_DAILY_LIMIT,
  AI_IP_DAILY_LIMIT,
  clientIp,
  consumeDeviceQuota,
  consumeIpQuota,
  decodeDeviceCookie,
  encodeDeviceCookie,
  resolveHmacSecret,
} from '../../utils/rateLimit'
import { verifyTurnstile } from '../../utils/turnstile'

/**
 * Order: zod → Turnstile → signed device cookie (8/day, 60s hot_card cooldown) → Firestore IP quota (20/day) → 7-step AI.
 * Quota exhausted = 429, never a silent static deck: the client keeps playing its own offline static deck anyway.
 */
export default defineEventHandler(async (event) => {
  const parsed = AiGenerateInputSchema.safeParse(await readBody(event).catch(() => null))
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    throw createError({
      statusCode: 400,
      message: issue && issue.code !== 'invalid_type' ? issue.message : 'Yêu cầu tạo bài AI không hợp lệ.',
    })
  }
  const input = parsed.data
  const config = useRuntimeConfig(event)
  const now = Date.now()
  const secret = resolveHmacSecret(config.hmacSecretKey, import.meta.dev)
  const ip = clientIp(event)

  await verifyTurnstile(input.turnstileToken, ip, config.turnstileSecretKey)

  const device = consumeDeviceQuota(decodeDeviceCookie(getCookie(event, AI_COOKIE_NAME), secret, now), input.purpose, now)
  let ipLeft: number
  try {
    ipLeft = await consumeIpQuota(getAdminDb(), {
      ip,
      secret,
      limit: AI_IP_DAILY_LIMIT,
      now,
      limitMessage: `Mạng Wi-Fi/4G này đã dùng hết ${AI_IP_DAILY_LIMIT} lượt AI hôm nay. Chơi tiếp bằng kho bài có sẵn nhé!`,
    })
  } catch (error) {
    // 429 / 503 from our own checks pass through; raw Firestore/credential failures become a friendly 503
    if (isError(error)) throw error
    console.warn('[ai/generate-deck] firestore', error)
    throw createError({ statusCode: 503, message: 'Máy chủ AI đang bận kết nối, thử lại sau ít phút. Bạn vẫn chơi tiếp bằng kho bài có sẵn nhé!' })
  }
  // Signed only after the IP quota accepted the request, so a 429 there does not burn a device use
  setCookie(event, AI_COOKIE_NAME, encodeDeviceCookie(device, secret), {
    httpOnly: true,
    secure: !import.meta.dev,
    sameSite: 'lax',
    path: '/api/ai',
    maxAge: 2 * 24 * 3600,
  })

  const count =
    input.purpose === 'hot_card'
      ? 1
      : input.purpose === 'director'
        ? Math.min(24, Math.max(12, input.count))
        : input.purpose === 'opening'
          ? Math.min(12, Math.max(10, input.count))
          : input.count
  const isDirector = input.purpose === 'director'
  const maxBudget = isDirector ? AI_DIRECTOR_BUDGET_MS : AI_BUDGET_MS
  const serverCeiling = isDirector ? 15_500 : 7500
  const { cards, source } = await runAiCascade(
    {
      purpose: input.purpose,
      vibe: input.vibe,
      prompt: input.prompt,
      playerNames: input.playerNames,
      players: input.players,
      tableMode: input.tableMode,
      count,
    },
    buildProviderSteps(config, input.purpose),
    { budgetMs: Math.min(maxBudget, serverCeiling - (Date.now() - now)), log: (msg) => console.warn(msg) },
  )

  return { cards, source, remainingQuota: Math.min(AI_DEVICE_DAILY_LIMIT - device.count, ipLeft) }
})
