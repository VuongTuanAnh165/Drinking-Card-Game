import type { Card, CardType, DeckFilter, VibeLevel } from '~~/shared/types/game'
import { CHILL_CARDS } from './chill'
import { COUPLE_CARDS } from './couple'
import {
  DEFAULT_KINGS_CUP_RULES,
  JACK_SUGGESTED_RULES,
  SUIT_LABELS,
  buildKingsCupDeck,
} from './kings-cup'
import { PARTY_CARDS } from './party'
import { SPICY_18_CARDS } from './spicy-18'

export {
  CHILL_CARDS,
  PARTY_CARDS,
  COUPLE_CARDS,
  SPICY_18_CARDS,
  DEFAULT_KINGS_CUP_RULES,
  JACK_SUGGESTED_RULES,
  SUIT_LABELS,
  buildKingsCupDeck,
}

export const DECKS_BY_VIBE: Record<VibeLevel, Card[]> = {
  chill: CHILL_CARDS,
  party: PARTY_CARDS,
  couple: COUPLE_CARDS,
  spicy_18: SPICY_18_CARDS,
}

export const ALL_STATIC_CARDS: Card[] = [
  ...CHILL_CARDS,
  ...PARTY_CARDS,
  ...COUPLE_CARDS,
  ...SPICY_18_CARDS,
]

const TRUTH_OR_DRINK_TYPES = new Set<CardType>(['truth', 'group', 'function', 'global_rule'])
const DO_OR_DRINK_TYPES = new Set<CardType>(['dare', 'duel', 'time_bomb', 'group', 'function'])

export interface DeckContextFilter {
  playerCount?: number
  isRemote?: boolean
}

/**
 * Checks whether a single card makes mechanical and physical sense for the given table context.
 * - 2-player tables drop `reverse` (which is a no-op with 2 seats) and cards marked `minPlayers >= 3`.
 * - Remote/Video-Call tables drop cards marked `inPersonOnly: true`.
 */
export function isCardCompatibleWithContext(card: Card, context?: DeckContextFilter): boolean {
  if (!context) return true
  if (context.playerCount !== undefined && context.playerCount > 0 && context.playerCount <= 2) {
    if (card.functionEffect === 'reverse') return false
    if ((card.minPlayers ?? 2) > context.playerCount) return false
  } else if (context.playerCount !== undefined && context.playerCount > 2) {
    if ((card.minPlayers ?? 2) > context.playerCount) return false
  }
  if (context.isRemote && card.inPersonOnly) {
    return false
  }
  return true
}

/**
 * Returns the static deck filtered for a given Vibe, gameplay filter, and table context (player count / remote).
 */
export function getDeckForConfig(
  vibe: VibeLevel,
  filter: DeckFilter,
  context?: DeckContextFilter,
): Card[] {
  const vibeCards = DECKS_BY_VIBE[vibe].filter((card) => isCardCompatibleWithContext(card, context))

  if (filter === 'truth_or_drink') {
    return vibeCards.filter((card) => TRUTH_OR_DRINK_TYPES.has(card.type))
  }

  if (filter === 'do_or_drink') {
    return vibeCards.filter((card) => DO_OR_DRINK_TYPES.has(card.type))
  }

  return [...vibeCards]
}
