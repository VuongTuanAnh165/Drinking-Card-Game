import { createError } from 'h3'

const SITEVERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify'

/** Cloudflare Turnstile server check (works with the 1x0000...AA test keys locally). Throws 403/503 in Vietnamese. */
export async function verifyTurnstile(token: string, ip: string, secret: string): Promise<void> {
  if (!secret) {
    throw createError({ statusCode: 503, message: 'Máy chủ chưa cấu hình chống bot. Bạn vẫn chơi bằng kho bài có sẵn nhé!' })
  }
  if (!token) throw createError({ statusCode: 403, message: 'Thiếu xác thực chống bot, tick lại ô xác minh rồi thử nhé.' })

  let success = false
  try {
    const body = new URLSearchParams({ secret, response: token })
    if (ip !== 'unknown') body.set('remoteip', ip)
    const res = await fetch(SITEVERIFY_URL, { method: 'POST', body, signal: AbortSignal.timeout(2500) })
    const data: unknown = await res.json()
    success = typeof data === 'object' && data !== null && 'success' in data && data.success === true
  } catch {
    throw createError({ statusCode: 503, message: 'Không kết nối được máy xác minh chống bot, thử lại sau ít giây nhé.' })
  }
  if (!success) {
    throw createError({ statusCode: 403, message: 'Xác minh chống bot thất bại hoặc đã hết hạn. Tick lại ô xác minh rồi thử nhé.' })
  }
}
