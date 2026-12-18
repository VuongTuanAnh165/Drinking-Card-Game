import { describe, expect, it } from 'vitest'
import {
  ALL_STATIC_CARDS,
  CHILL_CARDS,
  COUPLE_CARDS,
  DECKS_BY_VIBE,
  DEFAULT_KINGS_CUP_RULES,
  JACK_SUGGESTED_RULES,
  PARTY_CARDS,
  SPICY_18_CARDS,
  SUIT_LABELS,
  buildKingsCupDeck,
  getDeckForConfig,
} from '~/data/decks'
import { PENALTY_PRESETS, resolvePlayerPenalty } from '~/data/penalties'
import {
  ALLOWED_CARD_TAGS,
  CardSchema,
  containsProfanityOrExplicit,
} from '~~/shared/schemas/gameSchemas'
import type { CardRank, CardSuit, CardType, Player, VibeLevel } from '~~/shared/types/game'

const ALL_CARD_TYPES: CardType[] = [
  'truth',
  'dare',
  'function',
  'global_rule',
  'group',
  'duel',
  'time_bomb',
]

const ALL_VIBES: VibeLevel[] = ['chill', 'party', 'couple', 'spicy_18']

const ALL_RANKS: CardRank[] = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K']
const ALL_SUITS: CardSuit[] = ['spades', 'hearts', 'diamonds', 'clubs']

const ALLOWED_TAG_SET = new Set<string>(ALLOWED_CARD_TAGS)

function extractRawTags(text: string): string[] {
  const tags: string[] = []
  const regex = /\{([^{}]*)\}/g
  let match = regex.exec(text)
  while (match !== null) {
    tags.push(match[1] ?? '')
    match = regex.exec(text)
  }
  return tags
}

describe('deckContent & penalties integrity', () => {
  it('đạt tối thiểu >= 320 lá bài gốc và đủ chỉ tiêu từng Vibe', () => {
    expect(ALL_STATIC_CARDS.length).toBeGreaterThanOrEqual(320)
    expect(CHILL_CARDS.length).toBeGreaterThanOrEqual(80)
    expect(PARTY_CARDS.length).toBeGreaterThanOrEqual(90)
    expect(COUPLE_CARDS.length).toBeGreaterThanOrEqual(75)
    expect(SPICY_18_CARDS.length).toBeGreaterThanOrEqual(75)
  })

  it('không trùng lặp ID và không trùng lặp nội dung content sau chuẩn hóa', () => {
    const seenIds = new Set<string>()
    const seenContents = new Set<string>()

    for (const card of ALL_STATIC_CARDS) {
      expect(seenIds.has(card.id), `Trùng ID thẻ: ${card.id}`).toBe(false)
      seenIds.add(card.id)

      const normalizedContent = card.content.normalize('NFC').trim().toLowerCase()
      expect(
        seenContents.has(normalizedContent),
        `Trùng nội dung tại thẻ ${card.id}: "${card.content}"`,
      ).toBe(false)
      seenContents.add(normalizedContent)
    }
  })

  it('mỗi thẻ đều pass CardSchema, đúng cú pháp tag {...} và không chứa từ ngữ phản cảm', () => {
    for (const card of ALL_STATIC_CARDS) {
      const parsed = CardSchema.safeParse(card)
      expect(
        parsed.success,
        `Thẻ ${card.id} lỗi schema: ${parsed.success ? '' : JSON.stringify(parsed.error.issues)}`,
      ).toBe(true)

      expect(containsProfanityOrExplicit(card.title), `Tiêu đề nhạy cảm ở ${card.id}`).toBe(false)
      expect(containsProfanityOrExplicit(card.content), `Nội dung nhạy cảm ở ${card.id}`).toBe(
        false,
      )

      for (const rawTag of [...extractRawTags(card.title), ...extractRawTags(card.content)]) {
        expect(
          ALLOWED_TAG_SET.has(rawTag),
          `Tag không hợp lệ "{${rawTag}}" ở thẻ ${card.id}`,
        ).toBe(true)
      }
    }
  })

  it.each(ALL_VIBES)(
    'Vibe "%s" có đủ cả 7 loại thẻ và đủ quota intensity (1>=12, 2>=30, 3>=18) cho bàn 60 lá',
    (vibe) => {
      const cards = DECKS_BY_VIBE[vibe]
      expect(cards.every((c) => c.vibe === vibe)).toBe(true)

      const presentTypes = new Set(cards.map((c) => c.type))
      for (const cardType of ALL_CARD_TYPES) {
        expect(presentTypes.has(cardType), `Vibe ${vibe} thiếu loại thẻ ${cardType}`).toBe(true)
      }

      const lv1Count = cards.filter((c) => c.intensity === 1).length
      const lv2Count = cards.filter((c) => c.intensity === 2).length
      const lv3Count = cards.filter((c) => c.intensity === 3).length

      expect(lv1Count, `Vibe ${vibe} thiếu Lv1 (${lv1Count}/12)`).toBeGreaterThanOrEqual(12)
      expect(lv2Count, `Vibe ${vibe} thiếu Lv2 (${lv2Count}/30)`).toBeGreaterThanOrEqual(30)
      expect(lv3Count, `Vibe ${vibe} thiếu Lv3 (${lv3Count}/18)`).toBeGreaterThanOrEqual(18)
    },
  )

  it('getDeckForConfig lọc chính xác theo classic, truth_or_drink và do_or_drink', () => {
    const classic = getDeckForConfig('chill', 'classic')
    expect(classic).toHaveLength(CHILL_CARDS.length)

    const truthFocused = getDeckForConfig('party', 'truth_or_drink')
    expect(truthFocused.length).toBeGreaterThan(0)
    expect(
      truthFocused.every((c) => ['truth', 'group', 'function', 'global_rule'].includes(c.type)),
    ).toBe(true)

    const dareFocused = getDeckForConfig('spicy_18', 'do_or_drink')
    expect(dareFocused.length).toBeGreaterThan(0)
    expect(
      dareFocused.every((c) => ['dare', 'duel', 'time_bomb', 'group', 'function'].includes(c.type)),
    ).toBe(true)
  })

  describe("King's Cup 52 lá & Luật 13 lá", () => {
    it('DEFAULT_KINGS_CUP_RULES đủ 13 rank A..K và JACK_SUGGESTED_RULES >= 10', () => {
      expect(DEFAULT_KINGS_CUP_RULES).toHaveLength(13)
      const ranks = DEFAULT_KINGS_CUP_RULES.map((r) => r.rank)
      for (const rank of ALL_RANKS) {
        expect(ranks).toContain(rank)
      }
      expect(JACK_SUGGESTED_RULES.length).toBeGreaterThanOrEqual(10)
      for (const suit of ALL_SUITS) {
        expect(SUIT_LABELS[suit]).toBeDefined()
      }
    })

    it('buildKingsCupDeck sinh đủ 52 lá (13 rank x 4 chất) và áp dụng custom rule override', () => {
      const defaultDeck = buildKingsCupDeck()
      expect(defaultDeck).toHaveLength(52)

      const ids = new Set(defaultDeck.map((c) => c.id))
      expect(ids.size).toBe(52)

      for (const rank of ALL_RANKS) {
        for (const suit of ALL_SUITS) {
          expect(
            defaultDeck.some((c) => c.rank === rank && c.suit === suit),
            `Thiếu lá ${rank}-${suit}`,
          ).toBe(true)
        }
      }

      const customDeck = buildKingsCupDeck({
        K: {
          title: 'Cốc Vua Siêu Cấp',
          content: '{player} uống trọn ly đặc biệt và chọn 1 người hát chung!',
        },
      })
      const kings = customDeck.filter((c) => c.rank === 'K')
      expect(kings).toHaveLength(4)
      for (const king of kings) {
        expect(king.title).toBe('Cốc Vua Siêu Cấp')
        expect(king.content).toBe('{player} uống trọn ly đặc biệt và chọn 1 người hát chung!')
      }
    })
  })

  describe('PENALTY_PRESETS & resolvePlayerPenalty', () => {
    it('PENALTY_PRESETS có >= 45 biến thể và không trùng ID hay shortText', () => {
      expect(PENALTY_PRESETS.length).toBeGreaterThanOrEqual(45)

      const ids = new Set<string>()
      const texts = new Set<string>()

      for (const preset of PENALTY_PRESETS) {
        expect(ids.has(preset.id), `Trùng penalty ID: ${preset.id}`).toBe(false)
        ids.add(preset.id)

        const normalized = preset.shortText.normalize('NFC').trim().toLowerCase()
        expect(texts.has(normalized), `Trùng penalty shortText: ${preset.shortText}`).toBe(false)
        texts.add(normalized)
      }
    })

    it('resolvePlayerPenalty xử lý đúng 2 tầng Có cồn / Không cồn và customPenaltyText', () => {
      const alcoholPlayer: Pick<Player, 'isNonAlcohol' | 'customPenaltyText'> = {
        isNonAlcohol: false,
      }
      const resAlcohol = resolvePlayerPenalty(alcoholPlayer, 'alcohol_50', 2, 0)
      expect(resAlcohol.isNonAlcohol).toBe(false)
      expect(resAlcohol.icon).toBe('🍻')
      expect(resAlcohol.text.length).toBeGreaterThan(3)

      const nonAlcoholPresetPlayer: Pick<Player, 'isNonAlcohol' | 'customPenaltyText'> = {
        isNonAlcohol: true,
      }
      const resNonAlc = resolvePlayerPenalty(nonAlcoholPresetPlayer, 'alcohol_100', 2, 1)
      expect(resNonAlc.isNonAlcohol).toBe(true)
      expect(['🥤', '🏋️']).toContain(resNonAlc.icon)
      expect(resNonAlc.text.length).toBeGreaterThan(3)

      const customDrinkPlayer: Pick<Player, 'isNonAlcohol' | 'customPenaltyText'> = {
        isNonAlcohol: true,
        customPenaltyText: 'Uống 1 ngụm trà đá mát lạnh',
      }
      const resCustomDrink = resolvePlayerPenalty(customDrinkPlayer, 'alcohol_50', 1, 0)
      expect(resCustomDrink).toEqual({
        text: 'Uống 1 ngụm trà đá mát lạnh',
        icon: '🥤',
        isNonAlcohol: true,
      })

      const customExercisePlayer: Pick<Player, 'isNonAlcohol' | 'customPenaltyText'> = {
        isNonAlcohol: true,
        customPenaltyText: 'Squat 10 cái tại chỗ',
      }
      const resCustomExercise = resolvePlayerPenalty(customExercisePlayer, 'alcohol_50', 1, 0)
      expect(resCustomExercise).toEqual({
        text: 'Squat 10 cái tại chỗ',
        icon: '🏋️',
        isNonAlcohol: true,
      })
    })
  })
})
