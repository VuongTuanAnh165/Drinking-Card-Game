import { createHmac } from 'node:crypto'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { CallTokenInputSchema } from '~~/shared/schemas/gameSchemas'
import { ensureLiveKitRoom, liveKitHttpUrl, signLiveKitJwt } from '~~/server/utils/livekitServer'
import { DEFAULT_STUN_SERVERS, clearTurnCache, getTurnIceServers } from '~~/server/utils/turnCredentials'
import { LIVEKIT_MAX_PEERS, P2P_MAX_PEERS, resolveCallSession } from '~~/server/utils/callProvider'
import { normalizeRoom } from '~/utils/roomSync'

const TEST_CONFIG = {
  livekitUrl: 'wss://demo.livekit.cloud',
  livekitApiKey: 'APITESTKEY123',
  livekitApiSecret: 'super-secret-livekit-key-for-tests',
  meteredAppName: 'demoapp',
  meteredApiKey: 'metered-key',
}

describe('signLiveKitJwt & ensureLiveKitRoom', () => {
  it('ký JWT HS256 hợp lệ chuẩn LiveKit không cần thư viện ngoài', () => {
    const jwt = signLiveKitJwt({
      apiKey: TEST_CONFIG.livekitApiKey,
      apiSecret: TEST_CONFIG.livekitApiSecret,
      identity: 'user-1',
      name: 'Minh',
      ttlSeconds: 7200,
      nowSec: 1_800_000_000,
      video: { roomJoin: true, room: 'ABC234', canPublish: true, canSubscribe: true },
    })

    const parts = jwt.split('.')
    expect(parts).toHaveLength(3)
    const [h, p, sig] = parts as [string, string, string]

    const expectedSig = createHmac('sha256', TEST_CONFIG.livekitApiSecret)
      .update(`${h}.${p}`)
      .digest('base64url')
    expect(sig).toBe(expectedSig)

    const header = JSON.parse(Buffer.from(h, 'base64url').toString('utf8')) as Record<string, unknown>
    const payload = JSON.parse(Buffer.from(p, 'base64url').toString('utf8')) as Record<string, unknown>
    expect(header).toEqual({ alg: 'HS256', typ: 'JWT' })
    expect(payload).toMatchObject({
      iss: TEST_CONFIG.livekitApiKey,
      sub: 'user-1',
      name: 'Minh',
      nbf: 1_800_000_000 - 5,
      exp: 1_800_000_000 + 7200,
      video: { roomJoin: true, room: 'ABC234', canPublish: true, canSubscribe: true },
    })
  })

  it('chuyển đúng wss:// -> https:// và phát hiện lỗi quota 402/429 khi probe Twirp', async () => {
    expect(liveKitHttpUrl('wss://latkeo.livekit.cloud/')).toBe('https://latkeo.livekit.cloud')

    const mock429 = vi.fn(async () => new Response('quota exceeded', { status: 429 })) as unknown as typeof fetch
    const res = await ensureLiveKitRoom({
      wsUrl: TEST_CONFIG.livekitUrl,
      apiKey: TEST_CONFIG.livekitApiKey,
      apiSecret: TEST_CONFIG.livekitApiSecret,
      roomCode: 'ABC234',
      fetchImpl: mock429,
    })
    expect(res).toEqual({ ok: false, status: 429, reason: 'livekit_quota_429' })
  })
})

describe('getTurnIceServers', () => {
  beforeEach(() => {
    clearTurnCache()
  })

  it('trả Google STUN khi thiếu cấu hình hoặc Metered lỗi, và cache 10 phút khi thành công', async () => {
    expect(await getTurnIceServers({})).toEqual(DEFAULT_STUN_SERVERS)

    const meteredResp = [
      { urls: 'turn:global.relay.metered.ca:443', username: 'u1', credential: 'c1' },
    ]
    const fetchMock = vi.fn(async () => new Response(JSON.stringify(meteredResp), { status: 200 })) as unknown as typeof fetch

    const first = await getTurnIceServers({
      meteredAppName: 'latkeoturn',
      meteredApiKey: 'key123456',
      now: 1000,
      fetchImpl: fetchMock,
    })
    expect(first).toHaveLength(DEFAULT_STUN_SERVERS.length + 1)
    expect(fetchMock).toHaveBeenCalledTimes(1)

    // Cached call within 10 minutes makes 0 extra network requests
    const second = await getTurnIceServers({
      meteredAppName: 'latkeoturn',
      meteredApiKey: 'key123456',
      now: 1000 + 60_000,
      fetchImpl: fetchMock,
    })
    expect(second).toEqual(first)
    expect(fetchMock).toHaveBeenCalledTimes(1)

    clearTurnCache()
    const failFetch = vi.fn(async () => new Response('fail', { status: 500 })) as unknown as typeof fetch
    const fallback = await getTurnIceServers({
      meteredAppName: 'latkeoturn',
      meteredApiKey: 'key123456',
      fetchImpl: failFetch,
    })
    expect(fallback).toEqual(DEFAULT_STUN_SERVERS)
  })
})

describe('resolveCallSession (3-tier fallback & anti split-brain)', () => {
  it('Fast-path: bỏ qua probe mạng khi phòng đã ở LiveKit và không có preferFallback', async () => {
    const probeLiveKit = vi.fn(async () => ({ ok: true }))
    const persistRoomProvider = vi.fn(async () => {})

    const res = await resolveCallSession(
      {
        room: { roomCode: 'ABC234', callProvider: 'livekit' },
        uid: 'p2',
        participantName: 'Lan',
        role: 'player',
        config: TEST_CONFIG,
      },
      { probeLiveKit, persistRoomProvider },
    )

    expect(res.provider).toBe('livekit')
    expect(res.maxPeers).toBe(LIVEKIT_MAX_PEERS)
    expect(res.token).toBeTruthy()
    expect(probeLiveKit).not.toHaveBeenCalled()
    expect(persistRoomProvider).not.toHaveBeenCalled()
  })

  it('LiveKit báo 402/429 hết quota -> tự động ghi callProvider=p2p và trả ICE servers', async () => {
    const probeLiveKit = vi.fn(async () => ({ ok: false, status: 402, reason: 'livekit_quota_402' }))
    const persistRoomProvider = vi.fn(async () => {})
    const getIceServers = vi.fn(async () => DEFAULT_STUN_SERVERS)

    const res = await resolveCallSession(
      {
        room: { roomCode: 'ABC234' },
        uid: 'p1',
        participantName: 'Minh',
        role: 'player',
        config: TEST_CONFIG,
      },
      { probeLiveKit, persistRoomProvider, getIceServers },
    )

    expect(res).toEqual({
      provider: 'p2p',
      maxPeers: P2P_MAX_PEERS,
      iceServers: DEFAULT_STUN_SERVERS,
      fallbackReason: 'livekit_quota_402',
    })
    expect(persistRoomProvider).toHaveBeenCalledWith('p2p', 'livekit_quota_402')
  })

  it('chống hạ tầng oan: 1 client gửi preferFallback nhưng LiveKit vẫn khỏe -> giữ nguyên LiveKit', async () => {
    const probeLiveKit = vi.fn(async () => ({ ok: true }))
    const persistRoomProvider = vi.fn(async () => {})

    const res = await resolveCallSession(
      {
        room: { roomCode: 'ABC234', callProvider: 'livekit' },
        uid: 'p3',
        participantName: 'Huy',
        role: 'player',
        preferFallback: true,
        config: TEST_CONFIG,
      },
      { probeLiveKit, persistRoomProvider },
    )

    expect(probeLiveKit).toHaveBeenCalledTimes(1)
    expect(res.provider).toBe('livekit')
    expect(persistRoomProvider).not.toHaveBeenCalled()
  })

  it('role=screen chỉ cấp quyền canSubscribe (canPublish=false) và CallTokenInputSchema chặn payload lạ', async () => {
    const res = await resolveCallSession(
      {
        room: { roomCode: 'ABC234', callProvider: 'livekit' },
        uid: 'tv-uid',
        participantName: 'TV Screen',
        role: 'screen',
        config: TEST_CONFIG,
      },
      { persistRoomProvider: async () => {} },
    )
    const payload = JSON.parse(Buffer.from(res.token!.split('.')[1]!, 'base64url').toString('utf8')) as {
      video: { canPublish: boolean; canSubscribe: boolean }
    }
    expect(payload.video.canPublish).toBe(false)
    expect(payload.video.canSubscribe).toBe(true)

    expect(CallTokenInputSchema.safeParse({ roomCode: 'ABC234', role: 'player' }).success).toBe(true)
    expect(CallTokenInputSchema.safeParse({ roomCode: 'BAD000', role: 'player' }).success).toBe(false)
    expect(CallTokenInputSchema.safeParse({ roomCode: 'ABC234', role: 'player', hack: 1 }).success).toBe(false)
  })

  it('normalizeRoom chỉ giữ callProvider hợp lệ', () => {
    const clean = normalizeRoom('ABC234', {
      expiresAt: new Date(Date.now() + 60_000),
      callProvider: 'evil_provider',
    })
    expect(clean.callProvider).toBeUndefined()

    const p2p = normalizeRoom('ABC234', {
      expiresAt: new Date(Date.now() + 60_000),
      callProvider: 'p2p',
      callFallbackReason: 'livekit_quota_429',
    })
    expect(p2p.callProvider).toBe('p2p')
    expect(p2p.callFallbackReason).toBe('livekit_quota_429')
  })
})
