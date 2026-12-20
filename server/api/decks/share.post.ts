import { DeckShareInputSchema } from '#shared/schemas/gameSchemas'
import { generateRoomCode } from '#shared/utils/room'
import { MAX_SHARE_BYTES, SHARE_IP_DAILY_LIMIT, buildSharedDeckDoc, firstIssueMessage, jsonByteSize } from '#shared/utils/deckShare'
import { clientIp, consumeIpQuota, resolveHmacSecret } from '../../utils/rateLimit'
import { verifyTurnstile } from '../../utils/turnstile'

const FIRESTORE_ALREADY_EXISTS = 6
const MAX_CODE_ATTEMPTS = 3
const FIREBASE_DOWN = 'Máy chủ chia sẻ đang bận, thử lại sau ít phút hoặc gửi file .json cho bạn bè nhé.'

function isAlreadyExists(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === FIRESTORE_ALREADY_EXISTS
}

/**
 * Order: zod (sanitizes every card, drops unknown fields) → size < 20KB → Turnstile → IP quota 5 codes/day
 * → `.create()` with up to 3 fresh codes. Size is checked before the quota so an oversized deck never burns a use.
 */
export default defineEventHandler(async (event) => {
  const parsed = DeckShareInputSchema.safeParse(await readBody(event).catch(() => null))
  if (!parsed.success) {
    throw createError({ statusCode: 400, message: firstIssueMessage(parsed.error, 'Thông tin bộ bài chia sẻ không hợp lệ.') })
  }
  const input = parsed.data
  const now = Date.now()
  // Probe size with a placeholder code: the real code has the same length
  if (jsonByteSize(buildSharedDeckDoc({ code: 'AAAAAA', input, now })) >= MAX_SHARE_BYTES) {
    throw createError({ statusCode: 413, message: 'Bộ bài quá dài để chia sẻ (tối đa 20KB). Rút gọn nội dung vài lá hoặc gửi file .json nhé.' })
  }

  const config = useRuntimeConfig(event)
  const ip = clientIp(event)
  await verifyTurnstile(input.turnstileToken, ip, config.turnstileSecretKey)

  try {
    const db = getAdminDb()
    await consumeIpQuota(db, {
      ip,
      secret: resolveHmacSecret(config.hmacSecretKey, import.meta.dev),
      limit: SHARE_IP_DAILY_LIMIT,
      now,
      prefix: 'share',
      limitMessage: `Mạng này đã tạo đủ ${SHARE_IP_DAILY_LIMIT} mã chia sẻ hôm nay. Mai tạo tiếp, hoặc gửi file .json cho bạn bè nhé!`,
    })

    const decks = db.collection('shared_decks')
    for (let attempt = 0; attempt < MAX_CODE_ATTEMPTS; attempt++) {
      const code = generateRoomCode()
      try {
        // create() never overwrites a friend's live shared deck on a code collision
        await decks.doc(code).create(buildSharedDeckDoc({ code, input, now }))
        const siteUrl = config.public.siteUrl.replace(/\/+$/, '')
        return { shareCode: code, shareUrl: `${siteUrl}/studio?import=${code}` }
      } catch (error) {
        if (!isAlreadyExists(error)) throw error
      }
    }
  } catch (error) {
    if (isError(error)) throw error
    console.warn('[decks/share] firestore', error)
    throw createError({ statusCode: 503, message: FIREBASE_DOWN })
  }

  throw createError({ statusCode: 503, message: FIREBASE_DOWN })
})
