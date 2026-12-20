import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { createPlayerEntity } from '~/composables/useGameEngine'
import { buildKingsCupDeck } from '~/data/decks/kings-cup'
import { useGameStore } from '~/stores/gameStore'
import type { Card, TableType } from '~~/shared/types/game'

const truth = (id: string): Card => ({
  id,
  type: 'truth',
  vibe: 'party',
  intensity: 1,
  title: 'Thật',
  content: 'Kể một chuyện xấu hổ.',
})

/** Starts a 3-player game whose deck is exactly `head` followed by plain truth cards. */
function startWithDeck(head: Card[], tableType: TableType = 'deck') {
  const store = startThreePlayerGame()
  const filler = Array.from({ length: 12 }, (_, i) => truth(`t-${i}`))
  store.game = {
    ...store.game!,
    config: { ...store.game!.config, tableType },
    deck: [...head, ...filler],
  }
  return store
}

/** Plays one ordinary turn (flip + done) to tick effects down. */
function playPlainTurn(store: ReturnType<typeof useGameStore>) {
  store.flipCard()
  store.completeCurrentCardSuccess()
}

const kcCard = (rank: Card['rank']) => buildKingsCupDeck().find((c) => c.rank === rank)!

function startThreePlayerGame() {
  const store = useGameStore()
  store.startLocalGame({
    config: {
      tableType: 'deck',
      deckFilter: 'classic',
      vibe: 'party',
      deckSize: 25,
      defaultPenalty: 'alcohol_50',
    },
    players: [
      createPlayerEntity({ id: 'p1', name: 'Minh', avatar: '🍻', isNonAlcohol: false }),
      createPlayerEntity({ id: 'p2', name: 'Lan', avatar: '🦊', isNonAlcohol: true, customPenaltyText: 'Squat 5 cái' }),
      createPlayerEntity({ id: 'p3', name: 'Huy', avatar: '🐯', isNonAlcohol: false }),
    ],
    deckSeed: 4242,
  })
  return store
}

describe('gameStore — luồng chơi 1 máy', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('vote 1 máy: Hòa là Phạt, ghi phiếu phạt và thông báo hình phạt cá nhân', () => {
    const store = startThreePlayerGame()
    store.flipCard()

    const result = store.resolveLocalVote({ p2: 'fail', p3: 'pass' })

    expect(result).toBe('fail')
    const p1 = store.game!.playersMap.p1!
    expect(p1.stats.penaltiesTaken).toBe(1)
    expect(p1.stats.votesAgainstReceived).toBe(1)
    expect(store.game!.currentTurnUid).toBe('p2')
    expect(store.lastPenaltyNotice?.lines).toHaveLength(1)
    expect(store.lastPenaltyNotice?.lines[0]).toMatchObject({ uid: 'p1', isLinked: false })
    expect(store.lastPenaltyNotice?.lines[0]?.text.length).toBeGreaterThan(0)
  })

  it('vote 1 máy: không ai bấm thì Đạt, cộng kèo hoàn thành và xóa thông báo phạt cũ khi lật bài mới', () => {
    const store = startThreePlayerGame()
    store.flipCard()
    store.resolveLocalVote({ p2: 'fail' })
    expect(store.lastPenaltyNotice).not.toBeNull()

    store.flipCard()
    expect(store.lastPenaltyNotice).toBeNull()

    expect(store.resolveLocalVote({})).toBe('pass')
    expect(store.game!.playersMap.p2!.stats.tasksCompleted).toBe(1)
    expect(store.game!.currentTurnUid).toBe('p3')
  })

  it('hình phạt cá nhân không cồn hiển thị đúng text riêng của người chơi', () => {
    const store = startThreePlayerGame()
    store.flipCard()
    store.triggerPenaltyOnTargets(['p2'])

    const line = store.lastPenaltyNotice?.lines.find((l) => l.uid === 'p2')
    expect(line?.text).toBe('Squat 5 cái')
    expect(line?.icon).toBe('🏋️')
  })

  it('bỏ qua vote khi lá bài chưa được lật', () => {
    const store = startThreePlayerGame()
    expect(store.resolveLocalVote({ p2: 'fail' })).toBeUndefined()
    expect(store.game!.playersMap.p1!.stats.penaltiesTaken).toBe(0)
  })

  it('Tạm nghỉ / Đầu hàng sau khi đã lật lá K: lá bị tiêu, không lật lại, không đếm K 2 lần', () => {
    for (const action of ['pause', 'quit'] as const) {
      setActivePinia(createPinia())
      const store = startWithDeck([kcCard('K')], 'kings_cup')
      store.flipCard()
      expect(store.game!.kingsCupDrawnKings).toBe(1)

      if (action === 'pause') store.togglePauseMidGame('p1')
      else store.quitMidGame('p1')

      expect(store.game!.currentCardIndex).toBe(1)
      expect(store.game!.isCardFlipped).toBe(false)
      expect(store.game!.currentTurnUid).toBe('p2')
      expect(store.showInterstitial).toBe(true)

      store.flipCard()
      expect(store.game!.kingsCupDrawnKings).toBe(1)
    }
  })

  it('Luật Vua (J) giữ đủ 5 lượt và Cạ cứng (8) đủ 4 lượt sau lượt tạo ra', () => {
    const store = startWithDeck([kcCard('J')], 'kings_cup')
    store.flipCard()
    store.completeCurrentCardSuccess()
    expect(store.pendingKingRuleModal).toBe(true)
    store.confirmKingRule('Cấm tiếng Anh', 'Ai chêm tiếng Anh bị phạt.')
    expect(store.game!.activeRules[0]?.remainingTurns).toBe(5)
    for (let i = 0; i < 4; i++) playPlainTurn(store)
    expect(store.game!.activeRules[0]?.remainingTurns).toBe(1)
    playPlainTurn(store)
    expect(store.game!.activeRules).toHaveLength(0)

    setActivePinia(createPinia())
    const mateStore = startWithDeck([kcCard('8')], 'kings_cup')
    mateStore.flipCard()
    mateStore.completeCurrentCardSuccess()
    mateStore.confirmMateSelection('p3')
    expect(mateStore.game!.linkedPairs[0]?.remainingTurns).toBe(4)
    for (let i = 0; i < 3; i++) playPlainTurn(mateStore)
    expect(mateStore.game!.linkedPairs[0]?.remainingTurns).toBe(1)
    playPlainTurn(mateStore)
    expect(mateStore.game!.linkedPairs).toHaveLength(0)
  })

  it('Luật ngầm / Thánh Hỏi (Q) ghim lúc lật vẫn giữ đủ số lượt sau lượt rút', () => {
    const store = startWithDeck([kcCard('Q')], 'kings_cup')
    store.flipCard()
    expect(store.game!.activeRules[0]?.remainingTurns).toBe(3)
    store.completeCurrentCardSuccess()
    expect(store.game!.activeRules[0]?.remainingTurns).toBe(3)
    for (let i = 0; i < 3; i++) playPlainTurn(store)
    expect(store.game!.activeRules).toHaveLength(0)
  })

  it('hỏi Khiên cả người bị Cạ cứng kéo theo; dùng Khiên thì chỉ người kia chịu phạt', () => {
    const store = startWithDeck([kcCard('8')], 'kings_cup')
    store.flipCard()
    store.completeCurrentCardSuccess()
    store.confirmMateSelection('p2')
    // p1 & p2 are buddies; give the buddy (not the direct target) a shield
    store.game!.playersMap.p2!.shields = 1

    store.flipCard()
    store.triggerPenaltyOnTargets(['p1'])
    expect(store.pendingShieldPrompt?.holderUid).toBe('p2')

    store.resolveShieldDecision(true)
    expect(store.pendingShieldPrompt).toBeNull()
    expect(store.game!.playersMap.p1!.stats.penaltiesTaken).toBe(1)
    expect(store.game!.playersMap.p2!.stats.penaltiesTaken).toBe(0)
    expect(store.game!.playersMap.p2!.shields).toBe(0)
    expect(store.lastPenaltyNotice?.lines.map((l) => l.uid)).toEqual(['p1'])
  })

  it('người bị phạt trực tiếp dùng Khiên thì Cạ cứng cũng thoát phạt liên đới', () => {
    const store = startWithDeck([kcCard('8')], 'kings_cup')
    store.flipCard()
    store.completeCurrentCardSuccess()
    store.confirmMateSelection('p2')
    store.game!.playersMap.p1!.shields = 1

    store.flipCard()
    store.triggerPenaltyOnTargets(['p1'])
    expect(store.pendingShieldPrompt?.holderUid).toBe('p1')
    store.resolveShieldDecision(true)

    expect(store.game!.playersMap.p1!.stats.penaltiesTaken).toBe(0)
    expect(store.game!.playersMap.p2!.stats.penaltiesTaken).toBe(0)
  })

  it('chỉ cộng "kèo hoàn thành" cho Thật/Thách thật, không cho luật, lá K chưa nổ hay "Không ai thua"', () => {
    const group: Card = { ...truth('g-1'), type: 'group' }
    const store = startWithDeck([kcCard('Q'), kcCard('K'), group, truth('real')])
    const tasks = () =>
      Object.values(store.game!.playersMap).reduce((sum, p) => sum + p.stats.tasksCompleted, 0)

    playPlainTurn(store) // Q: read-only rule
    playPlainTurn(store) // K #1: not exploded
    store.flipCard()
    store.completeCurrentCardSuccess()
    store.confirmGroupPenalty([]) // nobody lost
    expect(tasks()).toBe(0)

    playPlainTurn(store) // real truth
    expect(tasks()).toBe(1)
  })

  it('ván còn 2 người: Tạm nghỉ bị chặn (không kết thúc ván), chỉ Đầu hàng mới kết thúc', () => {
    const store = startThreePlayerGame()
    store.togglePauseMidGame('p3')
    expect(store.game!.playersMap.p3!.status).toBe('paused')

    // 2 active left: pausing either is refused, the game keeps going
    store.togglePauseMidGame('p1')
    store.togglePauseMidGame('p2')
    expect(store.game!.status).toBe('playing')
    expect(store.game!.playersMap.p1!.status).toBe('active')
    expect(store.game!.playersMap.p2!.status).toBe('active')

    // Resuming the paused player still works
    store.togglePauseMidGame('p3')
    expect(store.game!.playersMap.p3!.status).toBe('active')

    store.quitMidGame('p3')
    store.quitMidGame('p2')
    expect(store.game!.status).toBe('finished')
  })
})
