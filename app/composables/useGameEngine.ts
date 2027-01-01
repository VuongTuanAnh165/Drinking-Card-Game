import type {
  ActiveRule,
  ActiveTimer,
  Card,
  CardRank,
  DeckFilter,
  KingsCupRuleConfig,
  LinkedPair,
  PenaltyType,
  Player,
  TableType,
  VibeLevel,
  VoteSession,
} from '~~/shared/types/game'
import { buildKingsCupDeck, getDeckForConfig, isCardCompatibleWithContext } from '~/data/decks'
import { createId } from '~/utils/createId'
import {
  buildPacedDeck,
  buildScenarioArcDeck,
  interleaveAiIntoPacedDeck,
  mulberry32,
  resolveCardVariables,
  seededShuffle,
} from '~/composables/useSeededShuffle'

export interface LocalGameConfig {
  tableType: TableType
  deckFilter: DeckFilter
  vibe: VibeLevel
  deckSize: 25 | 40 | 60
  defaultPenalty: PenaltyType
  kingsCupCustomRules?: Partial<Record<CardRank, Pick<KingsCupRuleConfig, 'title' | 'content'>>>
  useCustomDeckOnly?: boolean
  customDeckId?: string
  turnInterstitialEnabled?: boolean
  enableVideoCall?: boolean
  scenarioBrief?: string
  aiDirectorOnly?: boolean
}

export interface GameState {
  status: 'lobby' | 'playing' | 'finished'
  config: LocalGameConfig
  playersMap: Record<string, Player>
  playerOrder: string[]
  initialPlayerCount: number
  turnDirection: 1 | -1
  deckSeed: number
  deck: Card[]
  hotCardsQueue: Card[]
  currentTurnUid: string
  currentCardIndex: number
  isCardFlipped: boolean
  activeTimer: ActiveTimer | null
  activeVote: VoteSession | null
  activeRules: ActiveRule[]
  linkedPairs: LinkedPair[]
  kingsCupDrawnKings: number
  lastTurnPlayedHotCard: boolean
  // Rules/pairs created during the current turn: advanceTurn skips their first countdown
  // so "N lượt" means N full turns after the one that created them
  freshEffectIds?: string[]
}

export interface ResolvedCardView {
  card: Card
  resolvedTitle: string
  resolvedContent: string
  isHotCard: boolean
}

export interface PenaltyResult {
  state: GameState
  penalizedUids: string[]
  linkedPenalizedUids: string[]
}

export interface EndGameAward {
  id: 'most_penalties' | 'most_tasks' | 'dodger' | 'spotlight' | 'quitter'
  emoji: string
  title: string
  subtitle: string
  player: Player
  metricLabel: string
}

export function createPlayerEntity(
  input: Pick<
    Player,
    'name' | 'avatar' | 'gender' | 'isNonAlcohol' | 'customPenaltyText' | 'personaTags' | 'secretNote'
  > & {
    id?: string
  },
  joinedAt = Date.now(),
): Player {
  const cleanTags = input.personaTags?.map((t) => t.trim()).filter((t) => t.length > 0).slice(0, 3)
  const cleanSecret = input.secretNote?.trim() || undefined
  return {
    id: input.id ?? createId(),
    name: input.name.trim(),
    avatar: input.avatar,
    gender: input.gender,
    isNonAlcohol: input.isNonAlcohol,
    customPenaltyText: input.customPenaltyText?.trim() || undefined,
    ...(cleanTags && cleanTags.length > 0 ? { personaTags: cleanTags } : {}),
    ...(cleanSecret ? { secretNote: cleanSecret } : {}),
    status: 'active',
    isOnline: true,
    joinedAt,
    shields: 0,
    stats: {
      penaltiesTaken: 0,
      tasksCompleted: 0,
      shieldsUsed: 0,
      votesAgainstReceived: 0,
      reactionsReceived: 0,
    },
  }
}

export function getOrderedPlayers(state: Pick<GameState, 'playersMap' | 'playerOrder'>): Player[] {
  return state.playerOrder
    .map((uid) => state.playersMap[uid])
    .filter((player): player is Player => Boolean(player))
}

export function getActiveOrderedPlayers(
  state: Pick<GameState, 'playersMap' | 'playerOrder'>,
): Player[] {
  return getOrderedPlayers(state).filter((player) => player.status === 'active')
}

export function getNextTurnUid(
  state: Pick<GameState, 'playersMap' | 'playerOrder' | 'currentTurnUid' | 'turnDirection'>,
  fromUid = state.currentTurnUid,
): string {
  const active = getActiveOrderedPlayers(state)
  if (active.length === 0) return ''
  if (active.length === 1) return active[0]!.id

  const orderedIds = state.playerOrder
  const startIndex = orderedIds.indexOf(fromUid)
  if (startIndex === -1) {
    return active[0]!.id
  }

  const total = orderedIds.length
  for (let step = 1; step <= total; step++) {
    const idx = (startIndex + step * state.turnDirection + total * 2) % total
    const candidateUid = orderedIds[idx]
    const candidate = candidateUid ? state.playersMap[candidateUid] : undefined
    if (candidate && candidate.status === 'active') {
      return candidate.id
    }
  }

  return active[0]!.id
}

export interface CreateInitialGameParams {
  config: LocalGameConfig
  players: readonly Player[]
  deckSeed: number
  excludedCardIds?: readonly string[]
  customCards?: readonly Card[]
  aiCards?: readonly Card[]
  /** Explicit seat count when reconstructing multiplayer state before playersMap is hydrated. */
  playerCount?: number
  /** True when players are on separate screens remotely (filters out physical-touch/pass-device cards). */
  isRemote?: boolean
}

export function createInitialGameState(params: CreateInitialGameParams): GameState {
  const playersMap: Record<string, Player> = {}
  const playerOrder: string[] = []

  for (const player of params.players) {
    playersMap[player.id] = {
      ...player,
      stats: { ...player.stats },
    }
    playerOrder.push(player.id)
  }

  const effectivePlayerCount = params.playerCount ?? params.players.length
  const effectiveIsRemote = params.isRemote ?? Boolean(params.config.enableVideoCall)
  const deckContext = {
    ...(effectivePlayerCount > 0 ? { playerCount: effectivePlayerCount } : {}),
    ...(effectiveIsRemote ? { isRemote: true } : {}),
  }

  let deck: Card[] = []
  if (params.config.tableType === 'kings_cup') {
    const rawKingsCup = buildKingsCupDeck(params.config.kingsCupCustomRules)
    deck = seededShuffle(rawKingsCup, mulberry32(params.deckSeed))
  } else {
    const aiPool = (params.aiCards ? [...params.aiCards] : []).filter((c) =>
      isCardCompatibleWithContext(c, deckContext),
    )
    // The offline AI fallback picks static cards, so the same id may also sit in the other pools
    const aiIds = new Set(aiPool.map((c) => c.id))
    const customPool = (params.customCards ? [...params.customCards] : []).filter(
      (c) => !aiIds.has(c.id) && isCardCompatibleWithContext(c, deckContext),
    )

    if (params.config.aiDirectorOnly && aiPool.length > 0) {
      deck = buildScenarioArcDeck(aiPool, params.deckSeed).slice(0, params.config.deckSize)
    } else if (params.config.useCustomDeckOnly && customPool.length > 0) {
      deck = seededShuffle([...customPool, ...aiPool], mulberry32(params.deckSeed)).slice(
        0,
        params.config.deckSize,
      )
    } else {
      const staticPool = params.config.useCustomDeckOnly
        ? []
        : getDeckForConfig(params.config.vibe, params.config.deckFilter, deckContext).filter((c) => !aiIds.has(c.id))
      const nonAiPool = [...customPool, ...staticPool]
      const paced = buildPacedDeck(
        nonAiPool,
        params.deckSeed,
        // Pace only the seats AI cards leave free, so the filler still climbs to intensity 3
        Math.max(0, params.config.deckSize - aiPool.length),
        params.excludedCardIds ?? [],
      )
      deck =
        aiPool.length > 0
          ? interleaveAiIntoPacedDeck(paced, aiPool, params.config.deckSize, params.deckSeed)
          : paced
    }
  }

  return {
    status: playerOrder.length > 0 && deck.length > 0 ? 'playing' : 'finished',
    config: { ...params.config },
    playersMap,
    playerOrder,
    initialPlayerCount: playerOrder.length,
    turnDirection: 1,
    deckSeed: params.deckSeed,
    deck,
    hotCardsQueue: [],
    currentTurnUid: playerOrder[0] ?? '',
    currentCardIndex: 0,
    isCardFlipped: false,
    activeTimer: null,
    activeVote: null,
    activeRules: [],
    linkedPairs: [],
    kingsCupDrawnKings: 0,
    lastTurnPlayedHotCard: false,
  }
}

export function resolveCurrentCard(state: GameState): ResolvedCardView | null {
  // A hot card queued while a deck card is face up waits for the next draw instead of replacing it
  const hotCard =
    state.isCardFlipped && !state.lastTurnPlayedHotCard ? undefined : state.hotCardsQueue[0]
  const isHotCard = Boolean(hotCard)
  const card = hotCard ?? state.deck[state.currentCardIndex]
  if (!card) return null

  const activePlayers = getActiveOrderedPlayers(state)
  const currentPlayer =
    state.playersMap[state.currentTurnUid] ?? activePlayers[0] ?? createPlayerEntity({
      id: 'fallback',
      name: 'Người chơi',
      avatar: '🍻',
      isNonAlcohol: false,
    })

  const nextUid = getNextTurnUid(state, currentPlayer.id)
  const nextPlayer = state.playersMap[nextUid] ?? currentPlayer

  const varIndex = isHotCard ? state.currentCardIndex + 10000 : state.currentCardIndex

  // Resolved together so {randomPlayer} is the same person in the title and the content
  const [resolvedTitle = '', ...content] = resolveCardVariables(
    `${card.title}\n${card.content}`,
    currentPlayer,
    activePlayers,
    nextPlayer,
    state.deckSeed,
    varIndex,
  ).split('\n')

  return {
    card,
    resolvedTitle,
    resolvedContent: content.join('\n'),
    isHotCard,
  }
}

export function flipCurrentCard(state: GameState): GameState {
  if (state.status !== 'playing' || state.isCardFlipped) return state

  const resolved = resolveCurrentCard(state)
  const isKing =
    state.config.tableType === 'kings_cup' && resolved?.card.rank === 'K'

  return {
    ...state,
    isCardFlipped: true,
    lastTurnPlayedHotCard: Boolean(resolved?.isHotCard),
    kingsCupDrawnKings: isKing
      ? Math.min(4, state.kingsCupDrawnKings + 1)
      : state.kingsCupDrawnKings,
  }
}

/**
 * Flip plus the effects that land the moment a card is revealed (Luật ngầm pin, Khiên, Đảo chiều).
 * Shared by 1-device play and multiplayer so every device applies exactly the same transition.
 */
export function revealCurrentCard(state: GameState): GameState {
  const flipped = flipCurrentCard(state)
  if (flipped === state) return state
  const resolved = resolveCurrentCard(flipped)
  const card = resolved?.card
  if (!resolved || !card) return flipped
  if (card.type === 'global_rule' && card.rank !== 'J') {
    return withFreshEffects(
      flipped,
      addActiveRule(flipped, {
        cardId: card.id,
        title: resolved.resolvedTitle,
        text: resolved.resolvedContent,
        authorName: flipped.playersMap[flipped.currentTurnUid]?.name,
        durationTurns: card.durationTurns ?? 4,
      }),
    )
  }
  if (card.type === 'function' && (card.functionEffect === 'shield' || card.functionEffect === 'reverse')) {
    return applyFunctionCardEffect(flipped, card)
  }
  return flipped
}

/** Card done successfully: only a real truth/dare counts for "Liều Ăn Nhiều"; then the turn moves on. */
export function completeTurnSuccess(state: GameState): GameState {
  const card = resolveCurrentCard(state)?.card
  const isRealTask = Boolean(card && (card.type === 'truth' || card.type === 'dare') && !card.kingsCupAction)
  return advanceTurn(isRealTask ? markTaskCompleted(state, state.currentTurnUid) : state)
}

/** Cạ cứng chosen (lá 8 / thẻ soulmate): link the pair, then move on. */
export function confirmMateState(state: GameState, mateUid: string): GameState {
  const card = resolveCurrentCard(state)?.card
  const linked = card ? withFreshEffects(state, applyFunctionCardEffect(state, card, mateUid)) : state
  return advanceTurn(linked)
}

/** Luật Vua (lá J) written by the player on turn: pin it for 5 turns, then move on. */
export function confirmRuleState(state: GameState, title: string, text: string): GameState {
  const card = resolveCurrentCard(state)?.card
  return advanceTurn(
    withFreshEffects(
      state,
      addActiveRule(state, {
        cardId: card?.id ?? 'kc-J',
        title: title || 'Luật Vua',
        text,
        authorName: state.playersMap[state.currentTurnUid]?.name,
        durationTurns: 5,
      }),
    ),
  )
}

/** Next shield holder about to be hit (direct targets + Cạ cứng buddies) who has not been asked yet. */
export function nextShieldHolderUid(
  state: GameState,
  targetUids: readonly string[],
  exemptUids: readonly string[],
  askedUids: readonly string[],
): string | null {
  const linked = getLinkedPenaltyUids(state, targetUids, exemptUids)
  const candidates = [...targetUids, ...linked].filter((uid) => !askedUids.includes(uid))
  return getShieldHoldersFromTargets(state, candidates)[0]?.id ?? null
}

export function getShieldHoldersFromTargets(
  state: GameState,
  targetUids: readonly string[],
): Player[] {
  const unique = new Set(targetUids)
  const holders: Player[] = []
  for (const uid of unique) {
    const player = state.playersMap[uid]
    if (player && player.status === 'active' && player.shields > 0) {
      holders.push(player)
    }
  }
  return holders
}

export function consumePlayerShield(state: GameState, uid: string): GameState {
  const player = state.playersMap[uid]
  if (!player || player.shields <= 0) return state

  return {
    ...state,
    playersMap: {
      ...state.playersMap,
      [uid]: {
        ...player,
        shields: player.shields - 1,
        stats: {
          ...player.stats,
          shieldsUsed: player.stats.shieldsUsed + 1,
        },
      },
    },
  }
}

/** Active buddies (Cạ cứng) dragged into a penalty by the direct targets, minus shield-exempt players. */
export function getLinkedPenaltyUids(
  state: GameState,
  directUids: readonly string[],
  exemptUids: readonly string[] = [],
): string[] {
  const directSet = new Set(directUids)
  const exemptSet = new Set(exemptUids)
  const linkedSet = new Set<string>()
  for (const pair of state.linkedPairs) {
    if (pair.remainingTurns <= 0) continue
    const [a, b] = pair.playerIds
    if (directSet.has(a) && !directSet.has(b) && state.playersMap[b]?.status === 'active') {
      linkedSet.add(b)
    }
    if (directSet.has(b) && !directSet.has(a) && state.playersMap[a]?.status === 'active') {
      linkedSet.add(a)
    }
  }
  return [...linkedSet].filter((uid) => !exemptSet.has(uid))
}

export function applyPenalties(
  state: GameState,
  targetUids: readonly string[],
  exemptUids: readonly string[] = [],
): PenaltyResult {
  const exemptSet = new Set(exemptUids)
  const directSet = new Set<string>()
  for (const uid of targetUids) {
    const p = state.playersMap[uid]
    if (p && p.status !== 'quit' && !exemptSet.has(uid)) {
      directSet.add(uid)
    }
  }

  if (directSet.size === 0) {
    return { state, penalizedUids: [], linkedPenalizedUids: [] }
  }

  const linkedSet = new Set(getLinkedPenaltyUids(state, [...directSet], exemptUids))

  const nextPlayersMap = { ...state.playersMap }
  for (const uid of [...directSet, ...linkedSet]) {
    const player = nextPlayersMap[uid]
    if (!player) continue
    nextPlayersMap[uid] = {
      ...player,
      stats: {
        ...player.stats,
        penaltiesTaken: player.stats.penaltiesTaken + 1,
      },
    }
  }

  return {
    state: {
      ...state,
      playersMap: nextPlayersMap,
    },
    penalizedUids: [...directSet],
    linkedPenalizedUids: [...linkedSet],
  }
}

export function markTaskCompleted(state: GameState, uid: string): GameState {
  const player = state.playersMap[uid]
  if (!player) return state

  return {
    ...state,
    playersMap: {
      ...state.playersMap,
      [uid]: {
        ...player,
        stats: {
          ...player.stats,
          tasksCompleted: player.stats.tasksCompleted + 1,
        },
      },
    },
  }
}

export function evaluateVoteOutcome(votes: Record<string, 'pass' | 'fail'>): {
  result: 'pass' | 'fail'
  passCount: number
  failCount: number
  failVoterUids: string[]
} {
  let passCount = 0
  let failCount = 0
  const failVoterUids: string[] = []

  for (const [uid, choice] of Object.entries(votes)) {
    if (choice === 'pass') passCount++
    else if (choice === 'fail') {
      failCount++
      failVoterUids.push(uid)
    }
  }

  // Tie (when >= 1 fail vote exists) results in Penalty ("Hòa là Phạt"); 0 votes cast defaults to pass.
  const result: 'pass' | 'fail' = failCount > 0 && failCount >= passCount ? 'fail' : 'pass'

  return { result, passCount, failCount, failVoterUids }
}

export function recordVoteOutcome(
  state: GameState,
  targetUid: string,
  votes: Record<string, 'pass' | 'fail'>,
): {
  state: GameState
  result: 'pass' | 'fail'
  passCount: number
  failCount: number
  failVoterUids: string[]
} {
  const evaluated = evaluateVoteOutcome(votes)
  const target = state.playersMap[targetUid]
  if (!target) {
    return { state, ...evaluated }
  }

  const nextState: GameState = {
    ...state,
    playersMap: {
      ...state.playersMap,
      [targetUid]: {
        ...target,
        stats: {
          ...target.stats,
          votesAgainstReceived: target.stats.votesAgainstReceived + evaluated.failCount,
        },
      },
    },
  }

  return {
    state: nextState,
    ...evaluated,
  }
}

export function applyFunctionCardEffect(
  state: GameState,
  card: Card,
  chosenMateUid?: string,
): GameState {
  if (card.functionEffect === 'shield') {
    const actor = state.playersMap[state.currentTurnUid]
    if (!actor) return state
    return {
      ...state,
      playersMap: {
        ...state.playersMap,
        [actor.id]: {
          ...actor,
          shields: actor.shields + 1,
        },
      },
    }
  }

  if (card.functionEffect === 'reverse') {
    return {
      ...state,
      turnDirection: state.turnDirection === 1 ? -1 : 1,
    }
  }

  if (card.functionEffect === 'soulmate' && chosenMateUid && chosenMateUid !== state.currentTurnUid) {
    const mate = state.playersMap[chosenMateUid]
    if (!mate || mate.status !== 'active') return state

    const newPair: LinkedPair = {
      id: `pair-${Date.now()}-${state.currentCardIndex}`,
      playerIds: [state.currentTurnUid, chosenMateUid],
      remainingTurns: card.durationTurns ?? 4,
    }
    return {
      ...state,
      linkedPairs: [...state.linkedPairs, newPair],
    }
  }

  return state
}

export function addActiveRule(
  state: GameState,
  payload: {
    cardId: string
    title: string
    text: string
    authorName?: string
    durationTurns?: number
  },
): GameState {
  const rule: ActiveRule = {
    id: `rule-${Date.now()}-${state.activeRules.length}`,
    cardId: payload.cardId,
    title: payload.title.trim(),
    text: payload.text.trim(),
    authorName: payload.authorName,
    remainingTurns: payload.durationTurns ?? 5,
  }
  return {
    ...state,
    activeRules: [...state.activeRules, rule],
  }
}

export function injectHotCard(state: GameState, card: Card): GameState {
  return {
    ...state,
    hotCardsQueue: [...state.hotCardsQueue, card],
  }
}

/** Marks rules/pairs created by `next` (vs `prev`) so this turn's advanceTurn does not count them down. */
export function withFreshEffects(prev: GameState, next: GameState): GameState {
  const known = new Set([...prev.activeRules, ...prev.linkedPairs].map((e) => e.id))
  const fresh = [...next.activeRules, ...next.linkedPairs]
    .map((e) => e.id)
    .filter((id) => !known.has(id))
  if (fresh.length === 0) return next
  return { ...next, freshEffectIds: [...(next.freshEffectIds ?? []), ...fresh] }
}

export function advanceTurn(state: GameState): GameState {
  if (state.status === 'finished') return state

  const fresh = new Set(state.freshEffectIds ?? [])
  const nextRules = state.activeRules
    .map((rule) => (fresh.has(rule.id) ? rule : { ...rule, remainingTurns: rule.remainingTurns - 1 }))
    .filter((rule) => rule.remainingTurns > 0)

  const nextPairs = state.linkedPairs
    .map((pair) => (fresh.has(pair.id) ? pair : { ...pair, remainingTurns: pair.remainingTurns - 1 }))
    .filter((pair) => pair.remainingTurns > 0)

  const consumedHot = state.lastTurnPlayedHotCard && state.hotCardsQueue.length > 0
  const nextHotQueue = consumedHot ? state.hotCardsQueue.slice(1) : state.hotCardsQueue
  const nextCardIndex = consumedHot ? state.currentCardIndex : state.currentCardIndex + 1

  const activePlayers = getActiveOrderedPlayers(state)
  const minPlayersNeeded = state.initialPlayerCount >= 2 ? 2 : 1

  const reachedDeckEnd =
    state.config.tableType === 'deck' &&
    nextCardIndex >= state.deck.length &&
    nextHotQueue.length === 0
  const reachedKingsCupEnd =
    state.config.tableType === 'kings_cup' &&
    (state.kingsCupDrawnKings >= 4 || nextCardIndex >= state.deck.length)
  const tooFewPlayers = activePlayers.length < minPlayersNeeded

  if (reachedDeckEnd || reachedKingsCupEnd || tooFewPlayers) {
    return {
      ...state,
      status: 'finished',
      activeRules: nextRules,
      linkedPairs: nextPairs,
      hotCardsQueue: nextHotQueue,
      currentCardIndex: nextCardIndex,
      isCardFlipped: false,
      activeTimer: null,
      activeVote: null,
      lastTurnPlayedHotCard: false,
      freshEffectIds: [],
    }
  }

  return {
    ...state,
    freshEffectIds: [],
    activeRules: nextRules,
    linkedPairs: nextPairs,
    hotCardsQueue: nextHotQueue,
    currentCardIndex: nextCardIndex,
    currentTurnUid: getNextTurnUid(state),
    isCardFlipped: false,
    activeTimer: null,
    activeVote: null,
    lastTurnPlayedHotCard: false,
  }
}

export function addLatePlayer(state: GameState, player: Player): GameState {
  if (state.playersMap[player.id]) return state
  return {
    ...state,
    playersMap: {
      ...state.playersMap,
      [player.id]: player,
    },
    playerOrder: [...state.playerOrder, player.id],
  }
}

/** Pausing must not drop the table below the minimum (2, or 1 for solo): only a real quit ends the game. */
export function canPausePlayer(state: GameState, uid: string): boolean {
  if (state.playersMap[uid]?.status !== 'active') return false
  const minPlayersNeeded = state.initialPlayerCount >= 2 ? 2 : 1
  return getActiveOrderedPlayers(state).length - 1 >= minPlayersNeeded
}

export function togglePausePlayer(state: GameState, uid: string): GameState {
  const player = state.playersMap[uid]
  if (!player || player.status === 'quit') return state
  if (player.status === 'active' && !canPausePlayer(state, uid)) return state

  const nextStatus = player.status === 'paused' ? 'active' : 'paused'
  const updatedState: GameState = {
    ...state,
    playersMap: {
      ...state.playersMap,
      [uid]: {
        ...player,
        status: nextStatus,
      },
    },
  }

  if (nextStatus === 'paused' && state.currentTurnUid === uid) {
    // Card already revealed: it is spent, never re-flipped (would re-apply K / shield / rules)
    if (state.isCardFlipped) return advanceTurn(updatedState)
    return {
      ...updatedState,
      currentTurnUid: getNextTurnUid(updatedState, uid),
      isCardFlipped: false,
      activeTimer: null,
      activeVote: null,
    }
  }

  return updatedState
}

export function quitPlayer(state: GameState, uid: string): GameState {
  const player = state.playersMap[uid]
  if (!player || player.status === 'quit') return state

  const nextLinkedPairs = state.linkedPairs.filter(
    (pair) => pair.playerIds[0] !== uid && pair.playerIds[1] !== uid,
  )

  const updatedState: GameState = {
    ...state,
    playersMap: {
      ...state.playersMap,
      [uid]: {
        ...player,
        status: 'quit',
        isOnline: false,
      },
    },
    linkedPairs: nextLinkedPairs,
  }

  const remainingActive = getActiveOrderedPlayers(updatedState)
  const minPlayersNeeded = state.initialPlayerCount >= 2 ? 2 : 1

  if (remainingActive.length < minPlayersNeeded) {
    return {
      ...updatedState,
      status: 'finished',
      isCardFlipped: false,
      activeTimer: null,
      activeVote: null,
    }
  }

  if (state.currentTurnUid === uid) {
    if (state.isCardFlipped) return advanceTurn(updatedState)
    return {
      ...updatedState,
      currentTurnUid: getNextTurnUid(updatedState, uid),
      isCardFlipped: false,
      activeTimer: null,
      activeVote: null,
    }
  }

  return updatedState
}

export function updatePlayerDrinkPreference(
  state: GameState,
  uid: string,
  isNonAlcohol: boolean,
  customPenaltyText?: string,
): GameState {
  const player = state.playersMap[uid]
  if (!player) return state
  return {
    ...state,
    playersMap: {
      ...state.playersMap,
      [uid]: {
        ...player,
        isNonAlcohol,
        customPenaltyText: customPenaltyText?.trim() || undefined,
      },
    },
  }
}

export function computeEndGameAwards(state: Pick<GameState, 'playersMap' | 'playerOrder'>): EndGameAward[] {
  const allPlayers = getOrderedPlayers(state)
  if (allPlayers.length === 0) return []

  const nonQuitPlayers = allPlayers.filter((p) => p.status !== 'quit')
  const awards: EndGameAward[] = []
  const usedForSpotlight = new Set<string>()

  // 1. Chiến Thần Chịu Trận (nhiều phạt nhất)
  const sortedByPenalties = [...allPlayers].sort(
    (a, b) => b.stats.penaltiesTaken - a.stats.penaltiesTaken,
  )
  const topPenalty = sortedByPenalties[0]
  if (topPenalty && topPenalty.stats.penaltiesTaken > 0) {
    awards.push({
      id: 'most_penalties',
      emoji: '🏆',
      title: 'Chiến Thần Chịu Trận',
      subtitle: 'Gánh team cực mạnh từ đầu tới cuối bàn',
      player: topPenalty,
      metricLabel: `${topPenalty.stats.penaltiesTaken} lần phạt`,
    })
    usedForSpotlight.add(topPenalty.id)
  }

  // 2. Liều Ăn Nhiều (hoàn thành nhiều kèo nhất)
  const sortedByTasks = [...allPlayers].sort((a, b) => {
    if (b.stats.tasksCompleted !== a.stats.tasksCompleted) {
      return b.stats.tasksCompleted - a.stats.tasksCompleted
    }
    return a.stats.penaltiesTaken - b.stats.penaltiesTaken
  })
  const topTasker = sortedByTasks.find((p) => p.stats.tasksCompleted > 0)
  if (topTasker) {
    awards.push({
      id: 'most_tasks',
      emoji: '🔥',
      title: 'Liều Ăn Nhiều',
      subtitle: 'Không kèo nào làm khó được tay chơi này',
      player: topTasker,
      metricLabel: `${topTasker.stats.tasksCompleted} thử thách`,
    })
    usedForSpotlight.add(topTasker.id)
  }

  // 3. Bậc Thầy Né Đạn (ít phạt nhất, ưu tiên người chơi hết ván & dùng khiên khéo)
  if (nonQuitPlayers.length > 0) {
    const dodgerPool = [...nonQuitPlayers].sort((a, b) => {
      if (a.stats.penaltiesTaken !== b.stats.penaltiesTaken) {
        return a.stats.penaltiesTaken - b.stats.penaltiesTaken
      }
      return b.stats.shieldsUsed - a.stats.shieldsUsed
    })
    const dodger = dodgerPool.find((p) => !usedForSpotlight.has(p.id)) ?? dodgerPool[0]
    if (dodger) {
      awards.push({
        id: 'dodger',
        emoji: '🛡️',
        title: 'Bậc Thầy Né Đạn',
        subtitle:
          dodger.stats.shieldsUsed > 0
            ? `Khéo léo lật kèo né phạt (${dodger.stats.shieldsUsed} lần dùng khiên)`
            : 'Tỉnh táo vượt bão an toàn nhất bàn',
        player: dodger,
        metricLabel: `${dodger.stats.penaltiesTaken} lần phạt`,
      })
    }
  }

  // 4. Tâm Điểm Bàn Tiệc (nhiều reaction / phiếu phạt nhất)
  const spotlightScore = (p: Player) => p.stats.reactionsReceived + p.stats.votesAgainstReceived
  const sortedSpotlight = [...allPlayers].sort((a, b) => spotlightScore(b) - spotlightScore(a))
  const topSpotlight = sortedSpotlight.find((p) => spotlightScore(p) > 0)
  if (topSpotlight) {
    awards.push({
      id: 'spotlight',
      emoji: '🤡',
      title: 'Tâm Điểm Bàn Tiệc',
      subtitle: 'Mọi ánh nhìn và tràng cười đều đổ dồn về đây',
      player: topSpotlight,
      metricLabel: `${spotlightScore(topSpotlight)} tương tác`,
    })
  }

  // 5. Rút Lui Chiến Thuật (nếu có người rời bàn sớm)
  const quitters = allPlayers.filter((p) => p.status === 'quit')
  for (const quitter of quitters) {
    awards.push({
      id: 'quitter',
      emoji: '🏃',
      title: 'Rút Lui Chiến Thuật',
      subtitle: 'Chuồn êm trước khi bàn tiệc kịp bùng nổ',
      player: quitter,
      metricLabel: `${quitter.stats.penaltiesTaken} phạt trước khi rút`,
    })
  }

  return awards
}
