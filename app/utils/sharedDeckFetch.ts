import { doc, getDoc } from 'firebase/firestore'
import type { FirebaseClient } from '~/plugins/firebase.client'
import { type SharedDeckFetchResult, parseSharedDeckDoc } from '~~/shared/utils/deckShare'
import { signInSilently } from '~/utils/silentAuth'

export type SharedDeckLoadResult = SharedDeckFetchResult | { ok: false; error: 'unconfigured' | 'network' }

/**
 * 1 Firestore read: Silent Auth → getDoc(shared_decks/CODE) → zod. Imported dynamically by /studio,
 * so the Firebase SDK is only downloaded when a share link is actually opened.
 */
export async function fetchSharedDeck(
  load: () => Promise<FirebaseClient | null>,
  code: string,
  now: number,
): Promise<SharedDeckLoadResult> {
  let client: FirebaseClient | null
  try {
    client = await load()
  } catch {
    return { ok: false, error: 'network' }
  }
  if (!client) return { ok: false, error: 'unconfigured' }
  try {
    await signInSilently(client.auth)
    const snap = await getDoc(doc(client.db, 'shared_decks', code))
    return parseSharedDeckDoc(code, snap.data(), now)
  } catch {
    // Offline ('unavailable'), auth failure or a denied read: all retryable from the user's side
    return { ok: false, error: 'network' }
  }
}
