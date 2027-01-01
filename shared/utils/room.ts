import type { z } from 'zod'
import type { GameRoom, Player } from '../types/game'
import type { RoomCreateInputSchema } from '../schemas/gameSchemas'

/** No 0/O/1/I/L so codes read cleanly when shouted across a table. */
export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
export const ROOM_CODE_REGEX = /^[ABCDEFGHJKMNPQRSTUVWXYZ2-9]{6}$/
export const ROOM_TTL_MS = 6 * 60 * 60 * 1000
export const MAX_ROOM_PLAYERS = 16

export function generateRoomCode(): string {
  // Modulo bias over 2^32 for 31 symbols is < 1e-8: irrelevant for a 6h room code
  return Array.from(
    crypto.getRandomValues(new Uint32Array(6)),
    (n) => ROOM_CODE_ALPHABET[n % ROOM_CODE_ALPHABET.length],
  ).join('')
}

export function randomDeckSeed(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0]!
}

export type RoomCreateInput = z.output<typeof RoomCreateInputSchema>

/** Builds a complete lobby room document. Optional fields are omitted (Firestore rejects undefined). */
export function buildRoomDocument(params: {
  code: string
  hostUid: string
  input: RoomCreateInput
  now: number
  deckSeed: number
}): GameRoom {
  const { code, hostUid, input, now, deckSeed } = params
  const profile = input.hostProfile
  const cleanTags = profile.personaTags?.filter((t) => t.length > 0)
  const cleanSecret = profile.secretNote?.trim()
  const host: Player = {
    id: hostUid,
    name: profile.name,
    avatar: profile.avatar,
    ...(profile.gender ? { gender: profile.gender } : {}),
    isNonAlcohol: profile.isNonAlcohol,
    ...(profile.customPenaltyText ? { customPenaltyText: profile.customPenaltyText } : {}),
    ...(cleanTags?.length ? { personaTags: cleanTags } : {}),
    ...(cleanSecret ? { secretNote: cleanSecret } : {}),
    status: 'active',
    isOnline: true,
    joinedAt: now,
    shields: 0,
    stats: {
      penaltiesTaken: 0,
      tasksCompleted: 0,
      shieldsUsed: 0,
      votesAgainstReceived: 0,
      reactionsReceived: 0,
    },
  }

  return {
    id: code,
    hostId: hostUid,
    hasScreenAudio: false,
    status: 'lobby',
    config: input.config,
    playersMap: { [hostUid]: host },
    playerOrder: [hostUid],
    turnDirection: 1,
    deckSeed,
    excludedCardIds: input.excludedCardIds ?? [],
    aiCards: [],
    customCards: input.customCards ?? [],
    hotCardsQueue: [],
    currentTurnUid: hostUid,
    currentCardIndex: 0,
    isCardFlipped: false,
    activeTimer: null,
    activeVote: null,
    activeRules: [],
    linkedPairs: [],
    kingsCupDrawnKings: 0,
    lastTurnPlayedHotCard: false,
    freshEffectIds: [],
    lastReaction: null,
    turnUpdatedAt: now,
    updatedAt: now,
    expiresAt: new Date(now + ROOM_TTL_MS),
  }
}
