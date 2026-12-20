import type { ActiveTimer, Card, Player, VoteSession } from '~~/shared/types/game'
import { ROOM_CODE_ALPHABET } from '~~/shared/utils/room'
import {
  type GameState,
  advanceTurn,
  applyPenalties,
  markTaskCompleted,
  nextShieldHolderUid,
  recordVoteOutcome,
} from '~/composables/useGameEngine'
import { resolvePlayerPenalty } from '~/data/penalties'
import type { PenaltyNoticeLine } from '~/stores/gameStore'

/** Pure multiplayer turn rules (no Firebase imports) so they stay unit-testable offline. */

export const VOTE_DURATION_MS = 8_000
export const REACTION_THROTTLE_MS = 1_500

/** Upper-cases typed/pasted input and drops anything outside the clean code alphabet (0/O/1/I/L, spaces...). */
export function normalizeRoomCodeInput(raw: string): string {
  return [...raw.toUpperCase()].filter((ch) => ROOM_CODE_ALPHABET.includes(ch)).join('').slice(0, 6)
}

/** Identifies one turn, so an action computed on a stale snapshot never lands on the next turn. */
export interface TurnRef {
  turnUid: string
  cardIndex: number
  hotCount: number
}

export function turnRefOf(state: GameState): TurnRef {
  return { turnUid: state.currentTurnUid, cardIndex: state.currentCardIndex, hotCount: state.hotCardsQueue.length }
}

export function isSameTurn(state: GameState, ref: TurnRef): boolean {
  return (
    state.status === 'playing' &&
    state.currentTurnUid === ref.turnUid &&
    state.currentCardIndex === ref.cardIndex &&
    state.hotCardsQueue.length === ref.hotCount
  )
}

/** Only the player on turn, or the host standing in for them, may flip or close a card. */
export function canActOnTurn(state: GameState, hostId: string, viewerUid: string): boolean {
  const viewer = state.playersMap[viewerUid]
  return (
    state.status === 'playing' &&
    Boolean(viewer) &&
    viewer?.status !== 'quit' &&
    (state.currentTurnUid === viewerUid || hostId === viewerUid)
  )
}

/** Opens a fresh 8s vote on the current player; Firestore rules require a new vote to start with no ballots. */
export function openVoteState(state: GameState, voteId: string, cardId: string): GameState {
  if (state.status !== 'playing' || !state.isCardFlipped || state.activeVote) return state
  const vote: VoteSession = {
    voteId,
    cardId,
    targetPlayerId: state.currentTurnUid,
    durationMs: VOTE_DURATION_MS,
    votes: {},
  }
  return { ...state, activeVote: vote }
}

/** Seated, active players other than the person being judged. */
export function eligibleVoterUids(state: GameState, vote: VoteSession): string[] {
  return state.playerOrder.filter(
    (uid) => uid !== vote.targetPlayerId && state.playersMap[uid]?.status === 'active',
  )
}

/** Ballots that count: eligible voters only (the target can never vote on themselves). */
export function countedVotes(state: GameState, vote: VoteSession): Record<string, 'pass' | 'fail'> {
  const eligible = new Set(eligibleVoterUids(state, vote))
  return Object.fromEntries(Object.entries(vote.votes).filter(([uid]) => eligible.has(uid)))
}

export interface VoteSettlement {
  state: GameState
  result: 'pass' | 'fail'
  failVoterUids: string[]
  /** Fail with a shield holder in the blast radius: the settling device asks before committing the penalty. */
  needsShieldPrompt: boolean
}

/**
 * Closes vote `voteId` exactly once (returns null if it is already closed or replaced, which is what makes a
 * second device's settle a no-op inside the transaction). Hòa là Phạt comes from evaluateVoteOutcome.
 */
export function settleVote(state: GameState, voteId: string): VoteSettlement | null {
  const vote = state.activeVote
  if (state.status !== 'playing' || !vote || vote.voteId !== voteId) return null
  const target = vote.targetPlayerId
  const outcome = recordVoteOutcome({ ...state, activeVote: null }, target, countedVotes(state, vote))
  if (outcome.result === 'pass') {
    return {
      state: advanceTurn(markTaskCompleted(outcome.state, target)),
      result: 'pass',
      failVoterUids: [],
      needsShieldPrompt: false,
    }
  }
  const needsShieldPrompt = nextShieldHolderUid(outcome.state, [target], [], []) !== null
  return {
    state: needsShieldPrompt ? outcome.state : commitPenaltiesState(outcome.state, [target], []),
    result: 'fail',
    failVoterUids: outcome.failVoterUids,
    needsShieldPrompt,
  }
}

/** Applies penalties (Cạ cứng included, shield users exempt) and moves to the next turn. */
export function commitPenaltiesState(
  state: GameState,
  targetUids: readonly string[],
  exemptUids: readonly string[],
): GameState {
  return advanceTurn(applyPenalties(state, targetUids, exemptUids).state)
}

/** Whole seconds left on a synced card timer, derived from its start time so F5 / late joiners see the real clock. */
export function timerRemainingSeconds(timer: Pick<ActiveTimer, 'seconds' | 'startedAt'>, now: number): number {
  const leftMs = timer.startedAt + timer.seconds * 1000 - now
  return Math.min(timer.seconds, Math.max(0, Math.ceil(leftMs / 1000)))
}

/** Milliseconds left before this device may send another reaction (0 = ready). */
export function reactionCooldownLeft(lastSentAt: number, now: number): number {
  return Math.max(0, lastSentAt + REACTION_THROTTLE_MS - now)
}

/**
 * Every device derives "who just got penalized" from the penaltiesTaken diff between two snapshots, so the
 * notice needs no extra Firestore field. Same weight/seed as PlayingCard so the text matches the card.
 */
export function diffPenaltyLines(
  prev: GameState,
  next: GameState,
  card: Card | undefined,
): PenaltyNoticeLine[] {
  return next.playerOrder.flatMap((uid) => {
    const before = prev.playersMap[uid]
    const after: Player | undefined = next.playersMap[uid]
    if (!before || !after || after.stats.penaltiesTaken <= before.stats.penaltiesTaken) return []
    const penalty = resolvePlayerPenalty(
      after,
      next.config.defaultPenalty,
      card?.penaltyWeight ?? 2,
      card?.id.length ?? 0,
    )
    return [{ uid, name: after.name, avatar: after.avatar, icon: penalty.icon, text: penalty.text, isLinked: false }]
  })
}
