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

/**
 * Returns the static deck filtered for a given Vibe and gameplay filter.
 */
export function getDeckForConfig(vibe: VibeLevel, filter: DeckFilter): Card[] {
  const vibeCards = DECKS_BY_VIBE[vibe]

  if (filter === 'truth_or_drink') {
    return vibeCards.filter((card) => TRUTH_OR_DRINK_TYPES.has(card.type))
  }

  if (filter === 'do_or_drink') {
    return vibeCards.filter((card) => DO_OR_DRINK_TYPES.has(card.type))
  }

  return [...vibeCards]
}
