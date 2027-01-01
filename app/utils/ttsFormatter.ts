import type { Card, CardRank, CardSuit, CardType } from '~~/shared/types/game'

const CARD_TYPE_SPEECH_LABEL: Record<CardType, string> = {
  truth: 'Thẻ Thật',
  dare: 'Thẻ Thách',
  function: 'Thẻ Chức Năng',
  global_rule: 'Luật Ngầm',
  group: 'Kèo Cả Bàn',
  duel: 'Đấu Tay Đôi',
  time_bomb: 'Bom Hẹn Giờ',
}

const RANK_SPEECH: Record<CardRank, string> = {
  A: 'Át',
  '2': 'Hai',
  '3': 'Ba',
  '4': 'Bốn',
  '5': 'Năm',
  '6': 'Sáu',
  '7': 'Bảy',
  '8': 'Tám',
  '9': 'Chín',
  '10': 'Mười',
  J: 'Giắc',
  Q: 'Quy',
  K: 'Ca',
}

const SUIT_SPEECH: Record<CardSuit, string> = {
  spades: 'Bích',
  hearts: 'Cơ',
  diamonds: 'Rô',
  clubs: 'Chuồn',
}

const PENALTY_CARD_TYPES = new Set<CardType>(['truth', 'dare', 'duel', 'time_bomb'])

/** Strips emoji/symbols and expands party abbreviations into crisp spoken Vietnamese. */
export function normalizeTextForSpeech(raw: string): string {
  return raw
    .normalize('NFC')
    .replace(/\p{Extended_Pictographic}|\uFE0F|\u200D/gu, ' ')
    .replace(/[♠♥♦♣★☆•·]/g, ' ')
    .replace(/\s*[—–]\s*/g, ', ')
    .replace(/\b25%/g, 'nhấp môi 25 phần trăm')
    .replace(/\b50%/g, 'nửa ly')
    .replace(/\b100%/g, 'cạn ly')
    .replace(/(\d+)\s*%/g, '$1 phần trăm')
    .replace(/(\d+)\s*s\b/gi, '$1 giây')
    .replace(/(\d+)\s*p\b/gi, '$1 phút')
    .replace(/\s+([.,!?;:])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim()
}

function ensureSentenceStop(text: string): string {
  if (!text) return ''
  return /[.!?…]$/.test(text) ? text : `${text}.`
}

export interface FormatCardSpeechParams {
  card: Pick<Card, 'type' | 'rank' | 'suit'>
  resolvedTitle: string
  resolvedContent: string
  penaltyText?: string
}

/**
 * Formats a flipped card into natural Vietnamese MC narration (<= 320 chars so Cloud TTS accepts it directly).
 */
export function formatCardForSpeech(params: FormatCardSpeechParams): string {
  const { card, resolvedTitle, resolvedContent, penaltyText } = params
  const prefix =
    card.rank && card.suit
      ? `Lá ${RANK_SPEECH[card.rank]} ${SUIT_SPEECH[card.suit]}`
      : CARD_TYPE_SPEECH_LABEL[card.type]

  const title = normalizeTextForSpeech(resolvedTitle)
  const content = normalizeTextForSpeech(resolvedContent)
  const cleanPenalty = penaltyText ? normalizeTextForSpeech(penaltyText) : ''

  const parts: string[] = []
  if (title) parts.push(ensureSentenceStop(`${prefix}: ${title}`))
  else parts.push(ensureSentenceStop(prefix))

  if (content) parts.push(ensureSentenceStop(content))

  if (cleanPenalty && PENALTY_CARD_TYPES.has(card.type) && !card.rank) {
    parts.push(ensureSentenceStop(`Nếu chịu phạt: ${cleanPenalty}`))
  }

  const joined = parts.join(' ').replace(/\s+/g, ' ').trim()
  if (joined.length <= 320) return joined

  // Trim gracefully at word boundary within 320 chars
  const slice = joined.slice(0, 317)
  const lastSpace = slice.lastIndexOf(' ')
  return `${(lastSpace > 200 ? slice.slice(0, lastSpace) : slice).trim()}...`
}
