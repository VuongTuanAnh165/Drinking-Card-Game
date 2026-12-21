import { describe, expect, it } from 'vitest'
import { getDeckPhase, getStackLayers, vary } from '~/utils/deckPhase'

describe('getDeckPhase', () => {
  it('follows the 20/50/30 pacing split for a 40-card deck', () => {
    expect(getDeckPhase(1, 40).key).toBe('warmup')
    expect(getDeckPhase(8, 40).key).toBe('warmup')
    expect(getDeckPhase(9, 40).key).toBe('heat')
    expect(getDeckPhase(28, 40).key).toBe('heat')
    expect(getDeckPhase(29, 40).key).toBe('peak')
    expect(getDeckPhase(40, 40)).toEqual({ key: 'peak', label: 'Bùng nổ', ratio: 1 })
  })

  it('clamps out-of-range input and empty decks', () => {
    expect(getDeckPhase(99, 25).ratio).toBe(1)
    expect(getDeckPhase(-3, 25).ratio).toBe(0)
    expect(getDeckPhase(5, 0)).toEqual({ key: 'warmup', label: 'Khởi động', ratio: 0 })
  })
})

describe('getStackLayers', () => {
  it('thins the stack as the deck runs out', () => {
    expect([30, 10, 4, 3, 1, 0].map(getStackLayers)).toEqual([3, 2, 2, 1, 1, 0])
  })
})

describe('vary', () => {
  it('stays within the requested spread', () => {
    expect(vary(100, 0.05, () => 0)).toBeCloseTo(95)
    expect(vary(100, 0.05, () => 1)).toBeCloseTo(105)
    expect(vary(100, 0.05, () => 0.5)).toBeCloseTo(100)
  })
})
