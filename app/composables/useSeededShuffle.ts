import type { Card, Player } from '~~/shared/types/game'

/**
 * Deterministic 32-bit PRNG (Mulberry32).
 */
export function mulberry32(seed: number): () => number {
  let state = seed >>> 0
  return (): number => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * Pure Fisher-Yates shuffle driven by a deterministic PRNG function.
 */
export function seededShuffle<T>(items: readonly T[], rand: () => number): T[] {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    const current = result[i] as T
    result[i] = result[j] as T
    result[j] = current
  }
  return result
}

function shuffleTierFreshFirst(
  tierCards: readonly Card[],
  excluded: ReadonlySet<string>,
  rand: () => number,
): Card[] {
  const fresh = tierCards.filter((card) => !excluded.has(card.id))
  const seen = tierCards.filter((card) => excluded.has(card.id))
  return [...seededShuffle(fresh, rand), ...seededShuffle(seen, rand)]
}

/**
 * Builds a deterministically paced deck (20% Lv1, 50% Lv2, 30% Lv3).
 * Within each intensity tier, unplayed ("fresh") cards always appear before played ("seen") cards.
 * If any tier has fewer cards than its quota, remaining slots are safely backfilled from other tiers'
 * overflow (still prioritizing fresh cards) so no capacity is wasted.
 */
export function buildPacedDeck(
  cards: readonly Card[],
  seed: number,
  deckSize: 25 | 40 | 60 = 40,
  excludedIds: readonly string[] = [],
): Card[] {
  if (cards.length === 0) return []

  const rand = mulberry32(seed)
  const excluded = new Set(excludedIds)

  const tier1 = shuffleTierFreshFirst(
    cards.filter((card) => card.intensity === 1),
    excluded,
    rand,
  )
  const tier2 = shuffleTierFreshFirst(
    cards.filter((card) => card.intensity === 2),
    excluded,
    rand,
  )
  const tier3 = shuffleTierFreshFirst(
    cards.filter((card) => card.intensity === 3),
    excluded,
    rand,
  )

  const quota1 = Math.round(deckSize * 0.2)
  const quota2 = Math.round(deckSize * 0.5)
  const quota3 = deckSize - quota1 - quota2

  const picked1 = tier1.slice(0, quota1)
  const picked2 = tier2.slice(0, quota2)
  const picked3 = tier3.slice(0, quota3)

  const targetCount = Math.min(deckSize, tier1.length + tier2.length + tier3.length)
  const shortfall = targetCount - (picked1.length + picked2.length + picked3.length)

  if (shortfall <= 0) {
    return [...picked1, ...picked2, ...picked3]
  }

  // Backfill shortfall from leftover cards across tiers while keeping fresh cards ahead of seen ones.
  const leftoverByTier: Array<{ tier: 1 | 2 | 3; card: Card }> = [
    ...tier1.slice(quota1).map((card) => ({ tier: 1 as const, card })),
    ...tier2.slice(quota2).map((card) => ({ tier: 2 as const, card })),
    ...tier3.slice(quota3).map((card) => ({ tier: 3 as const, card })),
  ]

  const orderedLeftover = [
    ...leftoverByTier.filter((entry) => !excluded.has(entry.card.id)),
    ...leftoverByTier.filter((entry) => excluded.has(entry.card.id)),
  ].slice(0, shortfall)

  const extra1 = orderedLeftover.filter((entry) => entry.tier === 1).map((entry) => entry.card)
  const extra2 = orderedLeftover.filter((entry) => entry.tier === 2).map((entry) => entry.card)
  const extra3 = orderedLeftover.filter((entry) => entry.tier === 3).map((entry) => entry.card)

  return [...picked1, ...extra1, ...picked2, ...extra2, ...picked3, ...extra3]
}

/**
 * Deterministically resolves dynamic player placeholders in card text across all devices.
 */
export function resolveCardVariables(
  template: string,
  currentPlayer: Player,
  activePlayers: readonly Player[],
  nextPlayer: Player,
  seed: number,
  cardIndex: number,
): string {
  const rand = mulberry32(seed + cardIndex * 997)
  const others = activePlayers.filter((player) => player.id !== currentPlayer.id)
  const randomPool = others.length > 0 ? others : [currentPlayer]
  const randomPlayer = randomPool[Math.floor(rand() * randomPool.length)] ?? currentPlayer

  const targetOppositeGender =
    currentPlayer.gender === 'male'
      ? 'female'
      : currentPlayer.gender === 'female'
        ? 'male'
        : undefined

  const oppositePool = targetOppositeGender
    ? others.filter((player) => player.gender === targetOppositeGender)
    : []

  const oppositePlayer =
    oppositePool.length > 0
      ? (oppositePool[Math.floor(rand() * oppositePool.length)] ?? randomPlayer)
      : randomPlayer

  const replacements: Record<string, string> = {
    player: currentPlayer.name,
    nextPlayer: nextPlayer.name,
    randomPlayer: randomPlayer.name,
    oppositeGender: oppositePlayer.name,
  }

  return template.replace(/\{(player|nextPlayer|randomPlayer|oppositeGender)\}/g, (match, key: string) => {
    return replacements[key] ?? match
  })
}
