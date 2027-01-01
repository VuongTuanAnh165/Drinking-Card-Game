import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import type { Firestore } from 'firebase-admin/firestore'
import { createError, getHeader, getRequestIP, type H3Event } from 'h3'

export const AI_DEVICE_DAILY_LIMIT = 8
export const AI_IP_DAILY_LIMIT = 20
export const HOT_CARD_COOLDOWN_MS = 60_000
export const AI_COOKIE_NAME = 'latkeo_ai'
export const TTS_DEVICE_DAILY_LIMIT = 12
export const TTS_IP_DAILY_LIMIT = 25
export const TTS_COOKIE_NAME = 'latkeo_tts'
const QUOTA_TTL_MS = 48 * 3600_000
const VN_OFFSET_MS = 7 * 3600_000

/** Quota days roll over at midnight Vietnam time (UTC+7), not UTC. */
export function quotaDay(now: number): string {
  return new Date(now + VN_OFFSET_MS).toISOString().slice(0, 10)
}

// Dev only: a random per-process secret, so no hardcoded fallback can ever ship
const devSecret = randomBytes(32).toString('hex')

export function resolveHmacSecret(configured: string, isDev: boolean): string {
  if (configured) return configured
  if (isDev) return devSecret
  throw createError({ statusCode: 503, message: 'Máy chủ AI chưa được cấu hình bảo mật. Bạn vẫn chơi bằng kho bài có sẵn nhé!' })
}

function sign(payload: string, secret: string): string {
  return createHmac('sha256', secret).update(payload).digest('base64url')
}

export interface DeviceQuotaState {
  day: string
  count: number
  lastHotAt: number
}

export function encodeDeviceCookie(state: DeviceQuotaState, secret: string): string {
  const payload = Buffer.from(JSON.stringify(state)).toString('base64url')
  return `${payload}.${sign(payload, secret)}`
}

/**
 * Verifies the signed cookie. A missing, forged or stale (yesterday) cookie reads as a fresh device:
 * that only equals clearing cookies, and the server-side IP quota still caps it.
 */
export function decodeDeviceCookie(raw: string | undefined, secret: string, now: number): DeviceQuotaState {
  const fresh: DeviceQuotaState = { day: quotaDay(now), count: 0, lastHotAt: 0 }
  if (!raw) return fresh
  const [payload, mac] = raw.split('.')
  if (!payload || !mac) return fresh
  const expected = Buffer.from(sign(payload, secret))
  const given = Buffer.from(mac)
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return fresh
  try {
    const parsed: unknown = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'))
    if (typeof parsed !== 'object' || parsed === null) return fresh
    const { day, count, lastHotAt } = parsed as Record<string, unknown>
    if (typeof count !== 'number' || typeof lastHotAt !== 'number') return fresh
    // A new day resets the count but keeps the hot-card cooldown (it may straddle midnight)
    return day === fresh.day ? { day, count, lastHotAt } : { ...fresh, lastHotAt }
  } catch {
    return fresh
  }
}

/** Throws 429 (Vietnamese, with time left) or returns the state to sign back after this request. */
export function consumeDeviceQuota(state: DeviceQuotaState, purpose: string, now: number): DeviceQuotaState {
  if (purpose === 'hot_card') {
    const waitMs = state.lastHotAt + HOT_CARD_COOLDOWN_MS - now
    if (waitMs > 0) {
      throw createError({
        statusCode: 429,
        message: `Kèo nóng vừa ra lò! Đợi thêm ${Math.ceil(waitMs / 1000)} giây nữa để AI chế kèo tiếp nhé.`,
        data: { retryAfterSeconds: Math.ceil(waitMs / 1000) },
      })
    }
  }
  if (state.count >= AI_DEVICE_DAILY_LIMIT) {
    throw createError({
      statusCode: 429,
      message: `Máy này đã dùng hết ${AI_DEVICE_DAILY_LIMIT} lượt AI hôm nay. Mai quay lại nhé, giờ cứ chơi tiếp bằng kho bài có sẵn!`,
    })
  }
  return { day: state.day, count: state.count + 1, lastHotAt: purpose === 'hot_card' ? now : state.lastHotAt }
}

export function consumeTtsDeviceQuota(state: DeviceQuotaState): DeviceQuotaState {
  if (state.count >= TTS_DEVICE_DAILY_LIMIT) {
    throw createError({
      statusCode: 429,
      message: `Máy này đã dùng hết ${TTS_DEVICE_DAILY_LIMIT} lượt MC AI hôm nay. Bạn vẫn dùng được giọng đọc Tiếng Việt của máy nhé!`,
    })
  }
  return { day: state.day, count: state.count + 1, lastHotAt: state.lastHotAt }
}

/** Vercel puts the client first in x-forwarded-for; x-real-ip is the fallback. */
export function clientIp(event: H3Event): string {
  return getRequestIP(event, { xForwardedFor: true }) ?? getHeader(event, 'x-real-ip') ?? 'unknown'
}

/** Raw IPs are never stored: only a keyed hash. */
export function hashIp(ip: string, secret: string): string {
  return createHmac('sha256', secret).update(`ip:${ip}`).digest('hex').slice(0, 32)
}

/**
 * Daily per-IP counter in `ai_quotas/{prefix_}{YYYY-MM-DD}_{ipHash}` (TTL field expiresAt = +48h).
 * Increments in a transaction; throws 429 once `limit` is reached. Returns uses left after this one.
 */
export async function consumeIpQuota(
  db: Firestore,
  opts: { ip: string; secret: string; limit: number; now: number; prefix?: string; limitMessage: string },
): Promise<number> {
  const day = quotaDay(opts.now)
  const id = `${opts.prefix ? `${opts.prefix}_` : ''}${day}_${hashIp(opts.ip, opts.secret)}`
  const ref = db.collection('ai_quotas').doc(id)
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref)
    const used = snap.exists ? Number(snap.get('count')) || 0 : 0
    if (used >= opts.limit) throw createError({ statusCode: 429, message: opts.limitMessage })
    tx.set(ref, { count: used + 1, day, expiresAt: new Date(opts.now + QUOTA_TTL_MS) })
    return opts.limit - used - 1
  })
}
