import { describe, expect, it } from 'vitest'
import { createInitialGameState, createPlayerEntity } from '~/composables/useGameEngine'
import { buildScenarioArcDeck, interleaveAiIntoPacedDeck } from '~/composables/useSeededShuffle'
import { getDeckForConfig, isCardCompatibleWithContext } from '~/data/decks'
import {
  AiGenerateInputSchema,
  HostProfileInputSchema,
  unwrapKnownPlayerNameTags,
} from '~~/shared/schemas/gameSchemas'
import {
  buildProviderSteps,
  buildUserPrompt,
  runAiCascade,
  sanitizeAiCards,
  staticSmartMatch,
} from '~~/server/utils/aiFallback'
import type { Card } from '~~/shared/types/game'

function makeCard(id: string, intensity: 1 | 2 | 3, overrides: Partial<Card> = {}): Card {
  return {
    id,
    type: 'truth',
    vibe: 'party',
    intensity,
    title: `Thẻ ${id}`,
    content: `{player} trả lời câu hỏi kịch tính số ${id}`,
    ...overrides,
  }
}

describe('Task S1: Persona Schema, Name Unwrap & Context-Aware Scenario Engine', () => {
  it('HostProfileInputSchema & AiGenerateInputSchema nhận personaTags, secretNote và director 500 ký tự', () => {
    const profile = HostProfileInputSchema.parse({
      name: 'Tuấn',
      avatar: '🦊',
      gender: 'male',
      isNonAlcohol: false,
      personaTags: ['💔 Mới chia tay', '🤫 Đang giấu bí mật'],
      secretNote: 'Mới chia tay 3 ngày trước nhưng cứ giả vờ ổn',
    })
    expect(profile.personaTags).toHaveLength(2)
    expect(profile.secretNote).toContain('chia tay 3 ngày')

    const aiReq = AiGenerateInputSchema.parse({
      purpose: 'director',
      vibe: 'party',
      prompt: 'Chỉ có 2 đứa bạn thân ngồi uống tâm sự chuyện Tuấn mới chia tay người yêu 2 năm, cấm bi lụy!',
      players: [
        {
          name: 'Tuấn',
          gender: 'male',
          personaTags: ['💔 Mới chia tay'],
          secretNote: 'Vẫn còn giữ album ảnh cũ chưa xóa',
        },
        {
          name: 'Hà',
          gender: 'female',
          personaTags: ['😈 Mỏ hỗn cà khịa'],
          secretNote: 'Biết người cũ của Tuấn vừa đăng story mới',
        },
      ],
      tableMode: 'online_video',
      count: 20,
      turnstileToken: 'test-token',
    })
    expect(aiReq.purpose).toBe('director')
    expect(aiReq.players).toHaveLength(2)
    expect(aiReq.count).toBe(20)
  })

  it('unwrapKnownPlayerNameTags giữ nguyên tên thật khi AI lỡ bọc {Tuấn}, vẫn để nguyên {player} và {hacker}', () => {
    const raw = '{Tuấn} phải khai thật với {player} và {hà} trước mặt {hacker}'
    const unwrapped = unwrapKnownPlayerNameTags(raw, ['Tuấn', 'Hà'])
    expect(unwrapped).toBe('Tuấn phải khai thật với {player} và Hà trước mặt {hacker}')
  })

  it('isCardCompatibleWithContext loại bỏ thẻ reverse & minPlayers>=3 ở bàn 2 người, và loại inPersonOnly khi Online', () => {
    const reverseCard = makeCard('rev', 1, { type: 'function', functionEffect: 'reverse' })
    const crowdVoteCard = makeCard('crowd', 2, { type: 'group', minPlayers: 3 })
    const touchCard = makeCard('touch', 2, { type: 'dare', inPersonOnly: true })
    const duelCard = makeCard('duel', 2, { type: 'duel' })

    expect(isCardCompatibleWithContext(reverseCard, { playerCount: 2 })).toBe(false)
    expect(isCardCompatibleWithContext(reverseCard, { playerCount: 3 })).toBe(true)

    expect(isCardCompatibleWithContext(crowdVoteCard, { playerCount: 2 })).toBe(false)
    expect(isCardCompatibleWithContext(crowdVoteCard, { playerCount: 4 })).toBe(true)

    expect(isCardCompatibleWithContext(touchCard, { playerCount: 2, isRemote: true })).toBe(false)
    expect(isCardCompatibleWithContext(touchCard, { playerCount: 2, isRemote: false })).toBe(true)

    expect(isCardCompatibleWithContext(duelCard, { playerCount: 2, isRemote: true })).toBe(true)
  })

  it('buildScenarioArcDeck giữ đúng trình tự 3 Hồi (1 -> 2 -> 3), đẩy global_rule Hồi 1 lên sớm và đồng bộ 100% theo seed', () => {
    const aiCards: Card[] = [
      makeCard('a3-1', 3),
      makeCard('a2-1', 2),
      makeCard('a1-rule', 1, { type: 'global_rule', durationTurns: 5 }),
      makeCard('a1-open1', 1),
      makeCard('a1-open2', 1),
      makeCard('a2-2', 2),
      makeCard('a3-2', 3),
    ]

    const deckA = buildScenarioArcDeck(aiCards, 987654)
    const deckB = buildScenarioArcDeck(aiCards, 987654)
    expect(deckA.map((c) => c.id)).toEqual(deckB.map((c) => c.id))
    expect(deckA.map((c) => c.intensity)).toEqual([1, 1, 1, 2, 2, 3, 3])
    // Turn 1 là câu mở màn, Turn 2 gài ngay Luật ngầm Hồi 1
    expect(deckA[1]?.id).toBe('a1-rule')
  })

  it('createInitialGameState với aiDirectorOnly=true chơi trọn bộ bài kịch bản AI không pha bài tĩnh, và bàn 2 người không dính lá reverse', () => {
    const p1 = createPlayerEntity({ id: 'u1', name: 'Tuấn', avatar: '🦊', isNonAlcohol: false })
    const p2 = createPlayerEntity({ id: 'u2', name: 'Hà', avatar: '🐯', isNonAlcohol: false })

    const aiCards: Card[] = [
      makeCard('ai-1', 1),
      makeCard('ai-rev', 1, { type: 'function', functionEffect: 'reverse' }),
      makeCard('ai-2', 2),
      makeCard('ai-3', 3),
    ]

    const directorState = createInitialGameState({
      config: {
        tableType: 'deck',
        deckFilter: 'classic',
        vibe: 'party',
        deckSize: 40,
        defaultPenalty: 'alcohol_25',
        aiDirectorOnly: true,
      },
      players: [p1, p2],
      deckSeed: 2027,
      aiCards,
    })

    // Chỉ giữ đúng 3 lá AI hợp lệ cho bàn 2 người (đã lọc bỏ ai-rev và không chèn bài tĩnh)
    expect(directorState.deck.map((c) => c.id)).toEqual(['ai-1', 'ai-2', 'ai-3'])

    // Khi chơi kho bài tĩnh với 2 người, không có bất kỳ lá reverse nào lọt vào bàn
    const staticTwoPlayer = createInitialGameState({
      config: {
        tableType: 'deck',
        deckFilter: 'classic',
        vibe: 'party',
        deckSize: 40,
        defaultPenalty: 'alcohol_25',
      },
      players: [p1, p2],
      deckSeed: 2027,
    })
    expect(staticTwoPlayer.deck.some((c) => c.functionEffect === 'reverse')).toBe(false)
  })

  it('interleaveAiIntoPacedDeck rải đều bài AI xuyên suốt đầu-giữa-cuối ván thay vì dồn cục ở đầu', () => {
    const staticPaced = Array.from({ length: 25 }, (_, i) =>
      makeCard(`st-${i}`, i < 5 ? 1 : i < 18 ? 2 : 3),
    )
    const aiCards = Array.from({ length: 8 }, (_, i) =>
      makeCard(`ai-${i}`, i < 2 ? 1 : i < 6 ? 2 : 3, { isAiGenerated: true }),
    )
    const mixed = interleaveAiIntoPacedDeck(staticPaced, aiCards, 25, 1234)
    expect(mixed).toHaveLength(25)
    expect(mixed[0]?.isAiGenerated).toBe(true)
    // Phải có bài AI ở cả nửa đầu lẫn 1/3 cuối ván
    expect(mixed.slice(0, 10).some((c) => c.isAiGenerated)).toBe(true)
    expect(mixed.slice(16).some((c) => c.isAiGenerated)).toBe(true)
  })
})

describe('Task S2: AI Director 3-Act Prompt, Real-Name Sanitization & Topic Synonym Fallback', () => {
  it('buildUserPrompt truyền đủ hồ sơ nhân vật, mật báo, quy tắc bàn 2 người & quy tắc Online Video Call', () => {
    const promptText = buildUserPrompt({
      purpose: 'director',
      vibe: 'party',
      prompt: 'Tâm sự hậu chia tay, cấm buồn',
      players: [
        {
          name: 'Tuấn',
          gender: 'male',
          personaTags: ['💔 Mới chia tay'],
          secretNote: 'Còn giữ ảnh người yêu cũ trong máy',
        },
        {
          name: 'Linh',
          gender: 'female',
          personaTags: ['😈 Mỏ hỗn cà khịa'],
          isNonAlcohol: true,
        },
      ],
      tableMode: 'online_video',
      count: 20,
    })

    expect(promptText).toContain('Tuấn (Nam | Trạng thái: 💔 Mới chia tay)\n')
    expect(promptText).toContain('MẬT BÁO ẨN DANH (không rõ ai gửi):\n  - "Còn giữ ảnh người yêu cũ trong máy"')
    expect(promptText).toContain('Linh (Nữ | Trạng thái: 😈 Mỏ hỗn cà khịa | Hệ phạt không cồn)')
    expect(promptText).toContain('QUY TẮC BẮT BUỘC BÀN 2 NGƯỜI')
    expect(promptText).toContain('BỐI CẢNH CHƠI ONLINE QUA MÀN HÌNH / VIDEO CALL')
    expect(promptText).toContain('HỒI 1')
    expect(promptText).toContain('HỒI 2')
    expect(promptText).toContain('HỒI 3')
  })

  it('sanitizeAiCards giữ được tên thật kể cả khi AI viết {Tuấn}, giữ penaltyWeight và lọc vẫn chặn {hacker}', () => {
    const raw = JSON.stringify({
      cards: [
        {
          type: 'global_rule',
          intensity: 1,
          penaltyWeight: 1,
          durationTurns: 5,
          title: 'Luật Cấm Nhắc Ex Của {Tuấn}',
          content: 'Trong 5 lượt tới, ai nói chữ chia tay hoặc nhắc chuyện buồn của {Tuấn} và {hacker} là uống!',
        },
        {
          type: 'truth',
          intensity: 3,
          penaltyWeight: 3,
          requiresVote: true,
          title: 'Chốt Hạ Thật Lòng',
          content: 'Tuấn mở điện thoại kiểm tra xem đã xóa hết tin nhắn ghim chưa, nếu còn thì phạt nặng!',
        },
      ],
    })
    const out = sanitizeAiCards(raw, 'party', 10, 2, { knownPlayerNames: ['Tuấn', 'Linh'] })
    expect(out).not.toBeNull()
    expect(out![0]!.title).toBe('Luật Cấm Nhắc Ex Của Tuấn')
    expect(out![0]!.content).toContain('chuyện buồn của Tuấn và là uống!')
    expect(out![1]!.penaltyWeight).toBe(3)
  })

  it('buildProviderSteps mở rộng ngân sách thời gian riêng cho chế độ director mà giữ nguyên mặc định cũ', () => {
    const keys = { geminiApiKey: 'g', geminiModel: '', groqApiKey: 'q', openrouterApiKey: 'o' }
    expect(buildProviderSteps(keys).slice(0, 4).map((s) => s.timeoutMs)).toEqual([4500, 1200, 3500, 2500])
    expect(buildProviderSteps(keys, 'director').slice(0, 4).map((s) => s.timeoutMs)).toEqual([7500, 3800, 6000, 4000])
  })

  it('staticSmartMatch hiểu cụm chủ đề đồng nghĩa (thất tình/ex) và trả về thứ tự tăng dần 1->2->3 cho director fallback', async () => {
    const cards = staticSmartMatch('spicy_18', 'thất tình lụy ex', 12, () => 0.42, {
      playerCount: 2,
      isRemote: true,
      preserveArc: true,
    })
    expect(cards).toHaveLength(12)
    expect(cards.some((c) => c.functionEffect === 'reverse')).toBe(false)
    for (let i = 1; i < cards.length; i++) {
      expect(cards[i]!.intensity).toBeGreaterThanOrEqual(cards[i - 1]!.intensity)
    }

    const fallback = await runAiCascade(
      {
        purpose: 'director',
        vibe: 'party',
        prompt: 'Hai đứa ngồi uống hậu chia tay',
        players: [{ name: 'Tuấn', personaTags: ['💔 Mới chia tay'] }, { name: 'Hà' }],
        tableMode: 'online_video',
        count: 16,
      },
      [],
    )
    expect(fallback.source).toBe('static')
    expect(fallback.cards).toHaveLength(16)
    expect(fallback.cards.some((c) => c.functionEffect === 'reverse')).toBe(false)
  })

  it('Task S3: mọi Vibe sau khi lọc cho bàn 2 người Online Video Call vẫn đủ >= 45 thẻ chất lượng, 0 reverse, 0 inPersonOnly', () => {
    for (const vibe of ['chill', 'party', 'couple', 'spicy_18'] as const) {
      const filtered = getDeckForConfig(vibe, 'classic', { playerCount: 2, isRemote: true })
      expect(filtered.length, `Vibe ${vibe} thiếu bài cho 2 người Online (${filtered.length})`).toBeGreaterThanOrEqual(45)
      expect(filtered.some((c) => c.functionEffect === 'reverse')).toBe(false)
      expect(filtered.some((c) => c.inPersonOnly === true)).toBe(false)
      expect(filtered.some((c) => (c.minPlayers ?? 2) > 2)).toBe(false)
    }
  })
})
