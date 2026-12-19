import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import {
  addActiveRule,
  addLatePlayer,
  advanceTurn,
  applyFunctionCardEffect,
  applyPenalties,
  computeEndGameAwards,
  consumePlayerShield,
  createInitialGameState,
  createPlayerEntity,
  evaluateVoteOutcome,
  flipCurrentCard,
  getActiveOrderedPlayers,
  getNextTurnUid,
  injectHotCard,
  markTaskCompleted,
  quitPlayer,
  recordVoteOutcome,
  resolveCurrentCard,
  togglePausePlayer,
} from '~/composables/useGameEngine'
import { useGameStore } from '~/stores/gameStore'
import type { Card, Player } from '~~/shared/types/game'

function makePlayers(count = 4): Player[] {
  const names = ['Minh', 'Lan', 'Huy', 'Trang', 'Tuấn']
  return Array.from({ length: count }, (_, idx) =>
    createPlayerEntity(
      {
        id: `p${idx + 1}`,
        name: names[idx] ?? `Player ${idx + 1}`,
        avatar: '🍻',
        gender: idx % 2 === 0 ? 'male' : 'female',
        isNonAlcohol: idx === 2,
        customPenaltyText: idx === 2 ? 'Uống 1 ngụm nước lọc' : undefined,
      },
      1000 + idx,
    ),
  )
}

describe('useGameEngine', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('xoay vòng lượt đúng chiều thuận, Đảo chiều và bỏ qua người tạm nghỉ / bỏ cuộc', () => {
    const players = makePlayers(4)
    let state = createInitialGameState({
      config: {
        tableType: 'deck',
        deckFilter: 'classic',
        vibe: 'party',
        deckSize: 25,
        defaultPenalty: 'alcohol_50',
      },
      players,
      deckSeed: 12345,
    })

    expect(state.currentTurnUid).toBe('p1')
    expect(getNextTurnUid(state)).toBe('p2')

    // Pause p2 -> next from p1 skips directly to p3
    state = togglePausePlayer(state, 'p2')
    expect(getNextTurnUid(state)).toBe('p3')

    // Reverse direction -> next from p1 wraps backwards to p4
    const reverseCard: Card = {
      id: 'fn-rev',
      type: 'function',
      vibe: 'party',
      intensity: 1,
      title: 'Đảo Chiều',
      content: 'Đổi chiều vòng chơi!',
      functionEffect: 'reverse',
    }
    state = applyFunctionCardEffect(state, reverseCard)
    expect(state.turnDirection).toBe(-1)
    expect(getNextTurnUid(state)).toBe('p4')
  })

  it('xử lý Kim Bài Miễn Tử (Shield): nhận khiên và tiêu thụ để thoát phạt', () => {
    const players = makePlayers(3)
    let state = createInitialGameState({
      config: {
        tableType: 'deck',
        deckFilter: 'classic',
        vibe: 'chill',
        deckSize: 25,
        defaultPenalty: 'alcohol_25',
      },
      players,
      deckSeed: 99,
    })

    const shieldCard: Card = {
      id: 'fn-shield',
      type: 'function',
      vibe: 'chill',
      intensity: 1,
      title: 'Kim Bài Miễn Tử',
      content: '{player} nhận 1 Khiên!',
      functionEffect: 'shield',
    }

    state = applyFunctionCardEffect(state, shieldCard)
    expect(state.playersMap.p1?.shields).toBe(1)

    state = consumePlayerShield(state, 'p1')
    expect(state.playersMap.p1?.shields).toBe(0)
    expect(state.playersMap.p1?.stats.shieldsUsed).toBe(1)
  })

  it('xử lý Cạ Cứng (Soulmate): phạt liên đới 1 lần mỗi cặp và tự hết hạn sau 4 lượt', () => {
    const players = makePlayers(3)
    let state = createInitialGameState({
      config: {
        tableType: 'deck',
        deckFilter: 'classic',
        vibe: 'party',
        deckSize: 25,
        defaultPenalty: 'alcohol_50',
      },
      players,
      deckSeed: 777,
    })

    const mateCard: Card = {
      id: 'fn-mate',
      type: 'function',
      vibe: 'party',
      intensity: 2,
      title: 'Cạ Cứng',
      content: '{player} chọn 1 bạn đồng hành!',
      functionEffect: 'soulmate',
      durationTurns: 4,
    }

    state = applyFunctionCardEffect(state, mateCard, 'p2')
    expect(state.linkedPairs).toHaveLength(1)

    // Penalize p1 -> p2 is penalized together once, p3 untouched
    const penaltyRes = applyPenalties(state, ['p1'])
    state = penaltyRes.state
    expect(penaltyRes.penalizedUids).toEqual(['p1'])
    expect(penaltyRes.linkedPenalizedUids).toEqual(['p2'])
    expect(state.playersMap.p1?.stats.penaltiesTaken).toBe(1)
    expect(state.playersMap.p2?.stats.penaltiesTaken).toBe(1)
    expect(state.playersMap.p3?.stats.penaltiesTaken).toBe(0)

    // Advance 4 turns -> pair expires
    for (let i = 0; i < 4; i++) {
      state = advanceTurn(state)
    }
    expect(state.linkedPairs).toHaveLength(0)
  })

  it('tự trừ lùi và gỡ Luật Ngầm / Luật Vua (ActiveRule) khi hết số lượt', () => {
    const players = makePlayers(3)
    let state = createInitialGameState({
      config: {
        tableType: 'deck',
        deckFilter: 'classic',
        vibe: 'party',
        deckSize: 25,
        defaultPenalty: 'alcohol_50',
      },
      players,
      deckSeed: 321,
    })

    state = addActiveRule(state, {
      cardId: 'rule-1',
      title: 'Cấm Nói Tiếng Anh',
      text: 'Ai chêm tiếng Anh bị phạt!',
      durationTurns: 2,
    })
    expect(state.activeRules).toHaveLength(1)
    expect(state.activeRules[0]?.remainingTurns).toBe(2)

    state = advanceTurn(state)
    expect(state.activeRules[0]?.remainingTurns).toBe(1)

    state = advanceTurn(state)
    expect(state.activeRules).toHaveLength(0)
  })

  it("xử lý King's Cup: đếm đủ 4 lá K sẽ Nổ Cốc Vua và kết thúc ván", () => {
    const players = makePlayers(4)
    let state = createInitialGameState({
      config: {
        tableType: 'kings_cup',
        deckFilter: 'classic',
        vibe: 'party',
        deckSize: 60,
        defaultPenalty: 'alcohol_50',
      },
      players,
      deckSeed: 456,
    })

    expect(state.deck).toHaveLength(52)

    // Simulate 3 Kings already drawn, then force next card to be a King
    const kingCard = state.deck.find((c) => c.rank === 'K')!
    state = {
      ...state,
      kingsCupDrawnKings: 3,
      deck: [kingCard, ...state.deck.filter((c) => c.id !== kingCard.id)],
      currentCardIndex: 0,
    }

    state = flipCurrentCard(state)
    expect(state.kingsCupDrawnKings).toBe(4)

    state = advanceTurn(state)
    expect(state.status).toBe('finished')
  })

  it('xử lý thêm người đến muộn, rời bàn giữa ván gỡ Cạ Cứng và kết thúc khi < 2 người active', () => {
    const players = makePlayers(3)
    let state = createInitialGameState({
      config: {
        tableType: 'deck',
        deckFilter: 'classic',
        vibe: 'party',
        deckSize: 25,
        defaultPenalty: 'alcohol_50',
      },
      players,
      deckSeed: 888,
    })

    const mateCard: Card = {
      id: 'fn-mate-2',
      type: 'function',
      vibe: 'party',
      intensity: 2,
      title: 'Cạ Cứng',
      content: 'Nối cặp!',
      functionEffect: 'soulmate',
      durationTurns: 4,
    }
    state = applyFunctionCardEffect(state, mateCard, 'p2')
    expect(state.linkedPairs).toHaveLength(1)

    // Add late player p4
    state = addLatePlayer(
      state,
      createPlayerEntity({ id: 'p4', name: 'Khoa', avatar: '🔥', isNonAlcohol: false }),
    )
    expect(getActiveOrderedPlayers(state)).toHaveLength(4)

    // Current player p1 quits -> linkedPair removed & turn shifts to p2
    state = quitPlayer(state, 'p1')
    expect(state.linkedPairs).toHaveLength(0)
    expect(state.currentTurnUid).toBe('p2')
    expect(state.status).toBe('playing')

    // Quit p2 and p3 -> only p4 active (< 2) -> finished
    state = quitPlayer(state, 'p2')
    state = quitPlayer(state, 'p3')
    expect(state.status).toBe('finished')
  })

  it('chèn thẻ AI Chế Kèo Nóng ưu tiên lượt kế tiếp và tính Vote Hòa là Phạt chính xác', () => {
    const players = makePlayers(3)
    let state = createInitialGameState({
      config: {
        tableType: 'deck',
        deckFilter: 'classic',
        vibe: 'party',
        deckSize: 25,
        defaultPenalty: 'alcohol_50',
      },
      players,
      deckSeed: 101,
    })

    const hotCard: Card = {
      id: 'ai-hot-1',
      type: 'dare',
      vibe: 'party',
      intensity: 3,
      title: 'Kèo Nóng Tại Bàn',
      content: '{player} vừa làm đổ bia — tự phạt ngay!',
      isAiGenerated: true,
    }

    state = injectHotCard(state, hotCard)
    const resolved = resolveCurrentCard(state)
    expect(resolved?.isHotCard).toBe(true)
    expect(resolved?.card.id).toBe('ai-hot-1')

    state = flipCurrentCard(state)
    const prevDeckIdx = state.currentCardIndex
    state = advanceTurn(state)
    // Hot card consumed without advancing main deck index
    expect(state.hotCardsQueue).toHaveLength(0)
    expect(state.currentCardIndex).toBe(prevDeckIdx)

    // Vote evaluation: 1 pass vs 1 fail -> tie => FAIL ("Hòa là Phạt")
    expect(evaluateVoteOutcome({ p2: 'pass', p3: 'fail' }).result).toBe('fail')
    // Vote evaluation: 0 votes -> PASS
    expect(evaluateVoteOutcome({}).result).toBe('pass')

    const voteRes = recordVoteOutcome(state, 'p2', { p1: 'fail', p3: 'pass' })
    expect(voteRes.result).toBe('fail')
    expect(voteRes.state.playersMap.p2?.stats.votesAgainstReceived).toBe(1)
  })

  it('tính toán đúng các danh hiệu Bảng Phong Thần và khóa chống bấm đúp isProcessing trong gameStore', async () => {
    const players = makePlayers(4)
    let state = createInitialGameState({
      config: {
        tableType: 'deck',
        deckFilter: 'classic',
        vibe: 'party',
        deckSize: 25,
        defaultPenalty: 'alcohol_50',
      },
      players,
      deckSeed: 555,
    })

    state = applyPenalties(state, ['p1', 'p1']).state
    state = applyPenalties(state, ['p1']).state
    state = markTaskCompleted(state, 'p2')
    state = markTaskCompleted(state, 'p2')
    state = quitPlayer(state, 'p4')

    const awards = computeEndGameAwards(state)
    expect(awards.find((a) => a.id === 'most_penalties')?.player.id).toBe('p1')
    expect(awards.find((a) => a.id === 'most_tasks')?.player.id).toBe('p2')
    expect(awards.find((a) => a.id === 'dodger')?.player.id).toBe('p3')
    expect(awards.find((a) => a.id === 'quitter')?.player.id).toBe('p4')

    const store = useGameStore()
    store.startLocalGame({
      config: {
        tableType: 'deck',
        deckFilter: 'classic',
        vibe: 'chill',
        deckSize: 25,
        defaultPenalty: 'alcohol_25',
      },
      players: makePlayers(3),
    })

    let counter = 0
    store.isProcessing = true
    const skipped = await store.runLockedAction(() => {
      counter++
    })
    expect(skipped).toBeUndefined()
    expect(counter).toBe(0)
    store.isProcessing = false
    await store.runLockedAction(() => {
      counter++
    })
    expect(counter).toBe(1)
  })
})
