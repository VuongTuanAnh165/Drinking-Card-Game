import { defineStore } from 'pinia'
import { createId } from '~/utils/createId'
import type {
  CardRank,
  CustomDeck,
  KingsCupRuleConfig,
  Player,
} from '~~/shared/types/game'

export interface SavedPlayerProfile {
  id: string
  name: string
  avatar: string
  gender?: 'male' | 'female' | 'other'
  isNonAlcohol: boolean
  customPenaltyText?: string
  /** Mood chips only: the secret note is never written to this device. */
  personaTags?: string[]
}

export interface SavedFriendGroup {
  id: string
  name: string
  players: Array<Omit<SavedPlayerProfile, 'id'>>
  updatedAt: number
}

export interface AudioPrefs {
  sfxEnabled: boolean
  bgmEnabled: boolean
  hapticsEnabled: boolean
  ttsAutoRead?: boolean
  ttsPreferCloud?: boolean
}

const MAX_PLAYED_HISTORY = 240
const MAX_SAVED_GROUPS = 8

export const clientLocalStorage =
  typeof window !== 'undefined'
    ? window.localStorage
    : {
        getItem: () => null,
        setItem: () => {},
        removeItem: () => {},
      }

export const useUserLocalStore = defineStore('userLocal', {
  state: () => ({
    profile: {
      id: '',
      name: '',
      avatar: '🍻',
      gender: undefined as Player['gender'],
      isNonAlcohol: false,
      customPenaltyText: '',
    } as SavedPlayerProfile,
    savedGroups: [] as SavedFriendGroup[],
    playedCardIds: [] as string[],
    customDecks: [] as CustomDeck[],
    kingsCupCustomRules: {} as Partial<
      Record<CardRank, Pick<KingsCupRuleConfig, 'title' | 'content'>>
    >,
    audioPrefs: {
      sfxEnabled: true,
      bgmEnabled: false,
      hapticsEnabled: true,
      ttsAutoRead: false,
      ttsPreferCloud: false,
    } as AudioPrefs,
    ageVerified: false,
  }),

  actions: {
    ensureProfileId(): string {
      if (!this.profile.id) {
        this.profile.id = createId()
      }
      return this.profile.id
    },

    updateProfile(partial: Partial<SavedPlayerProfile>) {
      this.ensureProfileId()
      this.profile = {
        ...this.profile,
        ...partial,
      }
    },

    recordPlayedCards(cardIds: readonly string[]) {
      const merged = [...cardIds, ...this.playedCardIds]
      const unique: string[] = []
      const seen = new Set<string>()
      for (const id of merged) {
        if (!seen.has(id)) {
          seen.add(id)
          unique.push(id)
          if (unique.length >= MAX_PLAYED_HISTORY) break
        }
      }
      this.playedCardIds = unique
    },

    resetPlayedHistory() {
      this.playedCardIds = []
    },

    saveFriendGroup(name: string, players: Array<Omit<SavedPlayerProfile, 'id'>>) {
      const cleanName = name.trim() || `Hội bàn ${new Date().toLocaleDateString('vi-VN')}`
      if (players.length === 0) return

      const existingIdx = this.savedGroups.findIndex(
        (g) => g.name.toLowerCase() === cleanName.toLowerCase(),
      )
      const entry: SavedFriendGroup = {
        id: existingIdx >= 0 ? this.savedGroups[existingIdx]!.id : createId(),
        name: cleanName,
        players: players.map((p) => ({
          name: p.name.trim(),
          avatar: p.avatar,
          gender: p.gender,
          isNonAlcohol: p.isNonAlcohol,
          customPenaltyText: p.customPenaltyText?.trim() || undefined,
          personaTags: p.personaTags,
        })),
        updatedAt: Date.now(),
      }

      if (existingIdx >= 0) {
        this.savedGroups.splice(existingIdx, 1)
      }
      this.savedGroups = [entry, ...this.savedGroups].slice(0, MAX_SAVED_GROUPS)
    },

    deleteFriendGroup(groupId: string) {
      this.savedGroups = this.savedGroups.filter((g) => g.id !== groupId)
    },

    saveCustomDeck(deck: CustomDeck) {
      const idx = this.customDecks.findIndex((d) => d.id === deck.id)
      if (idx >= 0) {
        this.customDecks[idx] = deck
      } else {
        this.customDecks = [deck, ...this.customDecks]
      }
    },

    deleteCustomDeck(deckId: string) {
      this.customDecks = this.customDecks.filter((d) => d.id !== deckId)
    },

    setDeckShareCode(deckId: string, shareCode: string) {
      const target = this.customDecks.find((d) => d.id === deckId)
      if (target) {
        target.shareCode = shareCode
      }
    },

    updateKingsCupRule(rank: CardRank, title: string, content: string) {
      this.kingsCupCustomRules = {
        ...this.kingsCupCustomRules,
        [rank]: {
          title: title.trim(),
          content: content.trim(),
        },
      }
    },

    resetKingsCupRules() {
      this.kingsCupCustomRules = {}
    },

    setAudioPrefs(partial: Partial<AudioPrefs>) {
      this.audioPrefs = {
        ...this.audioPrefs,
        ...partial,
      }
    },

    confirmAge18Plus() {
      this.ageVerified = true
    },
  },

  persist: {
    key: 'latkeo-user-local-v1',
    storage: clientLocalStorage,
  },
})
