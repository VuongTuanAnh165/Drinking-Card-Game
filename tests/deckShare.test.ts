import { describe, expect, it } from 'vitest'
import { CustomDeckImportSchema, DeckShareInputSchema } from '~~/shared/schemas/gameSchemas'
import type { Card, CustomDeck } from '~~/shared/types/game'
import {
  MAX_SHARE_BYTES,
  SHARE_TTL_MS,
  buildSharedDeckDoc,
  deckContentHash,
  deckDisplayName,
  deckToExportJson,
  findDuplicateDeck,
  importedSharedHash,
  isShareActive,
  isShareCode,
  jsonByteSize,
  parseDeckFile,
  parseSharedDeckDoc,
  reassignCardIds,
} from '~~/shared/utils/deckShare'
import { generateRoomCode } from '~~/shared/utils/room'

const NOW = 1_800_000_000_000

const card = (i: number, over: Partial<Card> = {}): Card => ({
  id: `chill-${i}`,
  type: 'truth',
  vibe: 'party',
  intensity: 2,
  title: `Kèo số ${i}`,
  content: `{player} kể chuyện quê nhất với {nextPlayer} lần ${i} nhé!`,
  ...over,
})

const deck = (n: number, over: Partial<CustomDeck> = {}): CustomDeck => ({
  id: 'deck-1',
  name: 'Họp lớp 12A1',
  description: 'Hội cấp 3',
  vibe: 'party',
  cards: Array.from({ length: n }, (_, i) => card(i)),
  createdAt: NOW,
  ...over,
})

const fileOf = (value: unknown) => {
  const text = typeof value === 'string' ? value : JSON.stringify(value)
  return parseDeckFile(text, new TextEncoder().encode(text).length)
}

describe('Mã chia sẻ 6 ký tự', () => {
  it('sinh mã đúng bảng chữ, không có L/0/O/1/I', () => {
    for (let i = 0; i < 300; i++) {
      const code = generateRoomCode()
      expect(isShareCode(code)).toBe(true)
      expect(code).not.toMatch(/[L0O1I]/)
    }
  })

  it('từ chối mã sai bảng chữ hoặc sai độ dài', () => {
    for (const bad of ['ABCDEL', 'ABCDE0', 'ABCDEO', 'ABCDE1', 'ABCDEI', 'abcdef', 'ABCDE', 'ABCDEFG']) {
      expect(isShareCode(bad)).toBe(false)
    }
    expect(CustomDeckImportSchema.safeParse({ ...deck(1), shareCode: 'ABCDEL' }).success).toBe(false)
    expect(CustomDeckImportSchema.safeParse({ ...deck(1), shareCode: 'ABCDEF' }).success).toBe(true)
  })
})

describe('Nhập file .json (CustomDeckImportSchema)', () => {
  it('chấp nhận file xuất từ Studio (khứ hồi)', () => {
    const original = deck(5, { shareCode: 'XYZ234', sharedAt: NOW })
    const result = fileOf(deckToExportJson(original))
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.deck.cards).toHaveLength(5)
      expect(result.deck.shareCode).toBe('XYZ234')
    }
  })

  it('từ chối file hỏng, quá 60 lá, trường lạ và từ cấm bằng tiếng Việt', () => {
    expect(fileOf('{ không phải json')).toMatchObject({ ok: false, message: expect.stringContaining('JSON') })
    expect(fileOf(deck(61))).toMatchObject({ ok: false, message: expect.stringContaining('60 lá') })
    expect(fileOf({ ...deck(2), hacker: true })).toMatchObject({ ok: false })
    expect(fileOf({ ...deck(1), cards: [card(1, { content: 'Uống đi vcl nhanh lên' })] })).toMatchObject({
      ok: false,
      message: expect.stringContaining('Lá số 1'),
    })
    expect(fileOf({ ...deck(1), cards: [] })).toMatchObject({ ok: false, message: 'Bộ bài phải có ít nhất 1 lá.' })
    expect(parseDeckFile('{}', 500_000)).toMatchObject({ ok: false, message: expect.stringContaining('200KB') })
  })

  it('làm sạch tag lạ, giữ tag hợp lệ', () => {
    const result = fileOf({ ...deck(1), cards: [card(1, { content: '{Player} mời {hacker} và {random_player} uống <b>1 ly</b>' })] })
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.deck.cards[0]!.content).toBe('{player} mời và {randomPlayer} uống 1 ly')
  })
})

describe('Tài liệu shared_decks', () => {
  const input = () =>
    DeckShareInputSchema.parse({
      name: 'Họp lớp',
      description: '',
      vibe: 'party',
      authorName: 'Tuấn',
      cards: [{ ...card(1), evil: 'x', timerSeconds: undefined }, card(2)],
      turnstileToken: 'tok',
    })

  it('expiresAt +30 ngày, id thẻ được gán lại an toàn, bỏ trường lạ', () => {
    const doc = buildSharedDeckDoc({ code: 'ABC234', input: input(), now: NOW })
    expect(doc.expiresAt.getTime()).toBe(NOW + SHARE_TTL_MS)
    expect(doc.createdAt).toBe(NOW)
    expect(doc.cards.map((c) => c.id)).toEqual(['share-abc234-1', 'share-abc234-2'])
    expect(doc.cards[0]).not.toHaveProperty('evil')
    expect(Object.values(doc.cards[0]!)).not.toContain(undefined)
    expect('turnstileToken' in doc).toBe(false)
  })

  it('60 lá bình thường < 20KB; 60 lá dài tối đa vượt 20KB', () => {
    const normal = buildSharedDeckDoc({ code: 'ABC234', input: { ...input(), cards: deck(60).cards }, now: NOW })
    expect(jsonByteSize(normal)).toBeLessThan(MAX_SHARE_BYTES)
    const long = deck(60).cards.map((c) => ({ ...c, title: 'Đ'.repeat(60), content: 'Ừ'.repeat(250) }))
    expect(jsonByteSize(buildSharedDeckDoc({ code: 'ABC234', input: { ...input(), cards: long }, now: NOW }))).toBeGreaterThanOrEqual(MAX_SHARE_BYTES)
  })

  it('đọc doc từ client: Timestamp, hết hạn, không tồn tại, dữ liệu hỏng', () => {
    const doc = buildSharedDeckDoc({ code: 'ABC234', input: input(), now: NOW })
    const asFirestore = { ...doc, expiresAt: { seconds: doc.expiresAt.getTime() / 1000, nanoseconds: 0 } }
    const ok = parseSharedDeckDoc('ABC234', asFirestore, NOW + 1000)
    expect(ok).toMatchObject({ ok: true, authorName: 'Tuấn', deck: { shareCode: 'ABC234', sharedAt: NOW, name: 'Họp lớp' } })

    expect(parseSharedDeckDoc('ABC234', undefined, NOW)).toEqual({ ok: false, error: 'not_found' })
    expect(parseSharedDeckDoc('ABC234', asFirestore, NOW + SHARE_TTL_MS + 1)).toEqual({ ok: false, error: 'expired' })
    expect(parseSharedDeckDoc('ABC234', { ...asFirestore, expiresAt: undefined }, NOW)).toEqual({ ok: false, error: 'expired' })
    expect(parseSharedDeckDoc('ABC234', { ...asFirestore, cards: [] }, NOW)).toEqual({ ok: false, error: 'invalid' })
  })
})

describe('Chống trùng khi nhập & hạn mã', () => {
  it('nhận ra bộ đã có theo shareCode hoặc id', () => {
    const local = [deck(1, { id: 'a', shareCode: 'ABC234' }), deck(1, { id: 'b' })]
    expect(findDuplicateDeck(local, { shareCode: 'ABC234' })?.id).toBe('a')
    expect(findDuplicateDeck(local, { id: 'b' })?.id).toBe('b')
    expect(findDuplicateDeck(local, { shareCode: 'XYZ234', id: 'c' })).toBeUndefined()
    expect(findDuplicateDeck(local, {})).toBeUndefined()
  })

  it('gán lại id thẻ để không đụng kho bài gốc', () => {
    const cards = reassignCardIds([card(1), card(2)], 'c-1234')
    expect(cards.map((c) => c.id)).toEqual(['c-1234-1', 'c-1234-2'])
  })

  it('mã chỉ còn dùng được trong 30 ngày', () => {
    expect(isShareActive({ shareCode: 'ABC234', sharedAt: NOW }, NOW + SHARE_TTL_MS - 1)).toBe(true)
    expect(isShareActive({ shareCode: 'ABC234', sharedAt: NOW }, NOW + SHARE_TTL_MS)).toBe(false)
    expect(isShareActive({ shareCode: 'ABC234' }, NOW)).toBe(false)
  })
})

describe('Nạp thẳng bộ Studio vào bàn & phát hiện sửa sau chia sẻ', () => {
  it('useCustomDeckOnly: bộ 10 lá với deckSize 40 ra đủ 10 lá của người dùng, không lẫn kho tĩnh', async () => {
    const { createInitialGameState, createPlayerEntity } = await import('~/composables/useGameEngine')
    const cards = reassignCardIds(deck(10).cards, 'c-test')
    const players = ['An', 'Bình'].map((name) => createPlayerEntity({ name, avatar: '🍻', isNonAlcohol: false }, NOW))
    const state = createInitialGameState({
      config: { tableType: 'deck', deckFilter: 'classic', vibe: 'party', deckSize: 40, defaultPenalty: 'alcohol_25', useCustomDeckOnly: true },
      players,
      deckSeed: 42,
      customCards: cards,
    })
    expect(state.status).toBe('playing')
    expect(state.deck).toHaveLength(10)
    expect(state.deck.every((c) => c.id.startsWith('c-test-'))).toBe(true)
  })

  it('deckContentHash đổi khi sửa nội dung, không đổi khi chỉ đổi id thẻ', () => {
    const original = deck(3)
    const hash = deckContentHash(original)
    expect(deckContentHash({ ...original, cards: reassignCardIds(original.cards, 'x') })).toBe(hash)
    expect(deckContentHash({ ...original, name: 'Tên khác' })).not.toBe(hash)
    expect(deckContentHash({ ...original, cards: [{ ...original.cards[0]!, content: 'Nội dung mới toanh nhé' }, ...original.cards.slice(1)] })).not.toBe(hash)
  })
})

describe('Nhập bộ đã chia sẻ & che tên bộ 18+', () => {
  it('file .json có shareCode giữ nguyên sharedHash của file; nhập bằng mã thì tính hash bản chia sẻ', () => {
    const shared = deck(3, { shareCode: 'ABCDEF', sharedAt: NOW, sharedHash: 'oldhash' })
    // Edited after sharing, then exported: the file hash must survive so the "changed" warning still fires
    expect(importedSharedHash(shared)).toBe('oldhash')
    const fromCode = deck(3, { shareCode: 'ABCDEF', sharedAt: NOW })
    expect(importedSharedHash(fromCode)).toBe(deckContentHash(fromCode))
    expect(importedSharedHash(deck(3, { sharedHash: 'stray' }))).toBeUndefined()
  })

  it('tên bộ 18+ bị che khi máy chưa xác nhận tuổi', () => {
    const spicy = deck(1, { vibe: 'spicy_18', name: 'Đêm nay không ngủ' })
    expect(deckDisplayName(spicy, false)).toBe('🔞 Bộ bài 18+')
    expect(deckDisplayName(spicy, true)).toBe('Đêm nay không ngủ')
    expect(deckDisplayName(deck(1), false)).toBe('Họp lớp 12A1')
  })
})
