import { defineStore } from 'pinia'
import type { Card, Player } from '~~/shared/types/game'
import {
  type EndGameAward,
  type GameState,
  type LocalGameConfig,
  type ResolvedCardView,
  addActiveRule,
  addLatePlayer,
  advanceTurn,
  applyFunctionCardEffect,
  applyPenalties,
  computeEndGameAwards,
  consumePlayerShield,
  createInitialGameState,
  createPlayerEntity,
  flipCurrentCard,
  getActiveOrderedPlayers,
  getLinkedPenaltyUids,
  getNextTurnUid,
  getOrderedPlayers,
  getShieldHoldersFromTargets,
  injectHotCard,
  markTaskCompleted,
  quitPlayer,
  recordVoteOutcome,
  resolveCurrentCard,
  togglePausePlayer,
  updatePlayerDrinkPreference,
} from '~/composables/useGameEngine'
import { resolvePlayerPenalty } from '~/data/penalties'
import { clientLocalStorage, useUserLocalStore } from '~/stores/userLocalStore'

export interface PendingShieldPrompt {
  holderUid: string
  /** Direct penalty targets still in play (shield users removed). */
  targetUids: string[]
  /** Players who spent a shield this turn: excluded from direct and Cạ cứng penalties. */
  exemptUids: string[]
  /** Holders already asked, so nobody is prompted twice. */
  askedUids: string[]
}

/** Marks rules/pairs created by `next` (vs `prev`) so this turn's advanceTurn does not count them down. */
function withFreshEffects(prev: GameState, next: GameState): GameState {
  const known = new Set([...prev.activeRules, ...prev.linkedPairs].map((e) => e.id))
  const fresh = [...next.activeRules, ...next.linkedPairs]
    .map((e) => e.id)
    .filter((id) => !known.has(id))
  if (fresh.length === 0) return next
  return { ...next, freshEffectIds: [...(next.freshEffectIds ?? []), ...fresh] }
}

export interface PenaltyNoticeLine {
  uid: string
  name: string
  avatar: string
  icon: string
  text: string
  isLinked: boolean
}

export interface PendingPenaltyNotice {
  lines: PenaltyNoticeLine[]
}

export const useGameStore = defineStore('game', {
  state: () => ({
    game: null as GameState | null,
    isProcessing: false,
    showInterstitial: true,
    pendingShieldPrompt: null as PendingShieldPrompt | null,
    pendingMatePicker: false,
    pendingKingRuleModal: false,
    pendingGroupPicker: false,
    lastPenaltyNotice: null as PendingPenaltyNotice | null,
    lastReversedAt: 0,
    lastKingsCupExplosionAt: 0,
  }),

  getters: {
    isPlaying: (state) => state.game?.status === 'playing',
    isFinished: (state) => state.game?.status === 'finished',
    orderedPlayers: (state): Player[] => (state.game ? getOrderedPlayers(state.game) : []),
    activePlayers: (state): Player[] => (state.game ? getActiveOrderedPlayers(state.game) : []),
    currentPlayer: (state): Player | null => {
      if (!state.game) return null
      return state.game.playersMap[state.game.currentTurnUid] ?? null
    },
    nextPlayer: (state): Player | null => {
      if (!state.game) return null
      const nextUid = getNextTurnUid(state.game)
      return state.game.playersMap[nextUid] ?? null
    },
    resolvedCard: (state): ResolvedCardView | null =>
      state.game ? resolveCurrentCard(state.game) : null,
    progressText: (state): string => {
      if (!state.game) return '0 / 0'
      const current = Math.min(state.game.currentCardIndex + 1, state.game.deck.length)
      return `${current} / ${state.game.deck.length}`
    },
    awards: (state): EndGameAward[] => (state.game ? computeEndGameAwards(state.game) : []),
  },

  actions: {
    async runLockedAction<T>(fn: () => Promise<T> | T): Promise<T | undefined> {
      if (this.isProcessing) return undefined
      this.isProcessing = true
      try {
        return await fn()
      } finally {
        this.isProcessing = false
      }
    },

    startLocalGame(params: {
      config: LocalGameConfig
      players: readonly Player[]
      deckSeed?: number
      customCards?: readonly Card[]
      aiCards?: readonly Card[]
    }) {
      const userStore = useUserLocalStore()
      const seed = params.deckSeed ?? Math.floor(Math.random() * 2_000_000_000) + 1
      this.game = createInitialGameState({
        config: params.config,
        players: params.players,
        deckSeed: seed,
        excludedCardIds: userStore.playedCardIds,
        customCards: params.customCards,
        aiCards: params.aiCards,
      })
      this.showInterstitial = params.config.turnInterstitialEnabled ?? true
      this.pendingShieldPrompt = null
      this.pendingMatePicker = false
      this.pendingKingRuleModal = false
      this.pendingGroupPicker = false
      this.lastPenaltyNotice = null
      this.isProcessing = false
    },

    dismissInterstitial() {
      this.showInterstitial = false
      this.lastPenaltyNotice = null
    },

    flipCard() {
      if (!this.game || this.isProcessing || this.game.isCardFlipped) return
      this.isProcessing = true
      this.lastPenaltyNotice = null
      try {
        const prevKings = this.game.kingsCupDrawnKings
        const nextGame = flipCurrentCard(this.game)
        this.game = nextGame

        if (nextGame.kingsCupDrawnKings === 4 && prevKings < 4) {
          this.lastKingsCupExplosionAt = Date.now()
        }

        const resolved = resolveCurrentCard(nextGame)
        if (resolved) {
          const userStore = useUserLocalStore()
          userStore.recordPlayedCards([resolved.card.id])

          if (resolved.card.type === 'global_rule' && resolved.card.rank !== 'J') {
            this.game = withFreshEffects(nextGame, addActiveRule(nextGame, {
              cardId: resolved.card.id,
              title: resolved.resolvedTitle,
              text: resolved.resolvedContent,
              authorName: this.currentPlayer?.name,
              durationTurns: resolved.card.durationTurns ?? 4,
            }))
          } else if (resolved.card.type === 'function') {
            if (resolved.card.functionEffect === 'shield') {
              this.game = applyFunctionCardEffect(nextGame, resolved.card)
            } else if (resolved.card.functionEffect === 'reverse') {
              this.game = applyFunctionCardEffect(nextGame, resolved.card)
              this.lastReversedAt = Date.now()
            }
          }
        }
      } finally {
        this.isProcessing = false
      }
    },

    completeCurrentCardSuccess() {
      if (!this.game || this.isProcessing || !this.game.isCardFlipped) return
      const resolved = resolveCurrentCard(this.game)
      if (!resolved) return

      // Special interactive prompts before advancing turn
      if (resolved.card.functionEffect === 'soulmate' || resolved.card.kingsCupAction === 'mate') {
        this.pendingMatePicker = true
        return
      }
      if (resolved.card.kingsCupAction === 'new_rule') {
        this.pendingKingRuleModal = true
        return
      }
      if (resolved.card.type === 'group' || resolved.card.type === 'duel' || resolved.card.kingsCupAction === 'pick_one') {
        this.pendingGroupPicker = true
        return
      }

      this.isProcessing = true
      try {
        // Only a real truth/dare counts for "Liều Ăn Nhiều"; read-only rules, function cards, K 1–3 do not
        const card = resolved.card
        const isRealTask = (card.type === 'truth' || card.type === 'dare') && !card.kingsCupAction
        this.finishTurnInternal(
          isRealTask ? markTaskCompleted(this.game, this.game.currentTurnUid) : this.game,
        )
      } finally {
        this.isProcessing = false
      }
    },

    triggerPenaltyOnTargets(targetUids: readonly string[]) {
      if (!this.game || targetUids.length === 0) return
      this.askNextShieldOrCommit([...new Set(targetUids)], [], [])
    },

    // Asks every shield holder about to be hit (direct targets and Cạ cứng buddies), one at a time
    askNextShieldOrCommit(targetUids: string[], exemptUids: string[], askedUids: string[]) {
      if (!this.game) return
      const linked = getLinkedPenaltyUids(this.game, targetUids, exemptUids)
      const candidates = [...targetUids, ...linked].filter((uid) => !askedUids.includes(uid))
      const holder = getShieldHoldersFromTargets(this.game, candidates)[0]
      if (holder) {
        this.pendingShieldPrompt = {
          holderUid: holder.id,
          targetUids,
          exemptUids,
          askedUids: [...askedUids, holder.id],
        }
        return
      }
      this.pendingShieldPrompt = null
      this.commitPenaltiesAndAdvance(targetUids, exemptUids)
    },

    resolveShieldDecision(useShield: boolean) {
      if (!this.game || !this.pendingShieldPrompt) return
      const prompt = this.pendingShieldPrompt
      let { targetUids, exemptUids } = prompt
      if (useShield) {
        this.game = consumePlayerShield(this.game, prompt.holderUid)
        targetUids = targetUids.filter((uid) => uid !== prompt.holderUid)
        exemptUids = [...exemptUids, prompt.holderUid]
      }
      this.askNextShieldOrCommit(targetUids, exemptUids, prompt.askedUids)
    },

    commitPenaltiesAndAdvance(targetUids: readonly string[], exemptUids: readonly string[] = []) {
      if (!this.game) return
      this.isProcessing = true
      try {
        if (targetUids.length > 0) {
          const card = resolveCurrentCard(this.game)?.card
          const result = applyPenalties(this.game, targetUids, exemptUids)
          const { defaultPenalty } = result.state.config
          // Same weight/seed as PlayingCard so the notice matches the penalty shown on the card
          const toLine = (uid: string, isLinked: boolean): PenaltyNoticeLine[] => {
            const player = result.state.playersMap[uid]
            if (!player) return []
            const penalty = resolvePlayerPenalty(
              player,
              defaultPenalty,
              card?.penaltyWeight ?? 2,
              card?.id.length ?? 0,
            )
            return [
              { uid, name: player.name, avatar: player.avatar, icon: penalty.icon, text: penalty.text, isLinked },
            ]
          }
          this.game = result.state
          this.lastPenaltyNotice = {
            lines: [
              ...result.penalizedUids.flatMap((uid) => toLine(uid, false)),
              ...result.linkedPenalizedUids.flatMap((uid) => toLine(uid, true)),
            ],
          }
        } else {
          this.lastPenaltyNotice = null
        }
        this.finishTurnInternal(this.game)
      } finally {
        this.isProcessing = false
      }
    },

    resolveLocalVote(votes: Record<string, 'pass' | 'fail'>): 'pass' | 'fail' | undefined {
      if (!this.game || this.isProcessing || !this.game.isCardFlipped) return undefined
      const targetUid = this.game.currentTurnUid
      const outcome = recordVoteOutcome(this.game, targetUid, votes)
      this.game = outcome.state
      if (outcome.result === 'fail') {
        this.triggerPenaltyOnTargets([targetUid])
      } else {
        this.finishTurnInternal(markTaskCompleted(this.game, targetUid))
      }
      return outcome.result
    },

    confirmMateSelection(mateUid: string) {
      if (!this.game) return
      const resolved = resolveCurrentCard(this.game)
      if (resolved) {
        this.game = withFreshEffects(
          this.game,
          applyFunctionCardEffect(this.game, resolved.card, mateUid),
        )
      }
      this.pendingMatePicker = false
      this.finishTurnInternal(this.game)
    },

    confirmKingRule(title: string, text: string) {
      if (!this.game) return
      const resolved = resolveCurrentCard(this.game)
      this.game = withFreshEffects(
        this.game,
        addActiveRule(this.game, {
          cardId: resolved?.card.id ?? 'kc-J',
          title: title || 'Luật Vua',
          text,
          authorName: this.currentPlayer?.name,
          durationTurns: 5,
        }),
      )
      this.pendingKingRuleModal = false
      this.finishTurnInternal(this.game)
    },

    confirmGroupPenalty(loserUids: readonly string[]) {
      this.pendingGroupPicker = false
      if (loserUids.length === 0) {
        if (this.game) this.finishTurnInternal(this.game)
        return
      }
      this.triggerPenaltyOnTargets(loserUids)
    },

    finishTurnInternal(nextGame: GameState) {
      const advanced = advanceTurn(nextGame)
      this.game = advanced
      this.pendingGroupPicker = false
      this.pendingMatePicker = false
      this.pendingKingRuleModal = false
      if (advanced.status === 'playing' && advanced.config.turnInterstitialEnabled !== false) {
        this.showInterstitial = true
      }
    },

    addPlayerMidGame(input: Pick<Player, 'name' | 'avatar' | 'gender' | 'isNonAlcohol' | 'customPenaltyText'>) {
      if (!this.game) return
      this.game = addLatePlayer(this.game, createPlayerEntity(input))
    },

    // Pause/quit can move the turn (and spend a revealed card): drop prompts tied to the old turn
    applyRosterChange(next: GameState) {
      if (!this.game) return
      const turnMoved =
        next.currentTurnUid !== this.game.currentTurnUid ||
        next.currentCardIndex !== this.game.currentCardIndex
      this.game = next
      if (!turnMoved) return
      this.pendingShieldPrompt = null
      this.pendingGroupPicker = false
      this.pendingMatePicker = false
      this.pendingKingRuleModal = false
      if (next.status === 'playing' && next.config.turnInterstitialEnabled !== false) {
        this.showInterstitial = true
      }
    },

    togglePauseMidGame(uid: string) {
      if (!this.game) return
      this.applyRosterChange(togglePausePlayer(this.game, uid))
    },

    quitMidGame(uid: string) {
      if (!this.game) return
      this.applyRosterChange(quitPlayer(this.game, uid))
    },

    setPlayerDrinkMode(uid: string, isNonAlcohol: boolean, customPenaltyText?: string) {
      if (!this.game) return
      this.game = updatePlayerDrinkPreference(this.game, uid, isNonAlcohol, customPenaltyText)
    },

    pushHotAiCard(card: Card) {
      if (!this.game) return
      this.game = injectHotCard(this.game, card)
    },

    endGameEarly() {
      if (!this.game) return
      this.game = {
        ...this.game,
        status: 'finished',
      }
    },

    resetGame() {
      this.game = null
      this.isProcessing = false
      this.pendingShieldPrompt = null
      this.pendingMatePicker = false
      this.pendingKingRuleModal = false
      this.pendingGroupPicker = false
      this.lastPenaltyNotice = null
    },
  },

  persist: {
    key: 'latkeo-game-v1',
    storage: clientLocalStorage,
    pick: ['game', 'showInterstitial', 'lastPenaltyNotice', 'pendingShieldPrompt'],
  },
})
