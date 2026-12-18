import { describe, expect, it } from 'vitest'
import {
  buildPacedDeck,
  mulberry32,
  resolveCardVariables,
  seededShuffle,
} from '~/composables/useSeededShuffle'
import type { Card, Player } from '~~/shared/types/game'

function makeSampleCards(counts: { t1: number; t2: number; t3: number }): Card[] {
  const cards: Card[] = []
  let idx = 1

  const pushTier = (intensity: 1 | 2 | 3, count: number) => {
    for (let i = 0; i < count; i++) {
      cards.push({
        id: `test-t${intensity}-${idx++}`,
        type: 'truth',
        vibe: 'party',
        intensity,
        title: `Thẻ ${idx}`,
        content: `Nội dung thử nghiệm cho thẻ số ${idx} của {player}.`,
      })
    }
  }

  pushTier(1, counts.t1)
  pushTier(2, counts.t2)
  pushTier(3, counts.t3)

  return cards
}

function makePlayer(
  id: string,
  name: string,
  gender: Player['gender'] = 'male',
): Player {
  return {
    id,
    name,
    avatar: '😎',
    gender,
    isNonAlcohol: false,
    status: 'active',
    isOnline: true,
    joinedAt: 1000,
    shields: 0,
    stats: {
      penaltiesTaken: 0,
      tasksCompleted: 0,
      shieldsUsed: 0,
      votesAgainstReceived: 0,
      reactionsReceived: 0,
    },
  }
}

describe('useSeededShuffle', () => {
  describe('mulberry32 & seededShuffle', () => {
    it('tạo chuỗi số tất định tuyệt đối với cùng seed và khác nhau với seed khác', () => {
      const r1 = mulberry32(20261218)
      const r2 = mulberry32(20261218)
      const r3 = mulberry32(99999999)

      const seq1 = Array.from({ length: 12 }, () => r1())
      const seq2 = Array.from({ length: 12 }, () => r2())
      const seq3 = Array.from({ length: 12 }, () => r3())

      expect(seq1).toEqual(seq2)
      expect(seq1).not.toEqual(seq3)
      for (const n of seq1) {
        expect(n).toBeGreaterThanOrEqual(0)
        expect(n).toBeLessThan(1)
      }
    })

    it('xào mảng tất định theo PRNG và không làm biến đổi mảng gốc', () => {
      const source = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']
      const snapshot = [...source]

      const shuffledA = seededShuffle(source, mulberry32(12345))
      const shuffledB = seededShuffle(source, mulberry32(12345))
      const shuffledC = seededShuffle(source, mulberry32(54321))

      expect(source).toEqual(snapshot)
      expect(shuffledA).toEqual(shuffledB)
      expect(shuffledA).not.toEqual(shuffledC)
      expect([...shuffledA].sort()).toEqual([...source].sort())
    })
  })

  describe('buildPacedDeck', () => {
    const largePool = makeSampleCards({ t1: 20, t2: 40, t3: 25 })

    it.each([
      { deckSize: 25 as const, expected: { t1: 5, t2: 13, t3: 7 } },
      { deckSize: 40 as const, expected: { t1: 8, t2: 20, t3: 12 } },
      { deckSize: 60 as const, expected: { t1: 12, t2: 30, t3: 18 } },
    ])('cắt chuẩn tỷ lệ 20/50/30 cho bàn $deckSize lá', ({ deckSize, expected }) => {
      const deck = buildPacedDeck(largePool, 77777, deckSize)

      expect(deck).toHaveLength(deckSize)

      const count1 = deck.filter((c) => c.intensity === 1).length
      const count2 = deck.filter((c) => c.intensity === 2).length
      const count3 = deck.filter((c) => c.intensity === 3).length

      expect(count1).toBe(expected.t1)
      expect(count2).toBe(expected.t2)
      expect(count3).toBe(expected.t3)

      // Đảm bảo thứ tự leo thang intensity 1 -> 2 -> 3
      const intensities = deck.map((c) => c.intensity)
      expect(intensities.slice(0, expected.t1).every((lv) => lv === 1)).toBe(true)
      expect(intensities.slice(expected.t1, expected.t1 + expected.t2).every((lv) => lv === 2)).toBe(
        true,
      )
      expect(intensities.slice(expected.t1 + expected.t2).every((lv) => lv === 3)).toBe(true)
    })

    it('ưu tiên toàn bộ thẻ fresh đứng trước thẻ đã chơi (excludedIds) trong cùng tier', () => {
      const pool = makeSampleCards({ t1: 6, t2: 14, t3: 8 })
      const tier1Ids = pool.filter((c) => c.intensity === 1).map((c) => c.id)
      const tier2Ids = pool.filter((c) => c.intensity === 2).map((c) => c.id)

      // Giả sử 4 thẻ tier 1 và 10 thẻ tier 2 đã từng chơi -> chỉ còn 2 fresh tier 1 & 4 fresh tier 2
      const excludedIds = [...tier1Ids.slice(0, 4), ...tier2Ids.slice(0, 10)]
      const excludedSet = new Set(excludedIds)

      const deck = buildPacedDeck(pool, 4242, 25, excludedIds)
      expect(deck).toHaveLength(25)

      const t1Deck = deck.filter((c) => c.intensity === 1)
      const t2Deck = deck.filter((c) => c.intensity === 2)

      // Trong tier 1 (lấy 5 lá): 2 lá đầu bắt buộc phải là fresh, 3 lá sau mới lấy từ seen
      expect(t1Deck.slice(0, 2).every((c) => !excludedSet.has(c.id))).toBe(true)
      expect(t1Deck.slice(2).every((c) => excludedSet.has(c.id))).toBe(true)

      // Trong tier 2 (lấy 13 lá): 4 lá đầu bắt buộc phải là fresh, 9 lá sau là seen
      expect(t2Deck.slice(0, 4).every((c) => !excludedSet.has(c.id))).toBe(true)
      expect(t2Deck.slice(4).every((c) => excludedSet.has(c.id))).toBe(true)
    })

    it('đồng bộ đa máy 100%: cùng seed & excludedIds cho thứ tự ID y hệt nhau', () => {
      const excluded = ['test-t1-1', 'test-t2-25', 'test-t3-65']
      const deviceA = buildPacedDeck(largePool, 8888111, 40, excluded).map((c) => c.id)
      const deviceB = buildPacedDeck(largePool, 8888111, 40, excluded).map((c) => c.id)

      expect(deviceA).toEqual(deviceB)
    })

    it('xử lý an toàn khi một tier thiếu quota hoặc custom deck nhỏ hơn deckSize', () => {
      const unevenPool = makeSampleCards({ t1: 2, t2: 20, t3: 8 })
      const deck25 = buildPacedDeck(unevenPool, 555, 25)
      expect(deck25).toHaveLength(25)
      expect(new Set(deck25.map((c) => c.id)).size).toBe(25)

      const tinyDeck = makeSampleCards({ t1: 3, t2: 4, t3: 2 })
      const deckTiny = buildPacedDeck(tinyDeck, 555, 25)
      expect(deckTiny).toHaveLength(9)
      expect(new Set(deckTiny.map((c) => c.id)).size).toBe(9)
    })
  })

  describe('resolveCardVariables', () => {
    const p1 = makePlayer('u1', 'Minh', 'male')
    const p2 = makePlayer('u2', 'Lan', 'female')
    const p3 = makePlayer('u3', 'Hùng', 'male')
    const p4 = makePlayer('u4', 'Vy', 'female')
    const allPlayers = [p1, p2, p3, p4]

    it('giải tất định {player}, {nextPlayer}, {randomPlayer}, {oppositeGender} giống nhau giữa các máy', () => {
      const template =
        '{player} chạm ly cùng {nextPlayer}, rủ {randomPlayer} và nhìn thẳng mắt {oppositeGender}!'

      const deviceA = resolveCardVariables(template, p1, allPlayers, p2, 13579, 4)
      const deviceB = resolveCardVariables(template, p1, allPlayers, p2, 13579, 4)

      expect(deviceA).toBe(deviceB)
      expect(deviceA).toContain('Minh chạm ly cùng Lan')
      expect(deviceA).not.toContain('{player}')
      expect(deviceA).not.toContain('{nextPlayer}')
      expect(deviceA).not.toContain('{randomPlayer}')
      expect(deviceA).not.toContain('{oppositeGender}')
    })

    it('chọn đúng người khác giới cho {oppositeGender} khi bàn có người khác giới tính', () => {
      const template = '{oppositeGender}'
      for (let idx = 0; idx < 20; idx++) {
        const pickedForMale = resolveCardVariables(template, p1, allPlayers, p2, 999, idx)
        expect(['Lan', 'Vy']).toContain(pickedForMale)

        const pickedForFemale = resolveCardVariables(template, p2, allPlayers, p3, 999, idx)
        expect(['Minh', 'Hùng']).toContain(pickedForFemale)
      }
    })

    it('fallback hợp lệ về {randomPlayer} khi không có người khác giới và về currentPlayer khi chỉ có 1 người', () => {
      const maleOnly = [p1, p3]
      const resolvedMaleOnly = resolveCardVariables(
        '{randomPlayer}|{oppositeGender}',
        p1,
        maleOnly,
        p3,
        42,
        2,
      )
      expect(resolvedMaleOnly).toBe('Hùng|Hùng')

      const soloOnly = [p1]
      const resolvedSolo = resolveCardVariables(
        '{player}|{nextPlayer}|{randomPlayer}|{oppositeGender}',
        p1,
        soloOnly,
        p1,
        42,
        2,
      )
      expect(resolvedSolo).toBe('Minh|Minh|Minh|Minh')
    })
  })
})
