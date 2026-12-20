import { describe, expect, it } from 'vitest'
import type { Card, Player } from '~~/shared/types/game'
import {
  type GameState,
  confirmMateState,
  createInitialGameState,
  createPlayerEntity,
  revealCurrentCard,
} from '~/composables/useGameEngine'
import {
  REACTION_THROTTLE_MS,
  VOTE_DURATION_MS,
  canActOnTurn,
  diffPenaltyLines,
  eligibleVoterUids,
  isSameTurn,
  normalizeRoomCodeInput,
  openVoteState,
  reactionCooldownLeft,
  settleVote,
  turnRefOf,
} from '~/utils/roomTurn'

const NOW = 1_800_000_000_000

function player(id: string, extra: Partial<Player> = {}): Player {
  return { ...createPlayerEntity({ id, name: id.toUpperCase(), avatar: '🍻', isNonAlcohol: false }, NOW), ...extra }
}

/** 4 seats, card already flipped on A's turn, ready for a vote. */
function flippedTable(extraPlayers: Partial<Record<string, Partial<Player>>> = {}): GameState {
  const players = ['a', 'b', 'c', 'd'].map((id) => player(id, extraPlayers[id]))
  const state = createInitialGameState({
    config: { tableType: 'deck', deckFilter: 'classic', vibe: 'party', deckSize: 25, defaultPenalty: 'alcohol_50' },
    players,
    deckSeed: 4242,
  })
  return { ...state, isCardFlipped: true }
}

function withVotes(state: GameState, votes: Record<string, 'pass' | 'fail'>): GameState {
  const opened = openVoteState(state, 'vote-1', 'card-x')
  return { ...opened, activeVote: { ...opened.activeVote!, votes } }
}

describe('normalizeRoomCodeInput', () => {
  it('upper-cases, strips spaces/ambiguous chars and caps at 6', () => {
    expect(normalizeRoomCodeInput(' ab c2 34 ')).toBe('ABC234')
    expect(normalizeRoomCodeInput('abc-0o1il-xyz9')).toBe('ABCXYZ')
    expect(normalizeRoomCodeInput('qrstuvwxyz')).toBe('QRSTUV')
    expect(normalizeRoomCodeInput('🍻!@#')).toBe('')
  })
})

describe('turn permissions', () => {
  it('only the player on turn or the host may act', () => {
    const state = flippedTable()
    expect(canActOnTurn(state, 'c', 'a')).toBe(true)
    expect(canActOnTurn(state, 'c', 'c')).toBe(true)
    expect(canActOnTurn(state, 'c', 'b')).toBe(false)
    expect(canActOnTurn(state, 'c', 'stranger')).toBe(false)
  })

  it('a quit host loses the stand-in right, and nobody acts outside a playing table', () => {
    const state = flippedTable({ c: { status: 'quit' } })
    expect(canActOnTurn(state, 'c', 'c')).toBe(false)
    expect(canActOnTurn({ ...state, status: 'finished' }, 'c', 'a')).toBe(false)
  })

  it('a stale action never lands on the next turn', () => {
    const state = flippedTable()
    const ref = turnRefOf(state)
    expect(isSameTurn(state, ref)).toBe(true)
    expect(isSameTurn({ ...state, currentCardIndex: state.currentCardIndex + 1, currentTurnUid: 'b' }, ref)).toBe(false)
  })
})

describe('multiplayer vote 8s', () => {
  it('opens a fresh vote on the current player with no ballots, once', () => {
    const state = openVoteState(flippedTable(), 'vote-1', 'card-x')
    expect(state.activeVote).toEqual({
      voteId: 'vote-1',
      cardId: 'card-x',
      targetPlayerId: 'a',
      durationMs: VOTE_DURATION_MS,
      votes: {},
    })
    expect(openVoteState(state, 'vote-2', 'card-x')).toBe(state)
    expect(openVoteState({ ...flippedTable(), isCardFlipped: false }, 'v', 'c').activeVote).toBeNull()
  })

  it('the target is not an eligible voter', () => {
    const state = openVoteState(flippedTable(), 'vote-1', 'card-x')
    expect(eligibleVoterUids(state, state.activeVote!)).toEqual(['b', 'c', 'd'])
  })

  it('a tie is a penalty (Hòa là Phạt) and moves the turn on', () => {
    const settled = settleVote(withVotes(flippedTable(), { b: 'pass', c: 'fail' }), 'vote-1')!
    expect(settled.result).toBe('fail')
    expect(settled.failVoterUids).toEqual(['c'])
    expect(settled.needsShieldPrompt).toBe(false)
    expect(settled.state.playersMap.a!.stats.penaltiesTaken).toBe(1)
    expect(settled.state.playersMap.a!.stats.votesAgainstReceived).toBe(1)
    expect(settled.state.activeVote).toBeNull()
    expect(settled.state.currentTurnUid).toBe('b')
  })

  it('pass majority completes the task; no ballots defaults to pass', () => {
    const pass = settleVote(withVotes(flippedTable(), { b: 'pass', c: 'pass', d: 'fail' }), 'vote-1')!
    expect(pass.result).toBe('pass')
    expect(pass.state.playersMap.a!.stats.tasksCompleted).toBe(1)
    expect(pass.state.playersMap.a!.stats.penaltiesTaken).toBe(0)
    expect(settleVote(withVotes(flippedTable(), {}), 'vote-1')!.result).toBe('pass')
  })

  it('ignores a ballot from the target themselves', () => {
    const settled = settleVote(withVotes(flippedTable(), { a: 'pass', b: 'fail' }), 'vote-1')!
    expect(settled.result).toBe('fail')
  })

  it('settles exactly once: a second device or a stale voteId is a no-op', () => {
    const state = withVotes(flippedTable(), { b: 'fail' })
    const first = settleVote(state, 'vote-1')!
    expect(settleVote(first.state, 'vote-1')).toBeNull()
    expect(settleVote(state, 'other-vote')).toBeNull()
  })

  it('a fail on a shield holder waits for the shield question instead of penalizing', () => {
    const settled = settleVote(withVotes(flippedTable({ a: { shields: 1 } }), { b: 'fail' }), 'vote-1')!
    expect(settled.needsShieldPrompt).toBe(true)
    expect(settled.state.playersMap.a!.stats.penaltiesTaken).toBe(0)
    expect(settled.state.activeVote).toBeNull()
    expect(settled.state.currentTurnUid).toBe('a')
  })
})

describe('reaction throttle 1.5s', () => {
  it('blocks a second reaction inside the window and frees it after', () => {
    expect(reactionCooldownLeft(0, NOW)).toBe(0)
    expect(reactionCooldownLeft(NOW, NOW + 500)).toBe(REACTION_THROTTLE_MS - 500)
    expect(reactionCooldownLeft(NOW, NOW + REACTION_THROTTLE_MS)).toBe(0)
  })
})

describe('penalty notice diff', () => {
  it('lists players whose penaltiesTaken grew, with their personal penalty', () => {
    const prev = flippedTable({ b: { isNonAlcohol: true, customPenaltyText: 'Squat 5 cái' } })
    const settled = settleVote(withVotes(prev, { c: 'fail' }), 'vote-1')!
    expect(diffPenaltyLines(prev, settled.state, undefined)).toEqual([
      expect.objectContaining({ uid: 'a', name: 'A' }),
    ])
    const bumped: GameState = {
      ...prev,
      playersMap: {
        ...prev.playersMap,
        b: { ...prev.playersMap.b!, stats: { ...prev.playersMap.b!.stats, penaltiesTaken: 1 } },
      },
    }
    expect(diffPenaltyLines(prev, bumped, undefined)[0]).toMatchObject({ uid: 'b', text: 'Squat 5 cái' })
  })
})

describe('shared turn transitions', () => {
  it('Cạ cứng chosen and the turn advanced in one transition still lasts its full duration', () => {
    const soulmate: Card = {
      id: 'test-soulmate',
      type: 'function',
      vibe: 'party',
      intensity: 1,
      title: 'Cạ cứng',
      content: 'Chọn một người làm cạ cứng.',
      functionEffect: 'soulmate',
      durationTurns: 4,
    }
    const state: GameState = { ...flippedTable(), hotCardsQueue: [soulmate], lastTurnPlayedHotCard: true }
    const linked = confirmMateState(state, 'b')
    expect(linked.linkedPairs).toHaveLength(1)
    expect(linked.linkedPairs[0]!.remainingTurns).toBe(4)
    expect(linked.freshEffectIds ?? []).toEqual([])
  })

  it('revealCurrentCard is a no-op on an already revealed card', () => {
    const state = flippedTable()
    expect(revealCurrentCard(state)).toBe(state)
  })
})
