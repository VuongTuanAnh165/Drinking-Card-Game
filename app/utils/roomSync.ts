import type { GameRoom, Player } from '~~/shared/types/game'
import { MAX_ROOM_PLAYERS } from '~~/shared/utils/room'
import {
  type GameState,
  advanceTurn,
  createInitialGameState,
  createPlayerEntity,
  getNextTurnUid,
} from '~/composables/useGameEngine'

/** Pure multiplayer decisions, kept free of Firebase imports so they are unit-testable offline. */

export const AFK_SKIP_MS = 20_000
export const HOST_TAKEOVER_MS = 30_000
/** Fallback takeover when a dead host never reported offline: longer than the 120s max card timer + 30s margin. */
export const STALLED_TURN_TAKEOVER_MS = 150_000

export type RoomErrorCode =
  | 'unconfigured'
  | 'auth_failed'
  | 'invalid_profile'
  | 'not_found'
  | 'expired'
  | 'full'
  | 'already_started'
  | 'permission_denied'
  | 'network'

export const ROOM_ERROR_MESSAGES: Record<RoomErrorCode, string> = {
  unconfigured: 'Chế độ nhiều máy đang bảo trì. Chơi 1 máy offline vẫn mượt nhé!',
  auth_failed: 'Không kết nối được phiên chơi. Kiểm tra mạng rồi thử lại nhé.',
  invalid_profile: 'Tên hoặc avatar chưa hợp lệ, sửa lại giúp mình nhé.',
  not_found: 'Không tìm thấy phòng này. Kiểm tra lại mã 6 ký tự nhé.',
  expired: 'Phòng đã hết hạn (quá 6 giờ). Tạo phòng mới để chơi tiếp nhé!',
  full: 'Phòng đã đủ 16 người rồi.',
  already_started: 'Ván đã bắt đầu mà bạn chưa có ghế. Chờ ván sau nhé!',
  permission_denied: 'Bạn không có quyền thực hiện thao tác này.',
  network: 'Mạng chập chờn, thử lại sau vài giây nhé.',
}

export type JoinProfile = Pick<Player, 'name' | 'avatar' | 'gender' | 'isNonAlcohol' | 'customPenaltyText'>

export type JoinPlan =
  | { ok: false; error: RoomErrorCode }
  | { ok: true; kind: 'rejoin'; patch: Record<string, unknown> }
  /** New seat: the caller appends `uid` to playerOrder with arrayUnion so concurrent joins never drop a seat. */
  | { ok: true; kind: 'join'; player: Player }

/** Firestore returns Timestamps; the app works with Date. */
export function normalizeRoom(id: string, data: Record<string, unknown>): GameRoom {
  const raw = data as Omit<GameRoom, 'id' | 'expiresAt'> & { expiresAt: unknown }
  const expires = raw.expiresAt
  const expiresAt =
    expires instanceof Date
      ? expires
      : typeof expires === 'object' && expires !== null && 'seconds' in expires && typeof expires.seconds === 'number'
        ? new Date(expires.seconds * 1000)
        : new Date(0) // missing TTL field: treat as expired rather than immortal
  // A ballot landing after the vote closed would leave a vote without voteId: treat it as no vote
  const activeVote = raw.activeVote && typeof raw.activeVote.voteId === 'string' ? raw.activeVote : null
  return { ...raw, id, expiresAt, activeVote }
}

export function isRoomExpired(room: Pick<GameRoom, 'expiresAt'>, now: number): boolean {
  return room.expiresAt.getTime() <= now
}

/** F5 / reconnect reuses the seat keyed by auth.uid; a new seat is only offered in the lobby. */
export function planJoin(room: GameRoom | null, uid: string, profile: JoinProfile, now: number): JoinPlan {
  if (!room) return { ok: false, error: 'not_found' }
  if (isRoomExpired(room, now)) return { ok: false, error: 'expired' }

  const seat = room.playersMap[uid]
  if (seat) {
    const patch = seat.status === 'quit' || seat.isOnline ? {} : { [`playersMap.${uid}.isOnline`]: true, updatedAt: now }
    return { ok: true, kind: 'rejoin', patch }
  }
  if (room.status !== 'lobby') return { ok: false, error: 'already_started' }
  if (room.playerOrder.length >= MAX_ROOM_PLAYERS) return { ok: false, error: 'full' }
  return { ok: true, kind: 'join', player: createPlayerEntity({ ...profile, id: uid }, now) }
}

/** Rebuilds the engine state; the deck is re-derived from deckSeed so every device draws identical cards. */
export function roomToGameState(room: GameRoom): GameState {
  const base = createInitialGameState({
    config: room.config,
    players: [],
    deckSeed: room.deckSeed,
    excludedCardIds: room.excludedCardIds,
    customCards: room.customCards,
    aiCards: room.aiCards,
  })
  return {
    ...base,
    status: room.status,
    playersMap: room.playersMap,
    playerOrder: room.playerOrder,
    // Quit players keep their slot in playerOrder, so its length is the table's peak size
    initialPlayerCount: room.playerOrder.length,
    turnDirection: room.turnDirection,
    hotCardsQueue: room.hotCardsQueue,
    currentTurnUid: room.currentTurnUid,
    currentCardIndex: room.currentCardIndex,
    isCardFlipped: room.isCardFlipped,
    activeTimer: room.activeTimer,
    activeVote: room.activeVote,
    activeRules: room.activeRules,
    linkedPairs: room.linkedPairs,
    kingsCupDrawnKings: room.kingsCupDrawnKings,
    lastTurnPlayedHotCard: room.lastTurnPlayedHotCard,
    freshEffectIds: room.freshEffectIds,
  }
}

const SYNCED_KEYS = [
  'status',
  'playerOrder',
  'turnDirection',
  'hotCardsQueue',
  'currentTurnUid',
  'currentCardIndex',
  'isCardFlipped',
  'activeTimer',
  'activeVote',
  'activeRules',
  'linkedPairs',
  'kingsCupDrawnKings',
  'lastTurnPlayedHotCard',
  'freshEffectIds',
] as const satisfies ReadonlyArray<keyof GameRoom & keyof GameState>

const TURN_PROGRESS_KEYS: readonly string[] = ['status', 'currentTurnUid', 'currentCardIndex', 'isCardFlipped']

/** Key-order-independent equality; undefined fields are ignored like Firestore does. */
function sameValue(a: unknown, b: unknown): boolean {
  const stable = (value: unknown) =>
    JSON.stringify(value, (_key, val: unknown) =>
      val && typeof val === 'object' && !Array.isArray(val)
        ? Object.fromEntries(Object.entries(val).sort(([x], [y]) => (x < y ? -1 : x > y ? 1 : 0)))
        : val,
    )
  return stable(a) === stable(b)
}

/**
 * Diff of `next` against the stored room as an updateDoc payload: changed top-level fields plus
 * `playersMap.<uid>` dot paths for changed players only. Returns {} when nothing changed.
 */
export function buildRoomPatch(room: GameRoom, next: GameState, now: number): Record<string, unknown> {
  const patch: Record<string, unknown> = {}
  for (const key of SYNCED_KEYS) {
    if (!sameValue(room[key], next[key])) patch[key] = next[key]
  }
  for (const [uid, player] of Object.entries(next.playersMap)) {
    if (!sameValue(room.playersMap[uid], player)) patch[`playersMap.${uid}`] = player
  }
  if (Object.keys(patch).length === 0) return patch
  if (TURN_PROGRESS_KEYS.some((key) => key in patch)) patch.turnUpdatedAt = now
  patch.updatedAt = now
  return patch
}

/** Host may skip a turn that has not progressed for 20s (player offline or idle). */
export function canSkipAfk(room: GameRoom, viewerUid: string, now: number): boolean {
  return (
    room.status === 'playing' &&
    room.hostId === viewerUid &&
    room.currentTurnUid !== viewerUid &&
    Boolean(room.playersMap[room.currentTurnUid]) &&
    now - room.turnUpdatedAt >= AFK_SKIP_MS
  )
}

/** Skipped turn: an unrevealed card passes to the next player; a revealed card is spent. */
export function skipAfkTurnState(state: GameState): GameState {
  if (state.isCardFlipped) return advanceTurn(state)
  return { ...state, currentTurnUid: getNextTurnUid(state), activeTimer: null, activeVote: null }
}

/**
 * Any seated player may claim host once the host has been seen offline for 30s
 * (`hostOfflineSince` is this device's own observation time, so clock skew cannot shorten the wait),
 * or, as a fallback for a host whose battery/network died without firing pagehide, when a playing
 * room's turn has not progressed for 150s (mirrored in firestore.rules).
 */
export function canTakeover(
  room: GameRoom,
  viewerUid: string,
  hostOfflineSince: number | null,
  now: number,
): boolean {
  const viewer = room.playersMap[viewerUid]
  const host = room.playersMap[room.hostId]
  return (
    room.hostId !== viewerUid &&
    Boolean(viewer) &&
    viewer?.status !== 'quit' &&
    ((host?.isOnline === false && hostOfflineSince !== null && now - hostOfflineSince >= HOST_TAKEOVER_MS) ||
      (room.status === 'playing' && now - room.turnUpdatedAt >= STALLED_TURN_TAKEOVER_MS))
  )
}
