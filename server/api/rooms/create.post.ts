import { RoomCreateInputSchema } from '#shared/schemas/gameSchemas'
import { buildRoomDocument, generateRoomCode, randomDeckSeed } from '#shared/utils/room'

const FIRESTORE_ALREADY_EXISTS = 6
const MAX_CODE_ATTEMPTS = 3

function isAlreadyExists(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === FIRESTORE_ALREADY_EXISTS
}

export default defineEventHandler(async (event) => {
  const token = getHeader(event, 'authorization')?.match(/^Bearer\s+(\S+)$/)?.[1]
  if (!token) {
    throw createError({ statusCode: 401, message: 'Phiên chơi chưa sẵn sàng, tải lại trang rồi thử lại nhé.' })
  }

  const parsed = RoomCreateInputSchema.safeParse(await readBody(event))
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    // Missing/wrong-typed fields carry zod's English default; every other issue has a Vietnamese message
    throw createError({
      statusCode: 400,
      message: issue && issue.code !== 'invalid_type' ? issue.message : 'Thông tin tạo phòng không hợp lệ.',
    })
  }

  let uid: string
  try {
    uid = (await getAdminAuth().verifyIdToken(token)).uid
  } catch (error) {
    if (isError(error)) throw error
    throw createError({ statusCode: 401, message: 'Phiên chơi đã hết hạn, tải lại trang rồi thử lại nhé.' })
  }
  if (parsed.data.hostUid !== uid) {
    throw createError({ statusCode: 403, message: 'Không thể tạo phòng thay cho người khác.' })
  }

  const rooms = getAdminDb().collection('rooms')
  for (let attempt = 0; attempt < MAX_CODE_ATTEMPTS; attempt++) {
    const code = generateRoomCode()
    const room = buildRoomDocument({ code, hostUid: uid, input: parsed.data, now: Date.now(), deckSeed: randomDeckSeed() })
    try {
      // create() fails on an existing doc, so a code collision never overwrites a live room
      await rooms.doc(code).create(room)
      return { roomCode: code }
    } catch (error) {
      if (!isAlreadyExists(error)) throw error
    }
  }

  throw createError({ statusCode: 503, message: 'Bàn đang đông quá, bấm tạo phòng lại giúp mình nhé.' })
})
