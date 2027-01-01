import { describe, expect, it } from 'vitest'
import { createInitialGameState, createPlayerEntity } from '~/composables/useGameEngine'
import { resolveCardVariables } from '~/composables/useSeededShuffle'
import { getDeckForConfig } from '~/data/decks'
import { planLobbyScenario, planStartGame, previewDeckSize, roomToGameState } from '~/utils/roomSync'
import { countActs, toAiPlayers } from '~/utils/scenario'
import { AiGenerateInputSchema } from '~~/shared/schemas/gameSchemas'
import { buildUserPrompt, staticSmartMatch } from '~~/server/utils/aiFallback'
import type { GameRoom } from '~~/shared/types/game'

const config = {
  tableType: 'deck',
  deckFilter: 'classic',
  vibe: 'party',
  defaultPenalty: 'alcohol_25',
} as const

const players = ['a', 'b', 'c'].map((id) => createPlayerEntity({ id, name: id, avatar: '🦊', isNonAlcohol: false }))

function lobbyRoom(): GameRoom {
  const [a, b, c] = players
  return {
    id: 'ABC234', hostId: 'a', status: 'lobby', config: { ...config, deckSize: 60 },
    playersMap: { a: a!, b: { ...b!, status: 'quit' }, c: c! }, playerOrder: ['b', 'a', 'c'],
    turnDirection: 1, deckSeed: 7, excludedCardIds: [], customCards: [], aiCards: [], hotCardsQueue: [],
    currentTurnUid: '', currentCardIndex: 0, isCardFlipped: false, activeTimer: null, activeVote: null,
    activeRules: [], linkedPairs: [], kingsCupDrawnKings: 0, lastTurnPlayedHotCard: false,
    hasScreenAudio: false, lastReaction: null, turnUpdatedAt: 0, updatedAt: 0, expiresAt: new Date(9e12),
  }
}

describe('Trộn bài AI với kho tĩnh', () => {
  const aiCards = staticSmartMatch('party', 'họp lớp cấp 3', 20, () => 0.3, { playerCount: 3, preserveArc: true })

  it.each([25, 40, 60] as const)('bàn %i lá: không trùng lá, đủ số lá và vẫn kết bằng cao trào', (deckSize) => {
    const { deck } = createInitialGameState({ config: { ...config, deckSize }, players, deckSeed: 99, aiCards })
    expect(new Set(deck.map((c) => c.id)).size).toBe(deckSize)
    expect(deck).toHaveLength(deckSize)
    expect(deck.slice(-4).every((c) => c.intensity === 3)).toBe(true)
    const heat = deck.map((c) => c.intensity)
    expect(heat).toEqual([...heat].sort())
  })
})

describe('Ghế đã rời phòng chờ', () => {
  it('bị bỏ khỏi playerOrder khi bắt đầu, nên bàn còn 2 người không dính lá cần 3 người', () => {
    const room = lobbyRoom()
    expect(planStartGame(room, 'c', 1)).toEqual({})
    const patch = planStartGame(room, 'a', 1)
    expect(patch).toMatchObject({ status: 'playing', playerOrder: ['a', 'c'], currentTurnUid: 'a' })
    const { deck } = roomToGameState({ ...room, ...patch })
    expect(deck.some((card) => card.functionEffect === 'reverse' || (card.minPlayers ?? 2) > 2)).toBe(false)
  })
})

describe('Mật báo gửi AI', () => {
  const req = {
    purpose: 'director', vibe: 'party', prompt: 'Họp lớp', count: 16,
    players: [{ name: 'Tuấn', secretNote: 'Zét: Hà nợ tiền' }, { name: 'Hà', secretNote: 'An crush Tuấn' }, { name: 'An' }],
  } as const

  it.each(['online_room', 'online_video'] as const)('%s: không gắn tên và không theo thứ tự ghế', (tableMode) => {
    const text = buildUserPrompt({ ...req, players: [...req.players], tableMode })
    const lines = text.split('\n')
    expect(lines.find((l) => l.includes('1. Tuấn'))).not.toContain('nợ tiền')
    expect(text.indexOf('An crush Tuấn')).toBeGreaterThan(0)
    expect(text.indexOf('An crush Tuấn')).toBeLessThan(text.indexOf('Zét: Hà nợ tiền'))
  })

  it('bàn 1 máy: ghi chú drama vẫn gắn đúng người', () => {
    const text = buildUserPrompt({ ...req, players: [...req.players], tableMode: 'local' })
    expect(text.split('\n').find((l) => l.includes('1. Tuấn'))).toContain('Zét: Hà nợ tiền')
  })

  it('phòng nhiều máy không bật video được coi là ngồi chung bàn', () => {
    expect(buildUserPrompt({ ...req, players: [...req.players], tableMode: 'online_room' })).not.toContain('VIDEO CALL')
  })
})

describe('staticSmartMatch', () => {
  it('thiếu bài thì trả ít hơn chứ không lấy lá sai bối cảnh', () => {
    const ctx = { playerCount: 2, isRemote: true }
    const cards = staticSmartMatch('spicy_18', 'bất kỳ', 500, () => 0.5, ctx)
    expect(cards).toHaveLength(getDeckForConfig('spicy_18', 'classic', ctx).length)
  })

  it('hiểu cụm từ đồng nghĩa, không nhiễu vì âm tiết thường gặp', () => {
    const topical = /người yêu cũ|chia tay|tình cũ|nhắn tin cho ex|\bex\b/i
    const hits = (prompt: string) =>
      staticSmartMatch('party', prompt, 7, () => 0.5).filter((c) => topical.test(`${c.title} ${c.content}`)).length
    expect(hits('thất tình')).toBeGreaterThan(hits('xyz'))
    expect(hits('cả nhóm quay lại làm việc')).toBeLessThan(hits('thất tình'))
  })
})

describe('resolveCardVariables', () => {
  it('lá nhắc cả {nextPlayer} lẫn {randomPlayer} không bao giờ gọi trùng một người ở bàn 3+', () => {
    const [a, b] = players
    for (let i = 0; i < 40; i++) {
      const [next, random] = resolveCardVariables('{nextPlayer}|{randomPlayer}', a!, players, b!, 11, i).split('|')
      expect(random).not.toBe(next)
    }
    expect(resolveCardVariables('{nextPlayer}|{randomPlayer}', a!, [a!, b!], b!, 11, 0)).toBe('b|b')
  })
})

describe('Kịch bản AI ở phòng chờ', () => {
  const cards = staticSmartMatch('party', 'họp lớp', 12, () => 0.5, { preserveArc: true })
  const scenario = { cards, scenarioBrief: 'Họp lớp', aiDirectorOnly: true }

  it('chỉ chủ phòng, chỉ lúc chờ; ghi bài và cấu hình trong một lần', () => {
    const room = lobbyRoom()
    expect(planLobbyScenario(room, 'a', scenario, 5)).toEqual({
      aiCards: cards, 'config.scenarioBrief': 'Họp lớp', 'config.aiDirectorOnly': true, updatedAt: 5,
    })
    expect(planLobbyScenario(room, 'c', scenario, 5)).toEqual({})
    expect(planLobbyScenario({ ...room, status: 'playing' }, 'a', scenario, 5)).toEqual({})
  })

  it('bỏ kịch bản thì tắt luôn chế độ chỉ chơi bài riêng', () => {
    expect(planLobbyScenario(lobbyRoom(), 'a', { ...scenario, cards: [] }, 5)).toMatchObject({ aiCards: [], 'config.aiDirectorOnly': false })
  })

  it('đếm đủ lá theo 3 hồi', () => {
    expect(countActs(cards).reduce((a, b) => a + b)).toBe(cards.length)
    expect(countActs(cards).every((n) => n > 0)).toBe(true)
  })

  it('hồ sơ gửi AI khớp schema nghiêm ngặt của API và không kèm id', () => {
    const body = { purpose: 'director', vibe: 'party', prompt: 'Họp lớp', count: 20, turnstileToken: 't', tableMode: 'local' }
    const sent = toAiPlayers([{ ...players[0]!, personaTags: ['💸 Cháy túi'], secretNote: 'Nợ 200k' }, players[1]!])
    expect(sent).toEqual([{ name: 'a', isNonAlcohol: false, personaTags: ['💸 Cháy túi'], secretNote: 'Nợ 200k' }, { name: 'b', isNonAlcohol: false }])
    expect(AiGenerateInputSchema.safeParse({ ...body, players: sent }).success).toBe(true)
  })
})

describe('Bàn online 2 người', () => {
  it('phòng chờ báo đúng số lá sẽ chơi', () => {
    const room = lobbyRoom()
    const narrow = { ...room, config: { ...room.config, vibe: 'spicy_18', deckFilter: 'do_or_drink', enableVideoCall: true } } as GameRoom
    const played = roomToGameState({ ...narrow, ...planStartGame(narrow, 'a', 1) }).deck.length
    expect(previewDeckSize(narrow)).toBe(played)
    expect(played).toBeLessThan(60)
    expect(previewDeckSize({ ...narrow, playerOrder: ['a'] })).toBe(60)
  })

  it.each(['chill', 'party', 'couple', 'spicy_18'] as const)('%s: mọi bộ lọc vẫn đủ ván 40 lá', (vibe) => {
    for (const filter of ['classic', 'truth_or_drink', 'do_or_drink'] as const) {
      const count = getDeckForConfig(vibe, filter, { playerCount: 2, isRemote: true }).length
      expect(count, `${vibe}/${filter}`).toBeGreaterThanOrEqual(40)
    }
  })

  it('lá đảo chiều không nói {nextPlayer} bị hụt lượt (tên được tính sau khi đã đảo)', () => {
    const party = getDeckForConfig('party', 'classic')
    expect(party.find((c) => c.id === 'party-059')?.content).not.toContain('{nextPlayer}')
  })
})
