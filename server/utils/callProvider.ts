import type { CallProvider, CallRole, CallTokenResponse, RtcIceServer } from '#shared/types/call'
import { type ProbeLiveKitResult, ensureLiveKitRoom, signLiveKitJwt } from './livekitServer'
import { getTurnIceServers } from './turnCredentials'

export const LIVEKIT_MAX_PEERS = 8
export const P2P_MAX_PEERS = 5

export interface CallProviderConfig {
  livekitUrl: string
  livekitApiKey: string
  livekitApiSecret: string
  meteredAppName: string
  meteredApiKey: string
}

export interface RoomCallSnapshot {
  roomCode: string
  callProvider?: CallProvider
  callFallbackReason?: string | null
}

export interface ResolveCallDeps {
  probeLiveKit?: (roomCode: string) => Promise<ProbeLiveKitResult>
  getIceServers?: () => Promise<RtcIceServer[]>
  persistRoomProvider: (provider: CallProvider, fallbackReason: string | null) => Promise<void>
  nowSec?: number
}

/**
 * Decides Tier 1 (LiveKit SFU) vs Tier 2 (Native P2P + STUN/TURN) for a room.
 * - Fast path (0.2ms): skips LiveKit network probe if the room is already locked on 'livekit' and client did not report an error.
 * - Anti-sabotage: if 1 client passes `preferFallback`, server probes LiveKit first; only flips the room to 'p2p' if LiveKit genuinely fails.
 */
export async function resolveCallSession(
  params: {
    room: RoomCallSnapshot
    uid: string
    participantName: string
    role: CallRole
    preferFallback?: boolean
    config: CallProviderConfig
  },
  deps: ResolveCallDeps,
): Promise<CallTokenResponse> {
  const { room, uid, participantName, role, preferFallback, config } = params
  const hasLiveKitKeys = Boolean(
    config.livekitUrl.trim() && config.livekitApiKey.trim() && config.livekitApiSecret.trim(),
  )

  const getIce =
    deps.getIceServers ??
    (() =>
      getTurnIceServers({
        meteredAppName: config.meteredAppName,
        meteredApiKey: config.meteredApiKey,
      }))

  const mintLiveKitResponse = (): CallTokenResponse => ({
    provider: 'livekit',
    maxPeers: LIVEKIT_MAX_PEERS,
    wsUrl: config.livekitUrl.trim(),
    token: signLiveKitJwt({
      apiKey: config.livekitApiKey.trim(),
      apiSecret: config.livekitApiSecret.trim(),
      identity: uid,
      name: participantName,
      ttlSeconds: 2 * 3600,
      nowSec: deps.nowSec,
      video: {
        roomJoin: true,
        room: room.roomCode,
        canPublish: role === 'player',
        canSubscribe: true,
      },
    }),
    fallbackReason: null,
  })

  // Room already downgraded to P2P -> keep every member on the exact same P2P tier (anti split-brain)
  if (room.callProvider === 'p2p') {
    const iceServers = await getIce()
    return {
      provider: 'p2p',
      maxPeers: P2P_MAX_PEERS,
      iceServers,
      fallbackReason: room.callFallbackReason ?? 'p2p_active',
    }
  }

  // Missing LiveKit keys -> immediately lock room to Tier 2 P2P
  if (!hasLiveKitKeys) {
    await deps.persistRoomProvider('p2p', 'livekit_unconfigured')
    const iceServers = await getIce()
    return {
      provider: 'p2p',
      maxPeers: P2P_MAX_PEERS,
      iceServers,
      fallbackReason: 'livekit_unconfigured',
    }
  }

  // Fast path: room already verified healthy on LiveKit and caller did not request fallback
  if (room.callProvider === 'livekit' && !preferFallback) {
    return mintLiveKitResponse()
  }

  // First caller OR explicit client disconnect report -> probe LiveKit directly
  const probeFn =
    deps.probeLiveKit ??
    ((code: string) =>
      ensureLiveKitRoom({
        wsUrl: config.livekitUrl,
        apiKey: config.livekitApiKey,
        apiSecret: config.livekitApiSecret,
        roomCode: code,
        maxParticipants: LIVEKIT_MAX_PEERS + 2,
        emptyTimeout: 300,
        timeoutMs: 2500,
      }))

  const probe = await probeFn(room.roomCode)
  if (probe.ok) {
    if (room.callProvider !== 'livekit') {
      await deps.persistRoomProvider('livekit', null)
    }
    return mintLiveKitResponse()
  }

  // Genuine LiveKit outage or quota exhaustion (402/429/5xx/timeout) -> flip entire room to Tier 2 P2P
  const reason = probe.reason ?? 'livekit_unavailable'
  await deps.persistRoomProvider('p2p', reason)
  const iceServers = await getIce()
  return {
    provider: 'p2p',
    maxPeers: P2P_MAX_PEERS,
    iceServers,
    fallbackReason: reason,
  }
}
