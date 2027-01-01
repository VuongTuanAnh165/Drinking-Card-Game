export type DeckPhaseKey = 'warmup' | 'heat' | 'peak'

export interface DeckPhase {
  key: DeckPhaseKey
  label: string
  /** 0..1 share of the deck already drawn */
  ratio: number
}

const PHASE_LABELS: Record<DeckPhaseKey, string> = {
  warmup: 'Khởi động',
  heat: 'Tăng nhiệt',
  peak: 'Bùng nổ',
}

/** Mirrors the 15/50/35 quotas of buildPacedDeck so the bar colour matches the card heat. */
export function getDeckPhase(drawn: number, total: number): DeckPhase {
  if (total <= 0) return { key: 'warmup', label: PHASE_LABELS.warmup, ratio: 0 }
  const clamped = Math.min(Math.max(drawn, 0), total)
  const warmupEnd = Math.round(total * 0.15)
  const heatEnd = warmupEnd + Math.round(total * 0.5)
  const key: DeckPhaseKey = clamped <= warmupEnd ? 'warmup' : clamped <= heatEnd ? 'heat' : 'peak'
  return { key, label: PHASE_LABELS[key], ratio: clamped / total }
}

/** Number of back layers drawn behind the current card (thins out near the end). */
export function getStackLayers(cardsLeft: number): number {
  if (cardsLeft <= 0) return 0
  if (cardsLeft <= 3) return 1
  if (cardsLeft <= 10) return 2
  return 3
}

/** Small random spread (e.g. ±4%) so repeated SFX do not sound identical. */
export function vary(base: number, spread: number, rand: () => number = Math.random): number {
  return base * (1 + (rand() * 2 - 1) * spread)
}
