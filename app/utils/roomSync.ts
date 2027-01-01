import type { Card, GameRoom, Player } from '~~/shared/types/game'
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
  invalid_profile: 'Tên, avatar hoặc mật báo chưa hợp lệ (có thể do từ thô tục), sửa lại giúp mình nhé.',
  not_found: 'Không tìm thấy phòng này. Kiểm tra lại mã 6 ký tự nhé.',
  expired: 'Phòng đã hết hạn (quá 6 giờ). Tạo phòng mới để chơi tiếp nhé!',
  full: 'Phòng đã đủ 16 người rồi.',
  already_started: 'Ván đã bắt đầu mà bạn chưa có ghế. Chờ ván sau nhé!',
  permission_denied: 'Bạn không có quyền thực hiện thao tác này.',
  network: 'Mạng chập chờn, thử lại sau vài giây nhé.',
}

/** Icon + headline for the full-screen error state of /room and /screen. */
export const ROOM_ERROR_VIEW: Record<RoomErrorCode, { icon: string; title: string }> = {
  unconfigured: { icon: '🛠️', title: 'Chế độ nhiều máy đang bảo trì' },
  auth_failed: { icon: '📡', title: 'Chưa kết nối được' },
  invalid_profile: { icon: '✏️', title: 'Hồ sơ chưa hợp lệ' },
  not_found: { icon: '🔍', title: 'Không tìm thấy phòng' },
  expired: { icon: '⌛', title: 'Phòng đã hết hạn' },
  full: { icon: '🈵', title: 'Phòng đã đầy' },
  already_started: { icon: '🚪', title: 'Ván đã bắt đầu' },
  permission_denied: { icon: '🔒', title: 'Không có quyền vào phòng' },
  network: { icon: '📶', title: 'Mạng chập chờn' },
}

export type JoinProfile = Pick<
  Player,
  'name' | 'avatar' | 'gender' | 'isNonAlcohol' | 'customPenaltyText' | 'personaTags' | 'secretNote'
>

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
  const { callProvider: rawCallProvider, callFallbackReason: rawCallReason, ...rest } = raw
  const callProvider = rawCallProvider === 'livekit' || rawCallProvider === 'p2p' ? rawCallProvider : undefined
  const callFallbackReason = typeof rawCallReason === 'string' ? rawCallReason : null
  return {
    ...rest,
    id,
    expiresAt,
    activeVote,
    ...(callProvider ? { callProvider, callFallbackReason } : {}),
  }
}

export function isRoomExpired(room: Pick<GameRoom, 'expiresAt'>, now: number): boolean {
  return room.expiresAt.getTime() <= now
}

/** F5 / reconnect reuses the seat keyed by auth.uid; a new seat is only offered in the lobby. */
export function planJoin(room: GameRoom | null, uid: string, profile: JoinProfile, now: number): JoinPlan {
  if (!room) return { ok: false, error: 'not_found' }
  if (isRoomExpired(room, now)) return { ok: false, error: 'expired' }

  const seat = room.playersMap[uid]
  if (seat?.status === 'quit' && room.status === 'lobby') {
    // Left (or was removed) before the game started: coming back to the lobby takes the seat again
    const patch = { [`playersMap.${uid}.status`]: 'active', [`playersMap.${uid}.isOnline`]: true, updatedAt: now }
    return { ok: true, kind: 'rejoin', patch }
  }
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
    playerCount: room.playerOrder.length,
    isRemote: Boolean(room.config.enableVideoCall),
  })
  return {
    ...base,
    status: room.status,
    playersMap: room.playersMap,
    playerOrder: room.playerOrder,
    // Players quitting mid-game keep their slot in playerOrder, so its length is the table's size at the start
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

// Opening a vote or starting a timer counts as progress, so Skip AFK never fires on a player who is mid-task
const TURN_PROGRESS_KEYS: readonly string[] = [
  'status',
  'currentTurnUid',
  'currentCardIndex',
  'isCardFlipped',
  'activeTimer',
  'activeVote',
]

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

function seatedOrder(room: GameRoom): string[] {
  return room.playerOrder.filter((id) => room.playersMap[id]?.status !== 'quit')
}

/** Real number of turns this lobby would play: filters, online tables and short pools can leave fewer than deckSize. */
export function previewDeckSize(room: GameRoom, aiDirectorOnly = Boolean(room.config.aiDirectorOnly)): number {
  const playerOrder = seatedOrder(room)
  // A lone host is still waiting for guests: no card fits a one-player table
  if (playerOrder.length < 2) return room.config.deckSize
  return roomToGameState({ ...room, playerOrder, config: { ...room.config, aiDirectorOnly } }).deck.length
}

/**
 * Host only, lobby only: deals the seeded deck and hands the first turn to the first active player. Seats that quit in
 * the lobby leave playerOrder, because its length decides which cards fit the table (2 players vs 3+).
 */
export function planStartGame(room: GameRoom, actorUid: string, now: number): Record<string, unknown> {
  if (room.hostId !== actorUid || room.status !== 'lobby') return {}
  const playerOrder = seatedOrder(room)
  const next = roomToGameState({ ...room, playerOrder })
  const firstUid = playerOrder.find((id) => room.playersMap[id]?.status === 'active') ?? ''
  return buildRoomPatch(
    room,
    {
      ...next,
      status: next.deck.length > 0 && firstUid ? 'playing' : 'finished',
      currentTurnUid: firstUid,
      currentCardIndex: 0,
      isCardFlipped: false,
    },
    now,
  )
}

/** Host only, lobby only (rules freeze the deck inputs once the game starts): AI cards and how they are mixed, in one write. */
export function planLobbyScenario(
  room: GameRoom,
  actorUid: string,
  scenario: { cards: Card[]; scenarioBrief: string; aiDirectorOnly: boolean },
  now: number,
): Record<string, unknown> {
  if (room.hostId !== actorUid || room.status !== 'lobby') return {}
  return {
    aiCards: scenario.cards,
    'config.scenarioBrief': scenario.scenarioBrief,
    'config.aiDirectorOnly': scenario.aiDirectorOnly && scenario.cards.length > 0,
    updatedAt: now,
  }
}

/** Host may skip a turn that has not progressed for 20s (player offline or idle); a running card timer counts as progress until it ends. */
export function canSkipAfk(room: GameRoom, viewerUid: string, now: number): boolean {
  const timer = room.activeTimer
  const lastProgress = Math.max(room.turnUpdatedAt, timer ? timer.startedAt + timer.seconds * 1000 : 0)
  return (
    room.status === 'playing' &&
    room.hostId === viewerUid &&
    room.currentTurnUid !== viewerUid &&
    Boolean(room.playersMap[room.currentTurnUid]) &&
    now - lastProgress >= AFK_SKIP_MS
  )
}

/**
 * Lobby-only seat release (no ghost seats): a player leaving marks their own seat quit, and the host may remove a
 * player who is offline. Quit seats never count toward Start and never get a turn. A leaving host hands the room to
 * the first other active player (online first) in the same write. Returns {} when not allowed.
 */
export function planLobbyQuit(room: GameRoom, actorUid: string, targetUid: string, now: number): Record<string, unknown> {
  const target = room.playersMap[targetUid]
  if (room.status !== 'lobby' || !target || target.status === 'quit') return {}
  const isSelf = actorUid === targetUid
  if (!isSelf && !(room.hostId === actorUid && !target.isOnline)) return {}

  const patch: Record<string, unknown> = {
    [`playersMap.${targetUid}.status`]: 'quit',
    [`playersMap.${targetUid}.isOnline`]: false,
    updatedAt: now,
  }
  if (room.hostId === targetUid) {
    const others = room.playerOrder
      .map((uid) => room.playersMap[uid])
      .filter((p): p is Player => Boolean(p) && p?.id !== targetUid && p?.status === 'active')
    const heir = others.find((p) => p.isOnline) ?? others[0]
    if (heir) patch.hostId = heir.id
  }
  return patch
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
