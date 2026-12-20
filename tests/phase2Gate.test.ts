import { describe, expect, it } from 'vitest'
import { RoomCreateInputSchema } from '~~/shared/schemas/gameSchemas'
import type { GameRoom } from '~~/shared/types/game'
import { buildRoomDocument } from '~~/shared/utils/room'
import {
  createPlayerEntity,
  getActiveOrderedPlayers,
  getNextTurnUid,
  quitPlayer,
  revealCurrentCard,
} from '~/composables/useGameEngine'
import {
  AFK_SKIP_MS,
  HOST_TAKEOVER_MS,
  buildRoomPatch,
  canSkipAfk,
  canTakeover,
  planJoin,
  planLobbyQuit,
  roomToGameState,
} from '~/utils/roomSync'
import { openVoteState, settleVote, timerRemainingSeconds } from '~/utils/roomTurn'

/** Offline simulation of 4 phones + 1 TV: Firestore is replaced by applying the same updateDoc payloads in memory. */
const NOW = 1_800_000_000_000
const profile = (name: string) => ({ name, avatar: '🍻', isNonAlcohol: false })

function lobbyRoom(): GameRoom {
  const room = buildRoomDocument({
    code: 'ABC234',
    hostUid: 'a',
    input: RoomCreateInputSchema.parse({
      hostUid: 'a',
      hostProfile: profile('A'),
      config: { tableType: 'deck', deckFilter: 'classic', vibe: 'party', deckSize: 25, defaultPenalty: 'alcohol_50' },
    }),
    now: NOW,
    deckSeed: 777,
  })
  const guests = ['b', 'c', 'd'].map((id) => createPlayerEntity({ id, ...profile(id.toUpperCase()) }, NOW))
  return {
    ...room,
    playersMap: { ...room.playersMap, ...Object.fromEntries(guests.map((p) => [p.id, p])) },
    playerOrder: ['a', 'b', 'c', 'd'],
  }
}

function playingRoom(): GameRoom {
  return { ...lobbyRoom(), status: 'playing', currentTurnUid: 'a', turnUpdatedAt: NOW }
}

/** Applies an updateDoc payload, dot paths included, like Firestore does. */
function applyPatch(room: GameRoom, patch: Record<string, unknown>): GameRoom {
  const next: Record<string, unknown> = structuredClone(room)
  for (const [path, value] of Object.entries(patch)) {
    const keys = path.split('.')
    let node = next
    for (const key of keys.slice(0, -1)) {
      const child = node[key]
      node[key] = typeof child === 'object' && child !== null ? child : {}
      node = node[key] as Record<string, unknown>
    }
    node[keys[keys.length - 1]!] = value
  }
  return next as unknown as GameRoom
}

describe('synced timer (startedAt)', () => {
  const timer = { id: 't1', seconds: 30, startedByUid: 'a', startedAt: NOW }

  it('a device joining late / after F5 sees the real time left, not a fresh countdown', () => {
    expect(timerRemainingSeconds(timer, NOW)).toBe(30)
    expect(timerRemainingSeconds(timer, NOW + 12_400)).toBe(18)
    expect(timerRemainingSeconds(timer, NOW + 30_000)).toBe(0)
    expect(timerRemainingSeconds(timer, NOW + 90_000)).toBe(0)
  })

  it('never shows more than the timer length when the starter clock runs ahead', () => {
    expect(timerRemainingSeconds(timer, NOW - 5_000)).toBe(30)
  })
})

describe('turnUpdatedAt refresh on vote / timer (no false Skip AFK)', () => {
  it('opening a vote and starting a timer both count as turn progress', () => {
    const room = { ...playingRoom(), isCardFlipped: true }
    const state = roomToGameState(room)
    const votePatch = buildRoomPatch(room, openVoteState(state, 'v1', 'card'), NOW + 15_000)
    expect(votePatch.turnUpdatedAt).toBe(NOW + 15_000)
    const timer = { id: 't1', seconds: 60, startedByUid: 'a', startedAt: NOW + 15_000 }
    const timerPatch = buildRoomPatch(room, { ...state, activeTimer: timer }, NOW + 15_000)
    expect(timerPatch.turnUpdatedAt).toBe(NOW + 15_000)
  })

  it('Skip AFK stays hidden while a long card timer is running, and unlocks 20s after it ends', () => {
    const timer = { id: 't1', seconds: 60, startedByUid: 'b', startedAt: NOW }
    const room = { ...playingRoom(), currentTurnUid: 'b', isCardFlipped: true, activeTimer: timer }
    expect(canSkipAfk(room, 'a', NOW + 59_000)).toBe(false)
    expect(canSkipAfk(room, 'a', NOW + 60_000 + AFK_SKIP_MS - 1)).toBe(false)
    expect(canSkipAfk(room, 'a', NOW + 60_000 + AFK_SKIP_MS)).toBe(true)
  })
})

describe('lobby ghost seats', () => {
  it('leaving the lobby marks my seat quit; it no longer counts for Start nor gets a turn', () => {
    const room = applyPatch(lobbyRoom(), planLobbyQuit(lobbyRoom(), 'c', 'c', NOW))
    expect(room.playersMap.c).toMatchObject({ status: 'quit', isOnline: false })
    const state = roomToGameState(room)
    expect(getActiveOrderedPlayers(state).map((p) => p.id)).toEqual(['a', 'b', 'd'])
    expect(getNextTurnUid({ ...state, currentTurnUid: 'b' })).toBe('d')
  })

  it('host may remove an offline player only; guests may only remove themselves', () => {
    const offlineD = applyPatch(lobbyRoom(), { 'playersMap.d.isOnline': false })
    expect(planLobbyQuit(offlineD, 'a', 'd', NOW)).toMatchObject({ 'playersMap.d.status': 'quit' })
    expect(planLobbyQuit(offlineD, 'a', 'b', NOW)).toEqual({})
    expect(planLobbyQuit(offlineD, 'b', 'd', NOW)).toEqual({})
    expect(planLobbyQuit({ ...offlineD, status: 'playing' }, 'a', 'd', NOW)).toEqual({})
  })

  it('a leaving host hands the room to the next online active player in the same write', () => {
    const room = applyPatch(lobbyRoom(), { 'playersMap.b.isOnline': false })
    expect(planLobbyQuit(room, 'a', 'a', NOW).hostId).toBe('c')
  })

  it('coming back to the lobby after leaving takes the same seat again', () => {
    const room = applyPatch(lobbyRoom(), planLobbyQuit(lobbyRoom(), 'c', 'c', NOW))
    const plan = planJoin(room, 'c', profile('C'), NOW)
    expect(plan.ok && plan.kind === 'rejoin' && applyPatch(room, plan.patch).playersMap.c).toMatchObject({
      status: 'active',
      isOnline: true,
    })
  })
})

describe('Phase 2 gate: 4 phones + 1 TV', () => {
  it('F5 mid-game: the phone reclaims the same seat and rebuilds the identical table', () => {
    const flipped = playingRoom()
    const room = applyPatch(flipped, buildRoomPatch(flipped, revealCurrentCard(roomToGameState(flipped)), NOW))
    const dropped = applyPatch(room, { 'playersMap.b.isOnline': false })
    const plan = planJoin(dropped, 'b', profile('B'), NOW + 5_000)
    expect(plan).toMatchObject({ ok: true, kind: 'rejoin' })
    const back = applyPatch(dropped, plan.ok && plan.kind === 'rejoin' ? plan.patch : {})
    expect(back.playerOrder).toEqual(['a', 'b', 'c', 'd'])
    expect(back.playersMap.b?.isOnline).toBe(true)
    const before = roomToGameState(room)
    const after = roomToGameState(back)
    expect(after.deck.map((c) => c.id)).toEqual(before.deck.map((c) => c.id))
    expect([after.currentTurnUid, after.currentCardIndex, after.isCardFlipped]).toEqual(['a', 0, true])
  })

  it('4 simultaneous dot-path ballots merge and the vote settles exactly once', () => {
    const base = { ...playingRoom(), isCardFlipped: true }
    const opened = applyPatch(base, buildRoomPatch(base, openVoteState(roomToGameState(base), 'v1', 'card'), NOW))
    // b, c, d (and the judged player a, whose ballot must not count) write only their own path
    const ballots: Array<[string, 'pass' | 'fail']> = [['b', 'fail'], ['c', 'pass'], ['d', 'fail'], ['a', 'pass']]
    const voted = ballots.reduce(
      (room, [uid, choice]) => applyPatch(room, { [`activeVote.votes.${uid}`]: choice, 'activeVote.voteId': 'v1' }),
      opened,
    )
    expect(voted.activeVote?.votes).toEqual({ b: 'fail', c: 'pass', d: 'fail', a: 'pass' })

    const first = settleVote(roomToGameState(voted), 'v1')
    expect(first?.result).toBe('fail')
    expect(first?.failVoterUids.sort()).toEqual(['b', 'd'])
    const settled = applyPatch(voted, buildRoomPatch(voted, first!.state, NOW + 8_000))
    // The host settling the same vote at the 8s mark is a no-op
    expect(settleVote(roomToGameState(settled), 'v1')).toBeNull()
  })

  it('a Cạ cứng partner leaving the table breaks the pair for everyone', () => {
    const room = { ...playingRoom(), linkedPairs: [{ id: 'p1', playerIds: ['b', 'c'] as [string, string], remainingTurns: 3 }] }
    const patch = buildRoomPatch(room, quitPlayer(roomToGameState(room), 'c'), NOW)
    const next = applyPatch(room, patch)
    expect(next.linkedPairs).toEqual([])
    expect(next.playersMap.c?.status).toBe('quit')
    expect(next.status).toBe('playing')
  })

  it('host drops offline: a seated player may take over after 30s, never before', () => {
    const room = applyPatch(playingRoom(), { 'playersMap.a.isOnline': false })
    const seenOfflineAt = NOW + 1_000
    expect(canTakeover(room, 'b', seenOfflineAt, seenOfflineAt + HOST_TAKEOVER_MS - 1)).toBe(false)
    expect(canTakeover(room, 'b', seenOfflineAt, seenOfflineAt + HOST_TAKEOVER_MS)).toBe(true)
    const taken = applyPatch(room, { hostId: 'b' })
    expect(canTakeover(taken, 'c', null, seenOfflineAt + HOST_TAKEOVER_MS)).toBe(false)
  })
})
