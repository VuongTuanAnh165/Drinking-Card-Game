import { CallTokenInputSchema } from '#shared/schemas/gameSchemas'
import type { CallProvider } from '#shared/types/call'
import { resolveCallSession } from '../../utils/callProvider'

function readExpiresMs(raw: unknown): number {
  if (raw instanceof Date) return raw.getTime()
  if (typeof raw === 'object' && raw !== null && 'toMillis' in raw && typeof raw.toMillis === 'function') {
    return Number((raw as { toMillis: () => number }).toMillis())
  }
  if (typeof raw === 'object' && raw !== null && 'seconds' in raw && typeof (raw as { seconds: unknown }).seconds === 'number') {
    return (raw as { seconds: number }).seconds * 1000
  }
  return 0
}

export default defineEventHandler(async (event) => {
  const token = getHeader(event, 'authorization')?.match(/^Bearer\s+(\S+)$/)?.[1]
  if (!token) {
    throw createError({ statusCode: 401, message: 'Phiên chơi chưa sẵn sàng, tải lại trang rồi thử lại nhé.' })
  }

  const parsed = CallTokenInputSchema.safeParse(await readBody(event).catch(() => null))
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    throw createError({
      statusCode: 400,
      message: issue && issue.code !== 'invalid_type' ? issue.message : 'Yêu cầu kết nối cuộc gọi không hợp lệ.',
    })
  }

  let uid: string
  try {
    uid = (await getAdminAuth().verifyIdToken(token)).uid
  } catch (error) {
    if (isError(error)) throw error
    throw createError({ statusCode: 401, message: 'Phiên chơi đã hết hạn, tải lại trang rồi thử lại nhé.' })
  }

  const { roomCode, role, preferFallback } = parsed.data
  const db = getAdminDb()
  const roomRef = db.collection('rooms').doc(roomCode)
  const snap = await roomRef.get()
  if (!snap.exists) {
    throw createError({ statusCode: 404, message: 'Không tìm thấy phòng này.' })
  }

  const data = snap.data() as Record<string, unknown>
  const now = Date.now()
  if (readExpiresMs(data.expiresAt) <= now) {
    throw createError({ statusCode: 410, message: 'Phòng đã hết hạn.' })
  }

  const roomConfig = (data.config ?? {}) as Record<string, unknown>
  if (roomConfig.enableVideoCall !== true) {
    throw createError({ statusCode: 403, message: 'Phòng này không bật chế độ Video Call Online.' })
  }

  const playersMap = (data.playersMap ?? {}) as Record<string, { name?: string; status?: string } | undefined>
  let participantName = 'Màn hình TV'
  if (role === 'player') {
    const seat = playersMap[uid]
    if (!seat || seat.status === 'quit') {
      throw createError({ statusCode: 403, message: 'Bạn chưa có ghế trong phòng này nên không thể vào cuộc gọi.' })
    }
    participantName = seat.name?.trim() || 'Người chơi'
  }

  const currentProvider: CallProvider | undefined =
    data.callProvider === 'livekit' || data.callProvider === 'p2p' ? data.callProvider : undefined
  const currentFallbackReason = typeof data.callFallbackReason === 'string' ? data.callFallbackReason : null

  const runtime = useRuntimeConfig(event)
  return resolveCallSession(
    {
      room: {
        roomCode,
        callProvider: currentProvider,
        callFallbackReason: currentFallbackReason,
      },
      uid,
      participantName,
      role,
      preferFallback,
      config: {
        livekitUrl: runtime.public.livekitUrl,
        livekitApiKey: runtime.livekitApiKey,
        livekitApiSecret: runtime.livekitApiSecret,
        meteredAppName: runtime.meteredAppName,
        meteredApiKey: runtime.meteredApiKey,
      },
    },
    {
      persistRoomProvider: async (provider, fallbackReason) => {
        await roomRef.update({
          callProvider: provider,
          callFallbackReason: fallbackReason,
          updatedAt: Date.now(),
        })
      },
    },
  )
})
