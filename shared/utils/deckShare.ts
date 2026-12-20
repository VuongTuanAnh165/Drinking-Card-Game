import { z } from 'zod'
import { CardSchema, CustomDeckImportSchema, VibeLevelSchema, type DeckShareInputSchema } from '../schemas/gameSchemas'
import type { Card, CustomDeck, SharedDeckDoc } from '../types/game'
import { ROOM_CODE_REGEX } from './room'

export const SHARE_TTL_MS = 30 * 24 * 3600_000
export const MAX_SHARE_BYTES = 20 * 1024
export const MAX_DECK_CARDS = 60
export const SHARE_IP_DAILY_LIMIT = 5
/** A .json backup of 60 long cards is ~35KB; anything far above that is not a deck file. */
export const MAX_IMPORT_FILE_BYTES = 200 * 1024

export type DeckShareInput = z.output<typeof DeckShareInputSchema>
export type ImportedDeck = z.output<typeof CustomDeckImportSchema>

/** Share codes reuse the room alphabet (no 0/O/1/I/L). */
export function isShareCode(code: string): boolean {
  return ROOM_CODE_REGEX.test(code)
}

export function jsonByteSize(value: unknown): number {
  return new TextEncoder().encode(JSON.stringify(value)).length
}

/** Card ids from files/other devices may collide with the built-in decks: every imported card gets a fresh id. */
export function reassignCardIds(cards: readonly Card[], prefix: string): Card[] {
  return cards.map((card, i) => ({ ...card, id: `${prefix}-${i + 1}` }))
}

/** The Firestore document saved by POST /api/decks/share; optional undefined fields are dropped (Firestore rejects them). */
export function buildSharedDeckDoc(params: { code: string; input: DeckShareInput; now: number }): SharedDeckDoc {
  const { code, input, now } = params
  const cards = reassignCardIds(input.cards, `share-${code.toLowerCase()}`).map(
    (card) => Object.fromEntries(Object.entries(card).filter(([, v]) => v !== undefined)) as Card,
  )
  return {
    code,
    name: input.name,
    description: input.description,
    vibe: input.vibe,
    authorName: input.authorName,
    cards,
    createdAt: now,
    expiresAt: new Date(now + SHARE_TTL_MS),
  }
}

/** Firestore Timestamp, Date or millis → millis (NaN when unreadable). */
function toMillis(value: unknown): number {
  if (value instanceof Date) return value.getTime()
  if (typeof value === 'number') return value
  if (typeof value === 'object' && value !== null && 'seconds' in value && typeof value.seconds === 'number') {
    return value.seconds * 1000
  }
  return Number.NaN
}

const SharedDeckDocSchema = z.object({
  name: z.string().min(1).max(50),
  description: z.string().max(160).default(''),
  vibe: VibeLevelSchema,
  authorName: z.string().max(24).default(''),
  cards: z.array(CardSchema).min(1).max(MAX_DECK_CARDS),
  createdAt: z.number().optional(),
})

export type SharedDeckFetchResult =
  | { ok: true; deck: Omit<CustomDeck, 'id'>; authorName: string }
  | { ok: false; error: 'not_found' | 'expired' | 'invalid' }

/** Validates a shared_decks document read straight from the client SDK. */
export function parseSharedDeckDoc(code: string, data: Record<string, unknown> | undefined, now: number): SharedDeckFetchResult {
  if (!data) return { ok: false, error: 'not_found' }
  // TTL deletion can lag up to a day behind expiresAt: an expired doc still on disk is treated as gone
  const expiresAt = toMillis(data.expiresAt)
  if (!(expiresAt > now)) return { ok: false, error: 'expired' }
  const parsed = SharedDeckDocSchema.safeParse(data)
  if (!parsed.success) return { ok: false, error: 'invalid' }
  const d = parsed.data
  return {
    ok: true,
    authorName: d.authorName,
    deck: {
      shareCode: code,
      sharedAt: expiresAt - SHARE_TTL_MS,
      name: d.name,
      description: d.description,
      vibe: d.vibe,
      cards: d.cards,
      createdAt: now,
    },
  }
}

/** First Vietnamese zod message, or a generic one for wrong types (zod's default there is English). */
export function firstIssueMessage(error: z.ZodError, fallback: string): string {
  const issue = error.issues[0]
  if (!issue || issue.code === 'invalid_type' || issue.code === 'unrecognized_keys' || issue.code === 'invalid_union') {
    return fallback
  }
  const where = issue.path[0] === 'cards' && typeof issue.path[1] === 'number' ? `Lá số ${issue.path[1] + 1}: ` : ''
  return `${where}${issue.message}`
}

export type DeckFileParseResult = { ok: true; deck: ImportedDeck } | { ok: false; message: string }

/** Parses an uploaded .json backup (size, JSON, zod) with specific Vietnamese errors. */
export function parseDeckFile(text: string, byteSize: number): DeckFileParseResult {
  if (byteSize > MAX_IMPORT_FILE_BYTES) return { ok: false, message: 'File quá nặng (tối đa 200KB). Đây có vẻ không phải file bộ bài LẬT KÈO.' }
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return { ok: false, message: 'File không đúng định dạng JSON. Hãy chọn file .json được xuất từ Studio LẬT KÈO.' }
  }
  const parsed = CustomDeckImportSchema.safeParse(raw)
  if (parsed.success) return { ok: true, deck: parsed.data }
  if (parsed.error.issues.some((i) => i.code === 'too_big' && i.path.length === 1 && i.path[0] === 'cards')) {
    return { ok: false, message: `Bộ bài trong file vượt quá ${MAX_DECK_CARDS} lá.` }
  }
  return { ok: false, message: firstIssueMessage(parsed.error, 'File bộ bài bị hỏng hoặc thiếu thông tin. Hãy xuất lại từ Studio rồi thử nhé.') }
}

/** The .json backup format: exactly the fields CustomDeckImportSchema accepts. */
export function deckToExportJson(deck: CustomDeck): string {
  const { id, shareCode, sharedAt, sharedHash, name, description, vibe, cards, createdAt } = deck
  return JSON.stringify({ id, shareCode, sharedAt, sharedHash, name, description, vibe, cards, createdAt }, null, 2)
}

/** An import matches an existing local deck by share code, or by deck id for .json backups. */
export function findDuplicateDeck(
  decks: readonly CustomDeck[],
  incoming: { id?: string; shareCode?: string },
): CustomDeck | undefined {
  return decks.find(
    (d) => (incoming.shareCode && d.shareCode === incoming.shareCode) || (incoming.id && d.id === incoming.id),
  )
}

/** Content fingerprint (card ids excluded, they are reassigned on import) to tell if a deck changed since sharing. */
export function deckContentHash(deck: Pick<CustomDeck, 'name' | 'description' | 'vibe' | 'cards'>): string {
  const text = JSON.stringify([deck.name, deck.description, deck.vibe, deck.cards.map(({ id: _id, ...rest }) => rest)])
  // FNV-1a 32-bit: change detection only, not security
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193)
  return (h >>> 0).toString(36)
}

/**
 * Hash stored with an imported deck. A .json backup keeps its own sharedHash, so edits made before export
 * still trigger the "changed since share" warning; a deck fetched by code is the shared version itself.
 */
export function importedSharedHash(
  incoming: Pick<CustomDeck, 'shareCode' | 'sharedHash' | 'name' | 'description' | 'vibe' | 'cards'>,
): string | undefined {
  if (!incoming.shareCode) return undefined
  return incoming.sharedHash ?? deckContentHash(incoming)
}

/** 18+ deck names stay hidden until this device confirmed the age gate. */
export function deckDisplayName(deck: Pick<CustomDeck, 'name' | 'vibe'>, ageVerified: boolean): string {
  return deck.vibe === 'spicy_18' && !ageVerified ? '🔞 Bộ bài 18+' : deck.name
}

/** A share code is reusable only while its Firestore doc lives (30 days from sharing). */
export function isShareActive(deck: Pick<CustomDeck, 'shareCode' | 'sharedAt'>, now: number): boolean {
  return Boolean(deck.shareCode && deck.sharedAt && deck.sharedAt + SHARE_TTL_MS > now)
}
