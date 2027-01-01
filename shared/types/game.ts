import type { CallProvider } from './call'

export type TableType = 'deck' | 'kings_cup'
export type DeckFilter = 'classic' | 'truth_or_drink' | 'do_or_drink'
export type VibeLevel = 'chill' | 'party' | 'couple' | 'spicy_18'
export type PenaltyType = 'alcohol_25' | 'alcohol_50' | 'alcohol_100' | 'non_alcohol' | 'dare_penalty'
export type CardType = 'truth' | 'dare' | 'function' | 'global_rule' | 'group' | 'duel' | 'time_bomb'
export type FunctionEffect = 'shield' | 'reverse' | 'soulmate'
export type CardSuit = 'spades' | 'hearts' | 'diamonds' | 'clubs'
export type CardRank = 'A' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '10' | 'J' | 'Q' | 'K'
export type KingsCupAction =
  | 'everyone'
  | 'pick_one'
  | 'self'
  | 'guys'
  | 'girls'
  | 'mate'
  | 'new_rule'
  | 'question_master'
  | 'king_cup'

export const PERSONA_PRESETS = [
  '💔 Mới chia tay',
  '💘 Đang mập mờ',
  '❤️ Đã có chủ',
  '💸 Cháy túi',
  '😈 Mỏ hỗn cà khịa',
  '🍺 Cao thủ không say',
  '🤫 Đang giấu bí mật',
  '💼 Nạn nhân deadline',
] as const

export interface KingsCupRuleConfig {
  rank: CardRank
  title: string
  content: string
  action: KingsCupAction
}

export interface Card {
  id: string
  type: CardType
  vibe: VibeLevel
  intensity: 1 | 2 | 3
  title: string
  content: string
  penaltyWeight?: 1 | 2 | 3
  requiresVote?: boolean
  timerSeconds?: number
  durationTurns?: number
  functionEffect?: FunctionEffect
  isAiGenerated?: boolean
  /** Minimum table size needed for the card mechanic (e.g. 3 for crowd votes or reverse). */
  minPlayers?: number
  /** True when the challenge requires physical contact or sharing one physical room/device. */
  inPersonOnly?: boolean
  suit?: CardSuit
  rank?: CardRank
  kingsCupAction?: KingsCupAction
}

export interface CustomDeck {
  id: string
  shareCode?: string
  /** When the share code was created; the code lives 30 days. */
  sharedAt?: number
  /** deckContentHash at share time, to warn when the deck was edited after sharing. */
  sharedHash?: string
  name: string
  description: string
  vibe: VibeLevel
  cards: Card[]
  createdAt: number
}

export interface SharedDeckDoc {
  code: string
  name: string
  description: string
  vibe: VibeLevel
  authorName: string
  cards: Card[]
  createdAt: number
  expiresAt: Date
}

export interface Player {
  id: string
  name: string
  avatar: string
  gender?: 'male' | 'female' | 'other'
  isNonAlcohol: boolean
  customPenaltyText?: string
  /** Quick mood/relationship chips chosen on entry for the AI Scenario Director. */
  personaTags?: string[]
  /** Private intel or confession submitted for the AI Director (hidden from other players in lobby). */
  secretNote?: string
  status: 'active' | 'paused' | 'quit'
  isOnline: boolean
  joinedAt: number
  shields: number
  stats: {
    penaltiesTaken: number
    tasksCompleted: number
    shieldsUsed: number
    votesAgainstReceived: number
    reactionsReceived: number
  }
}

export interface LinkedPair {
  id: string
  playerIds: [string, string]
  remainingTurns: number
}

export interface ActiveRule {
  id: string
  cardId: string
  title: string
  text: string
  authorName?: string
  remainingTurns: number
}

export interface VoteSession {
  voteId: string
  cardId: string
  targetPlayerId: string
  durationMs: number
  votes: Record<string, 'pass' | 'fail'>
}

/** `startedAt` is the starting device's Date.now(): late joiners / F5 derive the time left from it. */
export interface ActiveTimer {
  id: string
  seconds: number
  startedByUid: string
  startedAt: number
}

export interface GameRoom {
  id: string
  hostId: string
  hasScreenAudio: boolean
  status: 'lobby' | 'playing' | 'finished'
  config: {
    tableType: TableType
    deckFilter: DeckFilter
    vibe: VibeLevel
    deckSize: 25 | 40 | 60
    defaultPenalty: PenaltyType
    kingsCupCustomRules?: Partial<Record<CardRank, Pick<KingsCupRuleConfig, 'title' | 'content'>>>
    useCustomDeckOnly?: boolean
    enableVideoCall?: boolean
    scenarioBrief?: string
    aiDirectorOnly?: boolean
  }
  callProvider?: CallProvider
  callFallbackReason?: string | null
  playersMap: Record<string, Player>
  playerOrder: string[]
  turnDirection: 1 | -1
  deckSeed: number
  excludedCardIds: string[]
  aiCards: Card[]
  customCards: Card[]
  hotCardsQueue: Card[]
  currentTurnUid: string
  currentCardIndex: number
  isCardFlipped: boolean
  activeTimer: ActiveTimer | null
  activeVote: VoteSession | null
  activeRules: ActiveRule[]
  linkedPairs: LinkedPair[]
  kingsCupDrawnKings: number
  // Engine bookkeeping persisted so every device replays useGameEngine.advanceTurn identically
  lastTurnPlayedHotCard: boolean
  freshEffectIds: string[]
  lastReaction: { id: string; emoji: string; senderName: string } | null
  turnUpdatedAt: number
  updatedAt: number
  expiresAt: Date
}
