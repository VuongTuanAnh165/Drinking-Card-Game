import { useIntervalFn, useNow } from '@vueuse/core'
import { signInAnonymously } from 'firebase/auth'
import {
  arrayUnion,
  doc,
  getDoc,
  increment,
  onSnapshot,
  runTransaction,
  updateDoc,
  type DocumentReference,
  type Unsubscribe,
} from 'firebase/firestore'
import type { z } from 'zod'
import type { FirebaseClient } from '~/plugins/firebase.client'
import type { Card, GameRoom, Player } from '~~/shared/types/game'
import { HostProfileInputSchema, type RoomCreateInputSchema } from '~~/shared/schemas/gameSchemas'
import { ROOM_CODE_REGEX } from '~~/shared/utils/room'
import { createId } from '~/utils/createId'
import type { GameState } from '~/composables/useGameEngine'
import {
  type JoinProfile,
  type RoomErrorCode,
  ROOM_ERROR_MESSAGES,
  buildRoomPatch,
  canSkipAfk,
  canTakeover,
  isRoomExpired,
  normalizeRoom,
  planJoin,
  planLobbyQuit,
  roomToGameState,
  skipAfkTurnState,
} from '~/utils/roomSync'

export type CreateRoomInput = Omit<z.input<typeof RoomCreateInputSchema>, 'hostUid'>
export type EditablePlayerFields = Partial<JoinProfile>

class RoomActionError extends Error {
  constructor(readonly code: RoomErrorCode) {
    super(ROOM_ERROR_MESSAGES[code])
  }
}

function toErrorCode(error: unknown): RoomErrorCode {
  if (error instanceof RoomActionError) return error.code
  const code = typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : ''
  if (code.startsWith('auth/')) return 'auth_failed'
  if (code === 'permission-denied') return 'permission_denied'
  if (code === 'not-found') return 'not_found'
  return 'network'
}

function serverMessage(error: unknown): string | undefined {
  if (typeof error !== 'object' || error === null || !('data' in error)) return undefined
  const data = error.data
  return typeof data === 'object' && data !== null && 'message' in data && typeof data.message === 'string'
    ? data.message
    : undefined
}

/**
 * Multiplayer room sync: silent anonymous auth, seat by auth.uid, realtime snapshot, dot-notation writes,
 * presence via visibilitychange/pagehide (no heartbeat), Host Skip AFK 20s and Host Takeover 30s.
 * Game actions reuse the pure useGameEngine functions inside a Firestore transaction.
 * Imports firebase/* statically: use it only from multiplayer pages so 1-device play never loads Firebase.
 */
export function useFirebaseRoom() {
  const { $firebase } = useNuxtApp()

  const room = shallowRef<GameRoom | null>(null)
  const uid = ref('')
  const error = ref<RoomErrorCode | null>(null)
  const actionError = ref<RoomErrorCode | null>(null)
  const isLoading = ref(false)
  const isProcessing = ref(false)
  /** When this device first saw the current host offline (local clock only). */
  const hostOfflineSince = ref<number | null>(null)
  // 1s UI clock for the AFK/Takeover buttons only; it never writes to Firestore
  const now = useNow({ scheduler: (cb) => useIntervalFn(cb, 1000) })

  let client: FirebaseClient | null = null
  let roomRef: DocumentReference | null = null
  let unsubscribe: Unsubscribe | null = null
  /** TV /screen view: never seated, so it must never write presence (it may share the auth uid of a player tab). */
  let isSpectator = false

  const me = computed<Player | null>(() => room.value?.playersMap[uid.value] ?? null)
  const isHost = computed(() => Boolean(room.value && uid.value && room.value.hostId === uid.value))
  const gameState = computed<GameState | null>(() => (room.value ? roomToGameState(room.value) : null))
  const isExpired = computed(() => Boolean(room.value && isRoomExpired(room.value, now.value.getTime())))
  const canSkipAfkNow = computed(() =>
    Boolean(room.value && canSkipAfk(room.value, uid.value, now.value.getTime())),
  )
  const canTakeoverNow = computed(() =>
    Boolean(room.value && canTakeover(room.value, uid.value, hostOfflineSince.value, now.value.getTime())),
  )

  /** Silent Auth: 0 forms. Only called when entering multiplayer, never in 1-device play. */
  async function ensureSilentAuth(): Promise<FirebaseClient> {
    const loaded = client ?? (await $firebase.load())
    if (!loaded) throw new RoomActionError('unconfigured')
    client = loaded
    await loaded.auth.authStateReady()
    const user = loaded.auth.currentUser ?? (await signInAnonymously(loaded.auth)).user
    uid.value = user.uid
    return loaded
  }

  /** Calls POST /api/rooms/create with the Firebase ID token; returns the 6-char room code. */
  async function createRoom(input: CreateRoomInput): Promise<string> {
    const loaded = await ensureSilentAuth()
    const token = await loaded.auth.currentUser?.getIdToken()
    if (!token) throw new RoomActionError('auth_failed')
    try {
      const res = await $fetch<{ roomCode: string }>('/api/rooms/create', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: { ...input, hostUid: uid.value },
      })
      return res.roomCode
    } catch (err) {
      throw new Error(serverMessage(err) ?? ROOM_ERROR_MESSAGES.network)
    }
  }

  function trackHostPresence(next: GameRoom) {
    const host = next.playersMap[next.hostId]
    if (!host || host.isOnline) {
      hostOfflineSince.value = null
    } else if (hostOfflineSince.value === null || room.value?.hostId !== next.hostId) {
      hostOfflineSince.value = Date.now()
    }
  }

  function setOnline(online: boolean) {
    const seat = room.value?.playersMap[uid.value]
    if (isSpectator || !roomRef || !seat || seat.status === 'quit' || seat.isOnline === online) return
    // Best-effort presence: a write lost while the tab is closing is covered by Host Skip AFK / Takeover
    updateDoc(roomRef, { [`playersMap.${uid.value}.isOnline`]: online, updatedAt: Date.now() }).catch(() => undefined)
  }

  const onVisibilityChange = () => setOnline(document.visibilityState === 'visible')
  const onPageHide = () => setOnline(false)
  const onPageShow = () => setOnline(true)

  function detachListeners() {
    unsubscribe?.()
    unsubscribe = null
    if (!import.meta.client) return
    document.removeEventListener('visibilitychange', onVisibilityChange)
    window.removeEventListener('pagehide', onPageHide)
    window.removeEventListener('pageshow', onPageShow)
  }

  function subscribe(ref: DocumentReference) {
    roomRef = ref
    detachListeners()
    unsubscribe = onSnapshot(
      ref,
      (next) => {
        if (!next.exists()) {
          room.value = null
          error.value = 'not_found'
          return
        }
        const nextRoom = normalizeRoom(next.id, next.data())
        trackHostPresence(nextRoom)
        room.value = nextRoom
        if (isRoomExpired(nextRoom, Date.now())) error.value = 'expired'
      },
      (err) => {
        error.value = toErrorCode(err)
      },
    )
  }

  /** TV / Livestream view: silent auth + realtime read only. Takes no seat and writes no presence. */
  async function spectate(code: string): Promise<boolean> {
    if (isLoading.value) return false
    leave()
    error.value = null
    const roomCode = code.trim().toUpperCase()
    if (!ROOM_CODE_REGEX.test(roomCode)) {
      error.value = 'not_found'
      return false
    }
    isLoading.value = true
    try {
      const loaded = await ensureSilentAuth()
      isSpectator = true
      subscribe(doc(loaded.db, 'rooms', roomCode))
      return true
    } catch (err) {
      error.value = toErrorCode(err)
      return false
    } finally {
      isLoading.value = false
    }
  }

  /**
   * TV only: tells the phones a screen is playing sound (Smart Audio Routing). firestore.rules lets any signed-in
   * spectator change exactly this field. The pagehide write is best effort, like presence.
   */
  async function setScreenAudio(enabled: boolean): Promise<boolean> {
    const current = room.value
    if (!roomRef || !current || current.hasScreenAudio === enabled || isRoomExpired(current, Date.now())) return false
    try {
      await updateDoc(roomRef, { hasScreenAudio: enabled, updatedAt: Date.now() })
      return true
    } catch (err) {
      actionError.value = toErrorCode(err)
      return false
    }
  }

  /** Lobby only: leave my own seat, or (host) remove an offline player. See planLobbyQuit. */
  function quitLobbySeat(targetUid: string): Promise<boolean> {
    return transact((current) => planLobbyQuit(current, uid.value, targetUid, Date.now()))
  }

  /** Joins (lobby) or reconnects to the same seat (any phase). Returns false and sets `error` on failure. */
  async function join(code: string, profile: JoinProfile): Promise<boolean> {
    if (isLoading.value) return false // double tap would attach a second snapshot listener
    leave()
    error.value = null
    const roomCode = code.trim().toUpperCase()
    if (!ROOM_CODE_REGEX.test(roomCode)) {
      error.value = 'not_found'
      return false
    }
    const parsedProfile = HostProfileInputSchema.safeParse(profile)
    if (!parsedProfile.success) {
      error.value = 'invalid_profile'
      return false
    }

    isLoading.value = true
    isSpectator = false
    try {
      const loaded = await ensureSilentAuth()
      const ref = doc(loaded.db, 'rooms', roomCode)
      const snap = await getDoc(ref)
      const current = snap.exists() ? normalizeRoom(snap.id, snap.data()) : null
      const plan = planJoin(current, uid.value, parsedProfile.data, Date.now())
      if (!plan.ok) {
        error.value = plan.error
        return false
      }

      const patch =
        plan.kind === 'join'
          ? { [`playersMap.${uid.value}`]: plan.player, playerOrder: arrayUnion(uid.value), updatedAt: Date.now() }
          : plan.patch
      if (Object.keys(patch).length > 0) await updateDoc(ref, patch)

      subscribe(ref)
      document.addEventListener('visibilitychange', onVisibilityChange)
      window.addEventListener('pagehide', onPageHide)
      window.addEventListener('pageshow', onPageShow)
      return true
    } catch (err) {
      error.value = toErrorCode(err)
      return false
    } finally {
      isLoading.value = false
    }
  }

  function leave() {
    setOnline(false)
    detachListeners()
    roomRef = null
    room.value = null
    hostOfflineSince.value = null
  }

  /** Atomic read-modify-write with an isProcessing lock (drunk-proof double taps). */
  async function transact(build: (current: GameRoom) => Record<string, unknown>): Promise<boolean> {
    const ref = roomRef
    if (!client || !ref || isProcessing.value) return false
    const db = client.db
    isProcessing.value = true
    actionError.value = null
    try {
      return await runTransaction(db, async (tx) => {
        const snap = await tx.get(ref)
        if (!snap.exists()) throw new RoomActionError('not_found')
        const current = normalizeRoom(snap.id, snap.data())
        if (isRoomExpired(current, Date.now())) throw new RoomActionError('expired')
        const patch = build(current)
        if (Object.keys(patch).length === 0) return false
        tx.update(ref, patch)
        return true
      })
    } catch (err) {
      actionError.value = toErrorCode(err)
      return false
    } finally {
      isProcessing.value = false
    }
  }

  /**
   * Applies a pure useGameEngine transition (e.g. `s => revealCurrentCard(s)`) and writes only what changed.
   * Transitions mark their own fresh effects (revealCurrentCard, confirmMateState...): wrapping them again here
   * would re-mark an effect created and already counted past by advanceTurn in the same transition.
   */
  function applyAction(mutate: (state: GameState) => GameState): Promise<boolean> {
    return transact((current) => buildRoomPatch(current, mutate(roomToGameState(current)), Date.now()))
  }

  /** Host only, lobby only: deals the seeded deck and hands the first turn to the first active player. */
  function startGame(): Promise<boolean> {
    return transact((current) => {
      if (current.hostId !== uid.value || current.status !== 'lobby') return {}
      const prev = roomToGameState(current)
      const firstUid = current.playerOrder.find((id) => current.playersMap[id]?.status === 'active') ?? ''
      return buildRoomPatch(
        current,
        {
          ...prev,
          status: prev.deck.length > 0 && firstUid ? 'playing' : 'finished',
          currentTurnUid: firstUid,
          currentCardIndex: 0,
          isCardFlipped: false,
        },
        Date.now(),
      )
    })
  }

  /** Host only, lobby only (rules freeze aiCards once the game starts): AI opening cards for every device's deck. */
  function setLobbyAiCards(cards: Card[]): Promise<boolean> {
    return transact((current) =>
      current.hostId === uid.value && current.status === 'lobby' ? { aiCards: cards, updatedAt: Date.now() } : {},
    )
  }

  function skipAfkTurn(): Promise<boolean> {
    return transact((current) =>
      canSkipAfk(current, uid.value, Date.now())
        ? buildRoomPatch(current, skipAfkTurnState(roomToGameState(current)), Date.now())
        : {},
    )
  }

  function takeoverHost(): Promise<boolean> {
    return transact((current) =>
      canTakeover(current, uid.value, hostOfflineSince.value, Date.now())
        ? { hostId: uid.value, updatedAt: Date.now() }
        : {},
    )
  }

  /**
   * Vote write touches only `activeVote.votes.<uid>` (+ re-asserts voteId), so 16 simultaneous voters never
   * conflict. A late ballot for a closed/replaced vote is dropped here and rejected by firestore.rules
   * (voteId mismatch on a vote with ballots, or a vote map missing its required fields).
   */
  async function castVote(voteId: string, choice: 'pass' | 'fail'): Promise<boolean> {
    if (!roomRef || room.value?.activeVote?.voteId !== voteId || !me.value) return false
    try {
      await updateDoc(roomRef, {
        [`activeVote.votes.${uid.value}`]: choice,
        'activeVote.voteId': voteId,
        updatedAt: Date.now(),
      })
      return true
    } catch (err) {
      actionError.value = toErrorCode(err)
      return false
    }
  }

  /**
   * Broadcasts a reaction (one field write, no transaction) and credits the player on turn via an atomic
   * `increment` on their dot path. Throttling (1.5s) is the caller's job, see reactionCooldownLeft.
   */
  async function sendReaction(emoji: string): Promise<boolean> {
    const current = room.value
    if (!roomRef || !current || !me.value) return false
    const patch: Record<string, unknown> = {
      lastReaction: { id: createId(), emoji, senderName: me.value.name },
      updatedAt: Date.now(),
    }
    const targetUid = current.currentTurnUid
    if (current.status === 'playing' && targetUid !== uid.value && current.playersMap[targetUid]) {
      patch[`playersMap.${targetUid}.stats.reactionsReceived`] = increment(1)
    }
    try {
      await updateDoc(roomRef, patch)
      return true
    } catch (err) {
      actionError.value = toErrorCode(err)
      return false
    }
  }

  /** Edits own profile fields via `playersMap.<uid>.<field>` dot paths. */
  async function updateMyPlayer(fields: EditablePlayerFields): Promise<boolean> {
    const parsed = HostProfileInputSchema.partial().safeParse(fields)
    if (!roomRef || !me.value || !parsed.success) return false
    const patch: Record<string, unknown> = { updatedAt: Date.now() }
    for (const [key, value] of Object.entries(parsed.data)) {
      if (value !== undefined) patch[`playersMap.${uid.value}.${key}`] = value
    }
    try {
      await updateDoc(roomRef, patch)
      return true
    } catch (err) {
      actionError.value = toErrorCode(err)
      return false
    }
  }

  onScopeDispose(leave)

  return {
    room,
    uid,
    me,
    isHost,
    gameState,
    error,
    actionError,
    isLoading,
    isProcessing,
    isExpired,
    canSkipAfk: canSkipAfkNow,
    canTakeover: canTakeoverNow,
    ensureSilentAuth,
    createRoom,
    join,
    spectate,
    setScreenAudio,
    quitLobbySeat,
    leave,
    applyAction,
    startGame,
    setLobbyAiCards,
    skipAfkTurn,
    takeoverHost,
    castVote,
    sendReaction,
    updateMyPlayer,
  }
}
