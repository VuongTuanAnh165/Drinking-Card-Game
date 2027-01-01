import { createHmac } from 'node:crypto'

export interface LiveKitVideoGrant {
  roomCreate?: boolean
  roomJoin?: boolean
  room?: string
  canPublish?: boolean
  canSubscribe?: boolean
}

export interface LiveKitTokenParams {
  apiKey: string
  apiSecret: string
  identity: string
  name?: string
  ttlSeconds?: number
  nowSec?: number
  video: LiveKitVideoGrant
}

function base64UrlJson(obj: unknown): string {
  return Buffer.from(JSON.stringify(obj), 'utf8').toString('base64url')
}

/**
 * Signs a LiveKit-compatible HS256 JWT using Node's native crypto (0 dependencies,
 * avoiding any `jose` version conflict with firebase-admin on Vercel Node runtime).
 */
export function signLiveKitJwt(params: LiveKitTokenParams): string {
  const now = params.nowSec ?? Math.floor(Date.now() / 1000)
  const ttl = params.ttlSeconds ?? 2 * 3600

  const header = base64UrlJson({ alg: 'HS256', typ: 'JWT' })
  const payload = base64UrlJson({
    iss: params.apiKey,
    sub: params.identity,
    ...(params.name ? { name: params.name } : {}),
    nbf: now - 5,
    exp: now + ttl,
    video: params.video,
  })
  const signingInput = `${header}.${payload}`
  const signature = createHmac('sha256', params.apiSecret)
    .update(signingInput)
    .digest('base64url')

  return `${signingInput}.${signature}`
}

export function liveKitHttpUrl(wsUrl: string): string {
  return wsUrl
    .trim()
    .replace(/^wss:\/\//i, 'https://')
    .replace(/^ws:\/\//i, 'http://')
    .replace(/\/+$/, '')
}

export interface ProbeLiveKitResult {
  ok: boolean
  status?: number
  reason?: string
}

/**
 * Probes LiveKit Cloud health & ensures the room exists via official Twirp JSON REST.
 * Detects quota exhaustion (402 / 429), bad keys (401 / 403), 5xx, or timeouts within 2.5s.
 */
export async function ensureLiveKitRoom(params: {
  wsUrl: string
  apiKey: string
  apiSecret: string
  roomCode: string
  maxParticipants?: number
  emptyTimeout?: number
  timeoutMs?: number
  fetchImpl?: typeof fetch
}): Promise<ProbeLiveKitResult> {
  const fetchFn = params.fetchImpl ?? fetch
  const httpBase = liveKitHttpUrl(params.wsUrl)
  if (!/^https?:\/\//i.test(httpBase)) {
    return { ok: false, reason: 'livekit_bad_url' }
  }

  const adminToken = signLiveKitJwt({
    apiKey: params.apiKey,
    apiSecret: params.apiSecret,
    identity: 'latkeo-server',
    ttlSeconds: 60,
    video: { roomCreate: true, room: params.roomCode },
  })

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), params.timeoutMs ?? 2500)
  try {
    const res = await fetchFn(`${httpBase}/twirp/livekit.RoomService/CreateRoom`, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${adminToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: params.roomCode,
        empty_timeout: params.emptyTimeout ?? 300,
        max_participants: params.maxParticipants ?? 10,
      }),
    })
    if (res.ok) return { ok: true, status: res.status }
    if (res.status === 402 || res.status === 429) {
      return { ok: false, status: res.status, reason: `livekit_quota_${res.status}` }
    }
    if (res.status === 401 || res.status === 403) {
      return { ok: false, status: res.status, reason: `livekit_auth_${res.status}` }
    }
    return { ok: false, status: res.status, reason: `livekit_http_${res.status}` }
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError'
    return { ok: false, reason: isAbort ? 'livekit_timeout' : 'livekit_network' }
  } finally {
    clearTimeout(timer)
  }
}
