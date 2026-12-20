import { describe, expect, it } from 'vitest'
import { RoomCreateInputSchema } from '~~/shared/schemas/gameSchemas'
import type { GameRoom } from '~~/shared/types/game'
import {
  MAX_ROOM_PLAYERS,
  ROOM_CODE_ALPHABET,
  ROOM_CODE_REGEX,
  ROOM_TTL_MS,
  buildRoomDocument,
  generateRoomCode,
} from '~~/shared/utils/room'
import { createPlayerEntity, flipCurrentCard, advanceTurn } from '~/composables/useGameEngine'
import {
  AFK_SKIP_MS,
  HOST_TAKEOVER_MS,
  STALLED_TURN_TAKEOVER_MS,
  buildRoomPatch,
  canSkipAfk,
  canTakeover,
  isRoomExpired,
  normalizeRoom,
  planJoin,
  roomToGameState,
  skipAfkTurnState,
} from '~/utils/roomSync'

const NOW = 1_800_000_000_000

const validInput = {
  hostUid: 'host-uid',
  hostProfile: { name: 'Tùng', avatar: '🦊', isNonAlcohol: false },
  config: { tableType: 'deck', deckFilter: 'classic', vibe: 'party', deckSize: 25, defaultPenalty: 'alcohol_50' },
}

function makeRoom(overrides: Partial<GameRoom> = {}): GameRoom {
  const room = buildRoomDocument({
    code: 'ABC234',
    hostUid: 'host-uid',
    input: RoomCreateInputSchema.parse(validInput),
    now: NOW,
    deckSeed: 12345,
  })
  return { ...room, ...overrides }
}

function withGuest(room: GameRoom, uid = 'guest-uid', online = true): GameRoom {
  const guest = { ...createPlayerEntity({ id: uid, name: 'Lan', avatar: '🐱', isNonAlcohol: true }, NOW), isOnline: online }
  return { ...room, playersMap: { ...room.playersMap, [uid]: guest }, playerOrder: [...room.playerOrder, uid] }
}

describe('room code', () => {
  it('is 6 chars from the clean alphabet, never 0/O/1/I/L', () => {
    expect(ROOM_CODE_ALPHABET).toHaveLength(31)
    expect(ROOM_CODE_ALPHABET).not.toMatch(/[0O1IL]/)
    for (let i = 0; i < 500; i++) {
      const code = generateRoomCode()
      expect(code).toMatch(ROOM_CODE_REGEX)
      expect(code).not.toMatch(/[0O1IL]/)
    }
  })

  it('regex rejects ambiguous characters and wrong lengths', () => {
    expect(ROOM_CODE_REGEX.test('ABCDE2')).toBe(true)
    expect(ROOM_CODE_REGEX.test('ABCDEL')).toBe(false)
    expect(ROOM_CODE_REGEX.test('ABCDE0')).toBe(false)
    expect(ROOM_CODE_REGEX.test('ABCDE')).toBe(false)
  })
})

describe('room document', () => {
  it('builds a full lobby room with the host seated and a 6h TTL', () => {
    const room = makeRoom()
    expect(room).toMatchObject({
      id: 'ABC234',
      hostId: 'host-uid',
      status: 'lobby',
      playerOrder: ['host-uid'],
      turnDirection: 1,
      deckSeed: 12345,
      excludedCardIds: [],
      aiCards: [],
      customCards: [],
      hotCardsQueue: [],
      currentTurnUid: 'host-uid',
      currentCardIndex: 0,
      isCardFlipped: false,
      activeTimer: null,
      activeVote: null,
      activeRules: [],
      linkedPairs: [],
      kingsCupDrawnKings: 0,
      lastReaction: null,
      hasScreenAudio: false,
      turnUpdatedAt: NOW,
      updatedAt: NOW,
    })
    expect(room.expiresAt.getTime() - NOW).toBe(ROOM_TTL_MS)
    expect(ROOM_TTL_MS).toBe(6 * 60 * 60 * 1000)
    expect(room.playersMap['host-uid']).toMatchObject({ id: 'host-uid', name: 'Tùng', status: 'active', isOnline: true, shields: 0 })
  })

  it('never contains undefined values (Firestore rejects them)', () => {
    const json = JSON.stringify(makeRoom(), (_k, v: unknown) => (v === undefined ? '__UNDEFINED__' : v))
    expect(json).not.toContain('__UNDEFINED__')
    expect(makeRoom().playersMap['host-uid']).not.toHaveProperty('gender')
  })

  it('keeps excludedCardIds and customCards from input', () => {
    const input = RoomCreateInputSchema.parse({ ...validInput, excludedCardIds: ['party-001'] })
    const room = buildRoomDocument({ code: 'ABC234', hostUid: 'host-uid', input, now: NOW, deckSeed: 1 })
    expect(room.excludedCardIds).toEqual(['party-001'])
  })
})

describe('room create input validation', () => {
  it('rejects bad config, missing host name and > 60 custom cards with Vietnamese messages', () => {
    const badConfig = RoomCreateInputSchema.safeParse({ ...validInput, config: { ...validInput.config, deckSize: 30 } })
    expect(badConfig.success).toBe(false)

    const noName = RoomCreateInputSchema.safeParse({ ...validInput, hostProfile: { ...validInput.hostProfile, name: '' } })
    expect(noName.success).toBe(false)
    expect(noName.error?.issues[0]?.message).toBe('Vui lòng nhập tên hiển thị.')

    const card = { id: 'c1', type: 'dare', vibe: 'party', intensity: 1, title: 'Thử', content: 'Hát một câu đi nào' }
    const tooMany = RoomCreateInputSchema.safeParse({
      ...validInput,
      customCards: Array.from({ length: 61 }, (_, i) => ({ ...card, id: `c${i}` })),
    })
    expect(tooMany.success).toBe(false)
    expect(tooMany.error?.issues[0]?.message).toBe('Tối đa 60 lá bài tự tạo trong một phòng.')

    const extraField = RoomCreateInputSchema.safeParse({ ...validInput, hostId: 'x' })
    expect(extraField.success).toBe(false)
  })
})

describe('expiry and Timestamp normalisation', () => {
  it('detects rooms past expiresAt', () => {
    const room = makeRoom()
    expect(isRoomExpired(room, NOW)).toBe(false)
    expect(isRoomExpired(room, NOW + ROOM_TTL_MS)).toBe(true)
  })

  it('converts Firestore Timestamp-like expiresAt to Date; missing TTL counts as expired', () => {
    const { id: _id, expiresAt: _e, ...rest } = makeRoom()
    const fromTs = normalizeRoom('ABC234', { ...rest, expiresAt: { seconds: NOW / 1000, nanoseconds: 0 } })
    expect(fromTs.expiresAt.getTime()).toBe(NOW)
    expect(fromTs.id).toBe('ABC234')
    expect(isRoomExpired(normalizeRoom('ABC234', rest), NOW)).toBe(true)
  })

  it('drops a ghost vote (late ballot after close) that has no voteId', () => {
    const { id: _id, ...rest } = makeRoom()
    const ghost = normalizeRoom('ABC234', { ...rest, activeVote: { votes: { 'guest-uid': 'pass' } } })
    expect(ghost.activeVote).toBeNull()
    const vote = { voteId: 'v1', cardId: 'c1', targetPlayerId: 'host-uid', durationMs: 8000, votes: {} }
    expect(normalizeRoom('ABC234', { ...rest, activeVote: vote }).activeVote).toEqual(vote)
  })
})

describe('planJoin', () => {
  const profile = { name: 'Lan', avatar: '🐱', isNonAlcohol: true }

  it('reports not_found / expired / already_started / full', () => {
    expect(planJoin(null, 'u', profile, NOW)).toEqual({ ok: false, error: 'not_found' })
    expect(planJoin(makeRoom(), 'u', profile, NOW + ROOM_TTL_MS)).toEqual({ ok: false, error: 'expired' })
    expect(planJoin(makeRoom({ status: 'playing' }), 'u', profile, NOW)).toEqual({ ok: false, error: 'already_started' })

    let full = makeRoom()
    for (let i = 1; i < MAX_ROOM_PLAYERS; i++) full = withGuest(full, `g${i}`)
    expect(full.playerOrder).toHaveLength(16)
    expect(planJoin(full, 'late', profile, NOW)).toEqual({ ok: false, error: 'full' })
  })

  it('gives a newcomer in the lobby a seat keyed by auth uid', () => {
    const plan = planJoin(makeRoom(), 'guest-uid', profile, NOW)
    expect(plan.ok && plan.kind === 'join' && plan.player).toMatchObject({ id: 'guest-uid', name: 'Lan', isOnline: true })
  })

  it('reconnects an existing seat mid-game without creating a new one (F5)', () => {
    const room = withGuest(makeRoom({ status: 'playing' }), 'guest-uid', false)
    expect(planJoin(room, 'guest-uid', profile, NOW)).toEqual({
      ok: true,
      kind: 'rejoin',
      patch: { 'playersMap.guest-uid.isOnline': true, updatedAt: NOW },
    })
    const online = withGuest(makeRoom({ status: 'playing' }), 'guest-uid', true)
    expect(planJoin(online, 'guest-uid', profile, NOW)).toEqual({ ok: true, kind: 'rejoin', patch: {} })
  })
})

describe('Host Skip AFK 20s', () => {
  const playing = withGuest(makeRoom({ status: 'playing', currentTurnUid: 'guest-uid', turnUpdatedAt: NOW }))

  it('unlocks for the host only after 20s without turn progress', () => {
    expect(canSkipAfk(playing, 'host-uid', NOW + AFK_SKIP_MS - 1)).toBe(false)
    expect(canSkipAfk(playing, 'host-uid', NOW + AFK_SKIP_MS)).toBe(true)
    expect(canSkipAfk(playing, 'guest-uid', NOW + AFK_SKIP_MS)).toBe(false)
    expect(canSkipAfk({ ...playing, status: 'lobby' }, 'host-uid', NOW + AFK_SKIP_MS)).toBe(false)
  })

  it('passes an unrevealed card on, but spends a revealed one', () => {
    const state = roomToGameState(playing)
    const skipped = skipAfkTurnState(state)
    expect(skipped.currentTurnUid).toBe('host-uid')
    expect(skipped.currentCardIndex).toBe(0)

    const flipped = skipAfkTurnState(flipCurrentCard(state))
    expect(flipped.currentTurnUid).toBe('host-uid')
    expect(flipped.currentCardIndex).toBe(1)
  })
})

describe('Host Takeover 30s', () => {
  const room = withGuest(makeRoom({ status: 'playing' }))
  const hostOffline: GameRoom = {
    ...room,
    playersMap: { ...room.playersMap, 'host-uid': { ...room.playersMap['host-uid']!, isOnline: false } },
  }

  it('opens to seated players 30s after the host was seen offline', () => {
    expect(canTakeover(hostOffline, 'guest-uid', NOW, NOW + HOST_TAKEOVER_MS - 1)).toBe(false)
    expect(canTakeover(hostOffline, 'guest-uid', NOW, NOW + HOST_TAKEOVER_MS)).toBe(true)
  })

  it('stays closed while the host is online, for the host, for outsiders and before observation', () => {
    expect(canTakeover(room, 'guest-uid', NOW, NOW + HOST_TAKEOVER_MS)).toBe(false)
    expect(canTakeover(hostOffline, 'host-uid', NOW, NOW + HOST_TAKEOVER_MS)).toBe(false)
    expect(canTakeover(hostOffline, 'stranger', NOW, NOW + HOST_TAKEOVER_MS)).toBe(false)
    expect(canTakeover(hostOffline, 'guest-uid', null, NOW + HOST_TAKEOVER_MS)).toBe(false)
  })

  it('falls back to a stalled turn (150s) when a dead host never reported offline', () => {
    const stalled = { ...room, turnUpdatedAt: NOW }
    expect(STALLED_TURN_TAKEOVER_MS).toBeGreaterThan(120_000)
    expect(canTakeover(stalled, 'guest-uid', null, NOW + STALLED_TURN_TAKEOVER_MS - 1)).toBe(false)
    expect(canTakeover(stalled, 'guest-uid', null, NOW + STALLED_TURN_TAKEOVER_MS)).toBe(true)
    expect(canTakeover({ ...stalled, status: 'lobby' }, 'guest-uid', null, NOW + STALLED_TURN_TAKEOVER_MS)).toBe(false)
    expect(canTakeover(stalled, 'host-uid', null, NOW + STALLED_TURN_TAKEOVER_MS)).toBe(false)
    expect(canTakeover(stalled, 'stranger', null, NOW + STALLED_TURN_TAKEOVER_MS)).toBe(false)
  })
})

describe('roomToGameState / buildRoomPatch', () => {
  const room = withGuest(makeRoom({ status: 'playing' }))

  it('derives the same deck on every device from deckSeed', () => {
    const a = roomToGameState(room).deck.map((c) => c.id)
    const b = roomToGameState(structuredClone(room)).deck.map((c) => c.id)
    expect(a).toHaveLength(25)
    expect(a).toEqual(b)
  })

  it('writes nothing when the state is unchanged', () => {
    expect(buildRoomPatch(room, roomToGameState(room), NOW + 5)).toEqual({})
  })

  it('writes only changed fields, players as dot paths, and bumps turnUpdatedAt on turn progress', () => {
    const next = advanceTurn(flipCurrentCard(roomToGameState(room)))
    const patch = buildRoomPatch(room, next, NOW + 5)
    expect(patch).toMatchObject({ currentCardIndex: 1, currentTurnUid: 'guest-uid', turnUpdatedAt: NOW + 5, updatedAt: NOW + 5 })
    expect(patch).not.toHaveProperty('config')
    expect(patch).not.toHaveProperty('deckSeed')
    expect(patch).not.toHaveProperty('playersMap')

    const state = roomToGameState(room)
    const hostPlayer = state.playersMap['host-uid']!
    const withShield = { ...state, playersMap: { ...state.playersMap, 'host-uid': { ...hostPlayer, shields: 1 } } }
    const shieldPatch = buildRoomPatch(room, withShield, NOW + 5)
    expect(Object.keys(shieldPatch).sort()).toEqual(['playersMap.host-uid', 'updatedAt'])
  })
})
