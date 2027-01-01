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
 * Builds a deterministically paced deck (15% Lv1, 50% Lv2, 35% Lv3).
 * Within each intensity tier, unplayed ("fresh") cards always appear before played ("seen") cards.
 * If any tier has fewer cards than its quota, remaining slots are safely backfilled from other tiers'
 * overflow (still prioritizing fresh cards) so no capacity is wasted.
 */
export function buildPacedDeck(
  cards: readonly Card[],
  seed: number,
  deckSize = 40,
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

  const quota1 = Math.round(deckSize * 0.15)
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
 * Preserves the 3-Act dramatic progression (`intensity: 1 -> 2 -> 3`) of an AI Director deck,
 * shuffling cards deterministically within each act so every synced device deals identical turns
 * while `global_rule` cards in Act 1 lead off early to set the trap for the room.
 */
export function buildScenarioArcDeck(aiCards: readonly Card[], seed: number): Card[] {
  if (aiCards.length === 0) return []
  const rand = mulberry32(seed)
  const act1Rules = seededShuffle(
    aiCards.filter((c) => c.intensity === 1 && c.type === 'global_rule'),
    rand,
  )
  const act1Rest = seededShuffle(
    aiCards.filter((c) => c.intensity === 1 && c.type !== 'global_rule'),
    rand,
  )
  const act2 = seededShuffle(
    aiCards.filter((c) => c.intensity === 2),
    rand,
  )
  const act3 = seededShuffle(
    aiCards.filter((c) => c.intensity === 3),
    rand,
  )

  // Put at most one opening icebreaker before the first global rule trap so Turn 1 hooks immediately
  const act1: Card[] =
    act1Rest.length > 0 && act1Rules.length > 0
      ? [act1Rest[0]!, ...act1Rules, ...act1Rest.slice(1)]
      : [...act1Rules, ...act1Rest]

  return [...act1, ...act2, ...act3]
}

/**
 * Evenly distributes AI cards across a paced deck (within matching intensity zones) so drama hits
 * keep firing throughout Act 1, Act 2, and Act 3 instead of exhausting all AI cards in the first 10 turns.
 */
export function interleaveAiIntoPacedDeck(
  nonAiPaced: readonly Card[],
  aiCards: readonly Card[],
  deckSize: number,
  seed: number,
): Card[] {
  if (aiCards.length === 0) return nonAiPaced.slice(0, deckSize)
  const aiOrdered = buildScenarioArcDeck(aiCards, seed)
  const fillerNeeded = Math.max(0, deckSize - aiOrdered.length)
  const filler = nonAiPaced.slice(0, fillerNeeded)
  if (filler.length === 0) return aiOrdered.slice(0, deckSize)

  const total = aiOrdered.length + filler.length
  const result: Card[] = []
  let aiIdx = 0
  let fillerIdx = 0

  for (let pos = 0; pos < total; pos++) {
    // Spread AI cards evenly across positions 0..total-1, slightly front-biased so Turn 1 is always personalized
    const targetAiPlaced = Math.floor(((pos + 1) * aiOrdered.length) / total)
    if (aiIdx < aiOrdered.length && (aiIdx <= targetAiPlaced || fillerIdx >= filler.length)) {
      result.push(aiOrdered[aiIdx]!)
      aiIdx++
    } else if (fillerIdx < filler.length) {
      result.push(filler[fillerIdx]!)
      fillerIdx++
    }
  }
  // Stable sort: keeps the even AI spread inside each act while the heat never drops back
  return result.sort((a, b) => a.intensity - b.intensity).slice(0, deckSize)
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
  // A card naming both {nextPlayer} and {randomPlayer} needs two different people whenever the table has them
  const distinct = template.includes('{nextPlayer}') ? others.filter((player) => player.id !== nextPlayer.id) : others
  const randomPool = distinct.length > 0 ? distinct : others.length > 0 ? others : [currentPlayer]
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
