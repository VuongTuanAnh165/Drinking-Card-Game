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
  flipCurrentCard,
  getActiveOrderedPlayers,
  getNextTurnUid,
  getOrderedPlayers,
  getShieldHoldersFromTargets,
  injectHotCard,
  markTaskCompleted,
  quitPlayer,
  resolveCurrentCard,
  togglePausePlayer,
  updatePlayerDrinkPreference,
} from '~/composables/useGameEngine'
import { useUserLocalStore } from '~/stores/userLocalStore'

export interface PendingShieldPrompt {
  holderUid: string
  remainingTargetUids: string[]
  allTargetUids: string[]
  approvedAfterShield: string[]
}

export interface PendingPenaltyNotice {
  penalizedNames: string[]
  linkedNames: string[]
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
    },

    flipCard() {
      if (!this.game || this.isProcessing || this.game.isCardFlipped) return
      this.isProcessing = true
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
            this.game = addActiveRule(nextGame, {
              cardId: resolved.card.id,
              title: resolved.resolvedTitle,
              text: resolved.resolvedContent,
              authorName: this.currentPlayer?.name,
              durationTurns: resolved.card.durationTurns ?? 4,
            })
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
        const currentUid = this.game.currentTurnUid
        const updated = markTaskCompleted(this.game, currentUid)
        this.finishTurnInternal(updated)
      } finally {
        this.isProcessing = false
      }
    },

    triggerPenaltyOnTargets(targetUids: readonly string[]) {
      if (!this.game || targetUids.length === 0) return
      const holders = getShieldHoldersFromTargets(this.game, targetUids)
      if (holders.length > 0) {
        const [firstHolder, ...restHolders] = holders
        this.pendingShieldPrompt = {
          holderUid: firstHolder!.id,
          remainingTargetUids: restHolders.map((h) => h.id),
          allTargetUids: [...targetUids],
          approvedAfterShield: [],
        }
        return
      }
      this.commitPenaltiesAndAdvance(targetUids)
    },

    resolveShieldDecision(useShield: boolean) {
      if (!this.game || !this.pendingShieldPrompt) return
      const prompt = this.pendingShieldPrompt
      let nextGame = this.game
      const filteredTargets = new Set(prompt.allTargetUids)

      if (useShield) {
        nextGame = consumePlayerShield(nextGame, prompt.holderUid)
        filteredTargets.delete(prompt.holderUid)
      }

      if (prompt.remainingTargetUids.length > 0) {
        const [nextHolder, ...rest] = prompt.remainingTargetUids
        this.game = nextGame
        this.pendingShieldPrompt = {
          holderUid: nextHolder!,
          remainingTargetUids: rest,
          allTargetUids: [...filteredTargets],
          approvedAfterShield: prompt.approvedAfterShield,
        }
        return
      }

      this.game = nextGame
      this.pendingShieldPrompt = null
      this.commitPenaltiesAndAdvance([...filteredTargets])
    },

    commitPenaltiesAndAdvance(targetUids: readonly string[]) {
      if (!this.game) return
      this.isProcessing = true
      try {
        if (targetUids.length > 0) {
          const result = applyPenalties(this.game, targetUids)
          this.game = result.state
          this.lastPenaltyNotice = {
            penalizedNames: result.penalizedUids
              .map((uid) => result.state.playersMap[uid]?.name)
              .filter((name): name is string => Boolean(name)),
            linkedNames: result.linkedPenalizedUids
              .map((uid) => result.state.playersMap[uid]?.name)
              .filter((name): name is string => Boolean(name)),
          }
        } else {
          this.lastPenaltyNotice = null
        }
        this.finishTurnInternal(this.game)
      } finally {
        this.isProcessing = false
      }
    },

    confirmMateSelection(mateUid: string) {
      if (!this.game) return
      const resolved = resolveCurrentCard(this.game)
      if (resolved) {
        this.game = applyFunctionCardEffect(this.game, resolved.card, mateUid)
      }
      this.pendingMatePicker = false
      this.finishTurnInternal(this.game)
    },

    confirmKingRule(title: string, text: string) {
      if (!this.game) return
      const resolved = resolveCurrentCard(this.game)
      this.game = addActiveRule(this.game, {
        cardId: resolved?.card.id ?? 'kc-J',
        title: title || 'Luật Vua',
        text,
        authorName: this.currentPlayer?.name,
        durationTurns: 5,
      })
      this.pendingKingRuleModal = false
      this.finishTurnInternal(this.game)
    },

    confirmGroupPenalty(loserUids: readonly string[]) {
      this.pendingGroupPicker = false
      if (loserUids.length === 0) {
        if (this.game) {
          this.finishTurnInternal(markTaskCompleted(this.game, this.game.currentTurnUid))
        }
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

    togglePauseMidGame(uid: string) {
      if (!this.game) return
      this.game = togglePausePlayer(this.game, uid)
    },

    quitMidGame(uid: string) {
      if (!this.game) return
      this.game = quitPlayer(this.game, uid)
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
})
