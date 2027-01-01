<script setup lang="ts">
import { until, useIntervalFn, useNow, useOnline, useSessionStorage } from '@vueuse/core'
import { type ComponentPublicInstance, computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import ActiveRulesBar from '~/components/game/ActiveRulesBar.vue'
import EndGameAwards from '~/components/game/EndGameAwards.vue'
import GroupPenaltyPicker from '~/components/game/GroupPenaltyPicker.vue'
import KingsCupRing from '~/components/game/KingsCupRing.vue'
import KingsCupRuleModal from '~/components/game/KingsCupRuleModal.vue'
import PlayerDrawer from '~/components/game/PlayerDrawer.vue'
import PlayingCard from '~/components/game/PlayingCard.vue'
import ReactionOverlay from '~/components/game/ReactionOverlay.vue'
import ShieldPromptModal from '~/components/game/ShieldPromptModal.vue'
import TimerOverlay from '~/components/game/TimerOverlay.vue'
import VoteModal from '~/components/game/VoteModal.vue'
import AiPromptModal from '~/components/lobby/AiPromptModal.vue'
import ProfileQuickForm from '~/components/lobby/ProfileQuickForm.vue'
import QrInviteModal from '~/components/lobby/QrInviteModal.vue'
import ScenarioDirectorPanel, { type ScenarioChoice } from '~/components/lobby/ScenarioDirectorPanel.vue'
import AudioController from '~/components/ui/AudioController.vue'
import VideoCallBar from '~/components/call/VideoCallBar.vue'
import VideoGalleryDrawer from '~/components/call/VideoGalleryDrawer.vue'
import VideoSpotlightPip from '~/components/call/VideoSpotlightPip.vue'
import VideoTile from '~/components/call/VideoTile.vue'
import type { AmbientTheme } from '~/components/ui/AmbientBackground.vue'
import { useCardNarrator } from '~/composables/useCardNarrator'
import { useFirebaseRoom } from '~/composables/useFirebaseRoom'
import { useVideoCall } from '~/composables/useVideoCall'
import { resolvePlayerPenalty } from '~/data/penalties'
import {
  type GameState,
  advanceTurn,
  completeTurnSuccess,
  computeEndGameAwards,
  confirmMateState,
  confirmRuleState,
  consumePlayerShield,
  evaluateVoteOutcome,
  getActiveOrderedPlayers,
  getNextTurnUid,
  getOrderedPlayers,
  injectHotCard,
  nextShieldHolderUid,
  quitPlayer,
  resolveCurrentCard,
  revealCurrentCard,
  togglePausePlayer,
  updatePlayerDrinkPreference,
} from '~/composables/useGameEngine'
import { useSoundAndHaptics } from '~/composables/useSoundAndHaptics'
import type { PendingPenaltyNotice } from '~/stores/gameStore'
import { useUserLocalStore } from '~/stores/userLocalStore'
import { type ActionMode, getCardActionMode, getPickerSetup, getPrimaryActionLabel } from '~/utils/cardAction'
import { fireConfetti, flashScreen } from '~/utils/celebrate'
import { createId } from '~/utils/createId'
import { type JoinProfile, ROOM_ERROR_MESSAGES, ROOM_ERROR_VIEW, previewDeckSize } from '~/utils/roomSync'
import {
  type TurnRef,
  canActOnTurn,
  commitPenaltiesState,
  countedVotes,
  diffPenaltyLines,
  eligibleVoterUids,
  isSameTurn,
  openVoteState,
  settleVote,
  turnRefOf,
} from '~/utils/roomTurn'
import { CardSchema } from '~~/shared/schemas/gameSchemas'
import type { ActiveTimer, Card, Player, VoteSession } from '~~/shared/types/game'

interface ShieldPrompt {
  holderUid: string
  targetUids: string[]
  /** Shield users: excluded from direct and Cạ cứng penalties, shields spent in the same commit. */
  exemptUids: string[]
  askedUids: string[]
  turn: TurnRef
}

const route = useRoute()
const router = useRouter()
const toast = useToast()
const userStore = useUserLocalStore()
const theme = useState<AmbientTheme>('latkeo-theme', () => 'party')
const online = useOnline()
const {
  playSfx,
  vibrate,
  unlockAudio,
  setBgmTheme,
  setSmartMutedByScreen,
  screenAudioOverride,
  requestWakeLock,
  releaseWakeLock,
} = useSoundAndHaptics()
const firebaseRoom = useFirebaseRoom()
const { room, uid, me, isHost, gameState, error, actionError, isLoading, isProcessing } = firebaseRoom
const narrator = useCardNarrator()
const videoCall = useVideoCall({
  room,
  uid,
  role: 'player',
  currentTurnUid: computed(() => gameState.value?.currentTurnUid ?? null),
})
const isGalleryOpen = ref(false)
const isVideoRoom = computed(() => Boolean(room.value?.config.enableVideoCall))
const remoteAudioParticipants = computed(() =>
  videoCall.participants.value.filter((p) => !p.isLocal && Boolean(p.audioStream)),
)

function bindRemoteAudio(el: Element | ComponentPublicInstance | null, stream: MediaStream | null) {
  if (!(el instanceof HTMLAudioElement)) return
  if (el.srcObject !== stream) el.srcObject = stream
  if (stream) el.play().catch(() => undefined)
}

const code = computed(() => String(route.params.code ?? '').toUpperCase())
usePageSeo({
  title: () => `Phòng ${code.value} — LẬT KÈO`,
  description: () => `Vào phòng ${code.value} chơi LẬT KÈO cùng hội bạn: chạm link là vào, không cần đăng ký.`,
  noindex: true,
})

// ---------- Vào phòng ----------
const needsProfile = ref(false)
const isEditingProfile = ref(false)
const hasTriedJoin = ref(false)

function savedProfile(): JoinProfile | null {
  const p = userStore.profile
  if (!p.name.trim()) return null
  return {
    name: p.name,
    avatar: p.avatar,
    ...(p.gender ? { gender: p.gender } : {}),
    isNonAlcohol: p.isNonAlcohol,
    ...(p.isNonAlcohol && p.customPenaltyText?.trim() ? { customPenaltyText: p.customPenaltyText.trim() } : {}),
    // No mood chips here: everyone in the lobby sees them, and last week's mood may not suit this group
  }
}

// Kept for "Thử lại", so a tip typed before a network error is not lost
let lastProfile: JoinProfile | null = null

async function enterRoom(profile: JoinProfile) {
  hasTriedJoin.value = true
  lastProfile = profile
  const ok = await firebaseRoom.join(code.value, profile)
  needsProfile.value = !ok && error.value === 'invalid_profile'
  if (ok) void unlockAudio()
}

async function onProfileSubmit(profile: JoinProfile) {
  if (isEditingProfile.value) {
    const ok = await firebaseRoom.updateMyPlayer(profile)
    if (!ok) return
    isEditingProfile.value = false
    toast.add({ title: '✓ Đã cập nhật hồ sơ', color: 'success' })
    return
  }
  await enterRoom(profile)
}

function retryJoin() {
  const profile = lastProfile ?? savedProfile()
  if (profile) void enterRoom(profile)
  else needsProfile.value = true
}

onMounted(() => {
  // Saved profile: rejoin the same seat (or take a new one) in a single step, no form
  const profile = savedProfile()
  if (profile) void enterRoom(profile)
  else needsProfile.value = true
})

type Phase = 'loading' | 'profile' | 'error' | 'lobby' | 'playing' | 'finished'
const phase = computed<Phase>(() => {
  if (needsProfile.value && !room.value) return 'profile'
  if (error.value && error.value !== 'invalid_profile') return 'error'
  if (!room.value || !gameState.value) return 'loading'
  if (room.value.status === 'lobby') return 'lobby'
  return room.value.status
})

const canRetry = computed(() => error.value === 'network' || error.value === 'auth_failed')

// ---------- Phòng chờ ----------
const isQrOpen = ref(false)
const isTakeoverOpen = ref(false)
const isDrawerOpen = ref(false)

const orderedPlayers = computed<Player[]>(() => (gameState.value ? getOrderedPlayers(gameState.value) : []))
const activePlayers = computed<Player[]>(() => (gameState.value ? getActiveOrderedPlayers(gameState.value) : []))
const seatedPlayers = computed(() => orderedPlayers.value.filter((p) => p.status !== 'quit'))

const VIBE_LABEL: Record<string, string> = {
  chill: '🌙 Làm quen',
  party: '🎉 Quẩy',
  couple: '💘 Cặp đôi',
  spicy_18: '🌶️ 18+',
}
const configSummary = computed(() => {
  if (!room.value) return ''
  const { config } = room.value
  if (config.tableType === 'kings_cup') return "🏆 Cốc Vua · 52 lá"
  return `${VIBE_LABEL[config.vibe] ?? config.vibe} · ${previewDeckSize(room.value)} lá`
})

// ---------- AI (Host only) ----------
const isHotAiOpen = ref(false)
const hotCooldownUntil = useState<number>('latkeo-ai-hot-cooldown', () => 0)
const aiClock = useNow({ scheduler: (cb) => useIntervalFn(cb, 1000) })
const hotCooldownLeft = computed(() => Math.max(0, Math.ceil((hotCooldownUntil.value - aiClock.value.getTime()) / 1000)))
/** A hot card waits while a card is face up: injecting mid-turn would void that turn's pending actions. */
// Kept per room in sessionStorage so an F5 on the host phone does not lose the AI card (re-validated on read)
const pendingHotCard = useSessionStorage<Card | null>(() => `latkeo-hot-card-${code.value}`, null, {
  initOnMounted: true,
  serializer: {
    read: (raw) => {
      try {
        const parsed = CardSchema.safeParse(JSON.parse(raw))
        return parsed.success ? parsed.data : null
      } catch {
        return null
      }
    },
    write: (value) => JSON.stringify(value),
  },
})

const tableMode = computed(() => (isVideoRoom.value ? 'online_video' : 'online_room'))

const isDirecting = ref(false)

/** Waits for a running write instead of using guard(), which would silently drop a finished screenplay. */
async function onScenario(choice: ScenarioChoice): Promise<boolean> {
  await until(isProcessing).toBe(false)
  return firebaseRoom.setLobbyScenario(choice)
}

async function flushHotCard() {
  const card = pendingHotCard.value
  const state = gameState.value
  if (!card || !isHost.value || !state || state.status !== 'playing' || state.isCardFlipped || isProcessing.value) return
  const ok = await firebaseRoom.applyAction((s) => (s.status === 'playing' && !s.isCardFlipped ? injectHotCard(s, card) : s))
  if (ok) {
    pendingHotCard.value = null
    toast.add({ title: '⚡ Kèo nóng đã vào bàn!', description: 'Lượt rút kế tiếp sẽ trúng kèo này.', color: 'warning' })
  }
}

function onHotCard(cards: Card[]) {
  const card = cards[0]
  if (!card) return
  pendingHotCard.value = card
  if (gameState.value?.isCardFlipped) toast.add({ title: '⚡ Kèo nóng sẽ vào bàn ngay khi lượt này chốt xong', color: 'neutral' })
  void flushHotCard()
}

watch(() => [gameState.value?.isCardFlipped, gameState.value?.status, isProcessing.value], () => void flushHotCard())

async function onStartGame() {
  if (activePlayers.value.length < 2) return
  await unlockAudio()
  const ok = await firebaseRoom.startGame()
  if (ok) playSfx('shuffle')
}

async function leaveRoom() {
  narrator.stopSpeaking()
  await videoCall.leaveCall()
  // Leaving the lobby frees the seat (no ghost player); mid-game seats stay for reconnect / Skip AFK
  if (room.value?.status === 'lobby' && me.value && me.value.status !== 'quit') await firebaseRoom.quitLobbySeat(uid.value)
  firebaseRoom.leave()
  void router.push('/')
}

function onRemoveOffline(player: Player) {
  void guard(async () => {
    const ok = await firebaseRoom.quitLobbySeat(player.id)
    if (ok) toast.add({ title: `Đã mời ${player.name} ra khỏi phòng chờ`, color: 'neutral' })
  })
}

async function confirmTakeover() {
  isTakeoverOpen.value = false
  const ok = await firebaseRoom.takeoverHost()
  if (ok) toast.add({ title: '👑 Bạn đang giữ quyền chủ phòng', color: 'success' })
}

// ---------- Bàn chơi ----------
const resolved = computed(() => (gameState.value ? resolveCurrentCard(gameState.value) : null))
const currentPlayer = computed<Player | null>(
  () => (gameState.value ? (gameState.value.playersMap[gameState.value.currentTurnUid] ?? null) : null),
)
const nextPlayer = computed<Player | null>(() => {
  const g = gameState.value
  return g ? (g.playersMap[getNextTurnUid(g)] ?? null) : null
})
const isKingsCup = computed(() => gameState.value?.config.tableType === 'kings_cup')
const isMyTurn = computed(() => gameState.value?.currentTurnUid === uid.value)
const canAct = computed(() =>
  Boolean(gameState.value && room.value && canActOnTurn(gameState.value, room.value.hostId, uid.value)),
)
const actionMode = computed<ActionMode>(() => getCardActionMode(resolved.value?.card))
const isKingExplosion = computed(() => actionMode.value === 'king' && (gameState.value?.kingsCupDrawnKings ?? 0) >= 4)
const primaryLabel = computed(() => getPrimaryActionLabel(actionMode.value, isKingExplosion.value))
const canTakePenalty = computed(() => actionMode.value === 'task' || actionMode.value === 'vote')
const timerSeconds = computed(() => resolved.value?.card.timerSeconds ?? 0)
const showTimer = computed(
  () => Boolean(gameState.value?.isCardFlipped) && (timerSeconds.value > 0 || actionMode.value === 'bomb'),
)
const kingsCupDrawnCards = computed(() =>
  gameState.value ? gameState.value.currentCardIndex + (gameState.value.isCardFlipped ? 1 : 0) : 0,
)
const progressText = computed(() => {
  const g = gameState.value
  if (!g) return ''
  return isKingsCup.value
    ? `${kingsCupDrawnCards.value} / 52`
    : `${Math.min(g.currentCardIndex + 1, g.deck.length)} / ${g.deck.length}`
})

// Prompts only ever open on the device that is closing the turn
const pendingPicker = ref<'group' | 'bomb' | null>(null)
const pendingMate = ref(false)
const pendingRule = ref(false)
const shieldPrompt = ref<ShieldPrompt | null>(null)
const isShaking = ref(false)
const lastNotice = ref<PendingPenaltyNotice | null>(null)

const pickerSetup = computed(() =>
  getPickerSetup(resolved.value?.card, activePlayers.value, pendingPicker.value === 'bomb'),
)
const shieldHolder = computed<Player | null>(() =>
  shieldPrompt.value && gameState.value ? (gameState.value.playersMap[shieldPrompt.value.holderUid] ?? null) : null,
)
const activeVote = computed<VoteSession | null>(() => gameState.value?.activeVote ?? null)
const voteTargetParticipant = computed(() => {
  const targetUid = activeVote.value?.targetPlayerId
  if (!targetUid || !videoCall.isInCall.value) return null
  return videoCall.participants.value.find((p) => p.uid === targetUid) ?? null
})
const voteEligibleUids = computed(() =>
  gameState.value && activeVote.value ? eligibleVoterUids(gameState.value, activeVote.value) : [],
)
const isAnyModalOpen = computed(
  () =>
    Boolean(pendingPicker.value) ||
    pendingMate.value ||
    pendingRule.value ||
    Boolean(shieldPrompt.value) ||
    Boolean(activeVote.value) ||
    isDrawerOpen.value ||
    isHotAiOpen.value ||
    isGalleryOpen.value,
)
const waitingText = computed(() => {
  const name = currentPlayer.value ? `${currentPlayer.value.avatar} ${currentPlayer.value.name}` : 'người chơi'
  return gameState.value?.isCardFlipped ? `⏳ Đang chờ ${name} chốt kèo...` : `⏳ Đang chờ ${name} lật bài...`
})

// Drunk-proof: swallows the second tap of a double tap on every turn-changing button
const isActionLocked = ref(false)
async function guard(fn: () => unknown) {
  if (isActionLocked.value || isProcessing.value) return
  isActionLocked.value = true
  try {
    await fn()
  } finally {
    setTimeout(() => {
      isActionLocked.value = false
    }, 450)
  }
}

/** Runs a pure engine transition in a transaction, only if the turn it was computed for is still current. */
function runOnTurn(turn: TurnRef, mutate: (state: GameState) => GameState): Promise<boolean> {
  return firebaseRoom.applyAction((state) => (isSameTurn(state, turn) ? mutate(state) : state))
}

function currentTurn(): TurnRef | null {
  return gameState.value ? turnRefOf(gameState.value) : null
}

function runNow(mutate: (state: GameState) => GameState): Promise<boolean> {
  const turn = currentTurn()
  return turn ? runOnTurn(turn, mutate) : Promise.resolve(false)
}

function onFlip() {
  if (!canAct.value) return
  void guard(async () => {
    await unlockAudio()
    await runNow((s) => (s.isCardFlipped ? s : revealCurrentCard(s)))
  })
}

/** Asks every shield holder about to be hit, one at a time, then commits shields + penalties in one write. */
function askShieldOrCommit(turn: TurnRef, targetUids: string[], exemptUids: string[], askedUids: string[]) {
  const g = gameState.value
  if (!g) return
  const holderUid = nextShieldHolderUid(g, targetUids, exemptUids, askedUids)
  if (holderUid) {
    shieldPrompt.value = { holderUid, targetUids, exemptUids, askedUids: [...askedUids, holderUid], turn }
    return
  }
  shieldPrompt.value = null
  void runOnTurn(turn, (s) => {
    if (!s.isCardFlipped) return s
    const shielded = exemptUids.reduce((acc, holder) => consumePlayerShield(acc, holder), s)
    return commitPenaltiesState(shielded, targetUids, exemptUids)
  })
}

function startPenalty(targetUids: readonly string[]) {
  const turn = currentTurn()
  if (turn && targetUids.length > 0) askShieldOrCommit(turn, [...new Set(targetUids)], [], [])
}

function onShieldDecide(useShield: boolean) {
  const prompt = shieldPrompt.value
  if (!prompt) return
  void guard(() => {
    if (useShield) playSfx('clink')
    askShieldOrCommit(
      prompt.turn,
      useShield ? prompt.targetUids.filter((id) => id !== prompt.holderUid) : prompt.targetUids,
      useShield ? [...prompt.exemptUids, prompt.holderUid] : prompt.exemptUids,
      prompt.askedUids,
    )
  })
}

function onPrimaryAction() {
  const g = gameState.value
  const card = resolved.value?.card
  if (!canAct.value || !g || !card) return
  void guard(async () => {
    switch (actionMode.value) {
      case 'vote':
        await runNow((s) => openVoteState(s, createId(), card.id))
        return
      case 'bomb':
        pendingPicker.value = 'bomb'
        return
      case 'picker':
        pendingPicker.value = 'group'
        return
      case 'mate':
        pendingMate.value = true
        return
      case 'rule':
        pendingRule.value = true
        return
      case 'self':
        startPenalty([g.currentTurnUid])
        return
      case 'king':
        if (isKingExplosion.value) {
          startPenalty([g.currentTurnUid])
          return
        }
        playSfx('clink')
        await runNow((s) => (s.isCardFlipped ? completeTurnSuccess(s) : s))
        return
      default:
        if (actionMode.value === 'task') playSfx('fanfare')
        await runNow((s) => (s.isCardFlipped ? completeTurnSuccess(s) : s))
    }
  })
}

function onTakePenalty() {
  const g = gameState.value
  if (!canAct.value || !g) return
  void guard(() => startPenalty([g.currentTurnUid]))
}

function onSwipeComplete() {
  if (actionMode.value === 'task') onPrimaryAction()
}

function onSwipePenalty() {
  if (canTakePenalty.value) onTakePenalty()
}

function onPickerConfirm(uids: string[]) {
  void guard(async () => {
    pendingPicker.value = null
    if (uids.length > 0) startPenalty(uids)
    else await runNow((s) => (s.isCardFlipped ? advanceTurn(s) : s))
  })
}

function onConfirmMate(mateUid: string) {
  void guard(async () => {
    pendingMate.value = false
    await runNow((s) => (s.isCardFlipped ? confirmMateState(s, mateUid) : s))
  })
}

function onConfirmRule(title: string, text: string) {
  void guard(async () => {
    pendingRule.value = false
    await runNow((s) => (s.isCardFlipped ? confirmRuleState(s, title, text) : s))
  })
}

function onBombExpired() {
  vibrate([200, 80, 200])
  if (canAct.value) pendingPicker.value = 'bomb'
}

function onTimerStarted(timer: Omit<ActiveTimer, 'startedByUid'>) {
  void runNow((s) => ({ ...s, activeTimer: { ...timer, startedByUid: uid.value } }))
}

function onTimerStopped() {
  void runNow((s) => ({ ...s, activeTimer: null }))
}

// ---------- Vote 8s ----------
async function onVoteCast(choice: 'pass' | 'fail') {
  const vote = activeVote.value
  if (!vote || isActionLocked.value) return
  isActionLocked.value = true
  try {
    await firebaseRoom.castVote(vote.voteId, choice)
  } finally {
    isActionLocked.value = false
  }
}

const settlingVoteId = ref('')

/**
 * Closes the vote in a transaction: settleVote returns null once someone else closed it, so the turn owner and
 * the host racing at the 8s mark produce exactly one result. Retries while a local lock is busy.
 */
async function settleVoteOnce(voteId: string) {
  if (settlingVoteId.value === voteId) return
  settlingVoteId.value = voteId
  try {
    for (let attempt = 0; attempt < 5 && activeVote.value?.voteId === voteId; attempt++) {
      const out: { shieldTarget: string | null } = { shieldTarget: null }
      const ok = await firebaseRoom.applyAction((s) => {
        const settled = settleVote(s, voteId)
        out.shieldTarget = settled?.needsShieldPrompt ? (s.activeVote?.targetPlayerId ?? null) : null
        return settled?.state ?? s
      })
      if (ok) {
        if (out.shieldTarget) startPenalty([out.shieldTarget])
        return
      }
      await new Promise((resolve) => setTimeout(resolve, 800))
    }
  } finally {
    settlingVoteId.value = ''
  }
}

function onVoteSettle(voteId: string) {
  if (isHost.value || canAct.value) void settleVoteOnce(voteId)
}

// Everyone has voted: no need to wait out the 8s
watch(
  () => {
    const g = gameState.value
    return g && activeVote.value ? Object.keys(countedVotes(g, activeVote.value)).length : -1
  },
  (count) => {
    const vote = activeVote.value
    if (vote && canAct.value && count > 0 && count >= voteEligibleUids.value.length) void settleVoteOnce(vote.voteId)
  },
)

// Result toast on every device, from the last ballots this device saw
let lastSeenVote: VoteSession | null = null
watch(activeVote, (vote) => {
  const closed = lastSeenVote
  lastSeenVote = vote
  if (!closed || vote?.voteId === closed.voteId || !gameState.value) return
  const result = evaluateVoteOutcome(countedVotes(gameState.value, closed)).result
  playSfx(result === 'fail' ? 'alarm-boom' : 'fanfare')
  toast.add({
    title: result === 'fail' ? '👎 Cả bàn chốt: PHẠT! (Hòa là Phạt)' : '👍 Cả bàn chốt: ĐẠT!',
    color: result === 'fail' ? 'error' : 'success',
  })
})

// ---------- Reaction ----------
async function onReaction(emoji: string) {
  await firebaseRoom.sendReaction(emoji)
}

// ---------- Quản lý người chơi ----------
const manageableUids = computed(() => (isHost.value ? orderedPlayers.value.map((p) => p.id) : [uid.value]))

function onTogglePause(targetUid: string) {
  void guard(() => firebaseRoom.applyAction((s) => togglePausePlayer(s, targetUid)))
}

function onQuitPlayer(targetUid: string) {
  void guard(() => firebaseRoom.applyAction((s) => quitPlayer(s, targetUid)))
}

function onSetDrinkMode(targetUid: string, isNonAlcohol: boolean, customPenaltyText?: string) {
  void firebaseRoom.applyAction((s) => updatePlayerDrinkPreference(s, targetUid, isNonAlcohol, customPenaltyText))
}

function onEndGame() {
  isDrawerOpen.value = false
  void guard(() =>
    firebaseRoom.applyAction((s) =>
      s.status === 'playing'
        ? { ...s, status: 'finished', isCardFlipped: false, activeTimer: null, activeVote: null }
        : s,
    ),
  )
}

const awards = computed(() => (gameState.value ? computeEndGameAwards(gameState.value) : []))

// ---------- MC Đọc bài Tiếng Việt (tự dừng khi đổi thẻ & tự mute mềm mic khi đang gọi) ----------
const speechParams = computed(() => {
  const g = gameState.value
  const res = resolved.value
  const player = currentPlayer.value
  if (!g || !res || !player) return null
  const pen = resolvePlayerPenalty(player, g.config.defaultPenalty, res.card.penaltyWeight ?? 2, res.card.id.length)
  return {
    card: res.card,
    resolvedTitle: res.resolvedTitle,
    resolvedContent: res.resolvedContent,
    penaltyText: pen.text,
  }
})

let autoSpeakTimer: ReturnType<typeof setTimeout> | null = null
function clearAutoSpeak() {
  if (autoSpeakTimer !== null) {
    clearTimeout(autoSpeakTimer)
    autoSpeakTimer = null
  }
}

function onToggleSpeak() {
  if (!speechParams.value) return
  narrator.toggleCardSpeech(speechParams.value)
}

watch(
  () => narrator.lastError.value,
  (msg) => {
    if (msg) toast.add({ title: msg, color: 'neutral' })
  },
)

watch(
  () => [gameState.value?.isCardFlipped, resolved.value?.card.id, gameState.value?.status] as const,
  ([flipped, cardId, status], prev) => {
    clearAutoSpeak()
    if (!flipped || status !== 'playing' || cardId !== prev?.[1]) {
      narrator.stopSpeaking()
    }
    if (flipped && status === 'playing' && !prev?.[0] && userStore.audioPrefs.ttsAutoRead && speechParams.value) {
      const snapshot = speechParams.value
      autoSpeakTimer = setTimeout(() => {
        void narrator.speakCard(snapshot)
      }, 320)
    }
  },
)

// ---------- Đồng bộ hiệu ứng trên mọi máy ----------
function shakeScreen() {
  isShaking.value = true
  setTimeout(() => {
    isShaking.value = false
  }, 700)
}

watch(
  () => room.value?.config,
  (config) => {
    if (!config) return
    theme.value = config.tableType === 'kings_cup' ? 'kings_cup' : config.vibe
    setBgmTheme(theme.value)
  },
  { immediate: true },
)

// Smart Audio Routing: a manual "bật lại tiếng" wins only until the TV switches its sound again
watch(
  () => room.value?.hasScreenAudio,
  (hasScreenAudio, prev) => {
    if (hasScreenAudio === undefined) return
    screenAudioOverride.value = false
    setSmartMutedByScreen(hasScreenAudio)
    if (hasScreenAudio) {
      toast.add({
        title: '📺 TV đang phát âm thanh',
        description: 'Máy bạn chuyển sang Chỉ Rung để khỏi vọng tiếng. Muốn nghe lại thì mở nút âm thanh.',
        color: 'info',
      })
    } else if (prev) {
      toast.add({ title: '🔊 TV đã tắt tiếng, máy bạn phát âm lại bình thường', color: 'neutral' })
    }
  },
  { immediate: true },
)

watch(actionError, (code) => {
  if (code) toast.add({ title: ROOM_ERROR_MESSAGES[code], color: 'error' })
})

watch(gameState, (next, prev) => {
  if (!next || !prev) return
  if (
    next.status === 'playing' &&
    next.currentTurnUid === uid.value &&
    (prev.currentTurnUid !== uid.value || prev.status !== 'playing')
  ) {
    vibrate([80, 60, 80])
    playSfx('clink')
    toast.add({ title: '🫵 Tới lượt bạn rồi!', color: 'info' })
  }
  if (prev.status === 'lobby') return

  // Turn moved: prompts computed for the old turn are void
  const turnKey = (s: GameState) => `${s.currentTurnUid}|${s.currentCardIndex}|${s.hotCardsQueue.length}`
  if (turnKey(next) !== turnKey(prev)) {
    pendingPicker.value = null
    pendingMate.value = false
    pendingRule.value = false
    shieldPrompt.value = null
  }

  if (next.isCardFlipped && !prev.isCardFlipped) {
    playSfx('flip')
    const card = resolveCurrentCard(next)?.card
    if (card) userStore.recordPlayedCards([card.id])
  }
  if (next.turnDirection !== prev.turnDirection) {
    playSfx('swipe')
    toast.add({ title: '🔄 Đảo chiều! Vòng chơi quay ngược lại.', color: 'warning' })
  }
  if (next.kingsCupDrawnKings === 4 && prev.kingsCupDrawnKings < 4) {
    playSfx('alarm-boom')
    flashScreen('rgba(250, 204, 21, 0.85)')
    shakeScreen()
    void fireConfetti(['#eab308', '#facc15', '#fde68a', '#10b981'], 1.3)
  }

  const lines = diffPenaltyLines(prev, next, resolveCurrentCard(prev)?.card)
  if (lines.length > 0) {
    lastNotice.value = { lines }
    playSfx('stamp')
    toast.add({
      title: '🍻 Chốt phạt',
      description: lines.map((l) => `${l.avatar} ${l.name}: ${l.icon} ${l.text}`).join(' · '),
      color: 'warning',
    })
  }

})

watch(
  () => room.value?.status,
  (status, prevStatus) => {
    if (status === 'playing') void requestWakeLock()
    if (status === 'finished' && prevStatus === 'playing') {
      playSfx('fanfare')
      flashScreen('rgba(236, 72, 153, 0.6)', 0.4)
      void fireConfetti(['#06b6d4', '#ec4899', '#eab308'])
      void releaseWakeLock()
    }
  },
)

onBeforeUnmount(() => {
  clearAutoSpeak()
  narrator.stopSpeaking()
  void videoCall.leaveCall()
  void releaseWakeLock()
  // Audio routing state is app-wide: leaving the room must not keep 1-device play muted
  screenAudioOverride.value = false
  setSmartMutedByScreen(false)
})
</script>

<template>
  <ClientOnly>
    <template #fallback>
      <div class="flex flex-1 items-center justify-center text-sm text-zinc-400">Đang mở phòng...</div>
    </template>

    <div class="flex min-h-full flex-1 flex-col">
      <!-- Banner mất mạng -->
      <div
        v-if="!online"
        role="status"
        class="sticky top-0 z-50 bg-amber-500 px-4 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2 text-center text-xs font-extrabold text-zinc-950"
      >
        📶 Mất mạng — đang chờ kết nối lại, thao tác sẽ đồng bộ khi có mạng.
      </div>

      <!-- Đang tải: skeleton -->
      <section
        v-if="phase === 'loading'"
        class="mx-auto flex w-full max-w-md flex-1 flex-col gap-3 px-5 pt-[max(1.5rem,env(safe-area-inset-top))]"
        aria-busy="true"
      >
        <div class="h-10 w-40 animate-pulse rounded-xl bg-white/10" />
        <div class="h-24 animate-pulse rounded-2xl bg-white/10" />
        <div v-for="i in 3" :key="i" class="h-14 animate-pulse rounded-2xl bg-white/5" />
        <p class="pt-2 text-center text-sm text-zinc-400">
          {{ isLoading || !hasTriedJoin ? `Đang vào phòng ${code}...` : 'Đang đồng bộ bàn chơi...' }}
        </p>
      </section>

      <!-- Hồ sơ nhanh trước khi vào phòng -->
      <section
        v-else-if="phase === 'profile'"
        class="mx-auto flex w-full max-w-md flex-1 flex-col justify-end gap-4 px-5 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))]"
      >
        <div class="text-center">
          <p class="text-xs font-extrabold uppercase tracking-[0.25em] text-zinc-400">Phòng</p>
          <p class="font-mono text-4xl font-black tracking-[0.25em] text-white">{{ code }}</p>
          <p class="mt-2 text-sm text-zinc-300">Chọn tên & avatar là vào bàn ngay, không cần đăng ký.</p>
        </div>
        <p v-if="error === 'invalid_profile'" class="text-center text-xs font-semibold text-amber-300">
          {{ ROOM_ERROR_MESSAGES.invalid_profile }}
        </p>
        <ProfileQuickForm submit-label="🚪 Vào phòng" :busy="isLoading" @submit="onProfileSubmit" />
      </section>

      <!-- Lỗi -->
      <section
        v-else-if="phase === 'error' && error"
        class="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-4 px-6 text-center pb-[max(1rem,env(safe-area-inset-bottom))]"
      >
        <div class="text-6xl">{{ ROOM_ERROR_VIEW[error].icon }}</div>
        <div>
          <h1 class="text-2xl font-black text-white">{{ ROOM_ERROR_VIEW[error].title }}</h1>
          <p class="mt-1 text-sm text-zinc-400">{{ ROOM_ERROR_MESSAGES[error] }}</p>
        </div>
        <div class="w-full max-w-xs space-y-2.5">
          <button
            v-if="canRetry"
            type="button"
            class="min-h-14 w-full rounded-2xl bg-gradient-to-r from-cyan-400 to-pink-500 text-base font-black text-zinc-950 transition active:translate-y-0.5 disabled:opacity-50"
            :disabled="isLoading"
            @click="retryJoin"
          >
            🔁 Thử lại
          </button>
          <NuxtLink
            v-else-if="error === 'unconfigured'"
            to="/setup"
            class="flex min-h-14 w-full items-center justify-center rounded-2xl bg-gradient-to-r from-cyan-400 to-pink-500 text-base font-black text-zinc-950"
          >
            🃏 Chơi 1 máy offline
          </NuxtLink>
          <NuxtLink
            v-else
            to="/setup?mode=room"
            class="flex min-h-14 w-full items-center justify-center rounded-2xl bg-gradient-to-r from-cyan-400 to-pink-500 text-base font-black text-zinc-950"
          >
            📡 Tạo phòng mới
          </NuxtLink>
          <NuxtLink to="/" class="flex min-h-12 items-center justify-center text-sm font-bold text-zinc-300">
            ← Về trang chủ
          </NuxtLink>
        </div>
      </section>

      <!-- Phòng chờ -->
      <section
        v-else-if="phase === 'lobby' && room"
        class="mx-auto flex w-full max-w-md flex-1 flex-col px-4 pt-[max(1rem,env(safe-area-inset-top))]"
      >
        <header class="flex items-center justify-between gap-2">
          <button
            type="button"
            class="inline-flex min-h-12 items-center rounded-2xl border border-white/15 bg-zinc-900/80 px-4 text-sm font-bold text-zinc-200"
            @click="leaveRoom"
          >
            ← Rời phòng
          </button>
          <AudioController />
        </header>

        <button
          type="button"
          class="mt-4 rounded-3xl border border-cyan-400/40 bg-cyan-500/10 p-4 text-center transition active:translate-y-0.5"
          aria-label="Mở mã QR mời bạn"
          @click="isQrOpen = true"
        >
          <p class="text-[11px] font-extrabold uppercase tracking-[0.25em] text-cyan-200">Mã phòng · chạm để mời</p>
          <p class="font-mono text-5xl font-black tracking-[0.25em] text-white">{{ room.id }}</p>
          <p class="mt-1 text-xs text-zinc-300">{{ configSummary }}</p>
        </button>

        <VideoCallBar
          v-if="isVideoRoom"
          class="mt-3"
          :render-audio-sink="false"
          :connection-state="videoCall.connectionState.value"
          :provider="videoCall.provider.value"
          :max-peers="videoCall.maxPeers.value"
          :participants="videoCall.participants.value"
          :mic-enabled="videoCall.micEnabled.value"
          :cam-enabled="videoCall.camEnabled.value"
          :is-watcher="videoCall.isWatcher.value"
          :is-busy="videoCall.isBusy.value"
          :is-in-app-warning="videoCall.isInAppWarning.value"
          :error="videoCall.error.value"
          :fallback-notice="videoCall.fallbackNotice.value"
          @join="videoCall.joinCall()"
          @join-watcher="videoCall.joinAsWatcher()"
          @leave="videoCall.leaveCall()"
          @toggle-mic="videoCall.toggleMic()"
          @toggle-cam="videoCall.toggleCam()"
          @switch-camera="videoCall.switchCamera()"
          @open-gallery="isGalleryOpen = true"
        />

        <div class="mt-4 flex items-center justify-between">
          <p class="text-xs font-extrabold uppercase tracking-wider text-zinc-400">
            Người chơi ({{ seatedPlayers.length }}) · {{ room.playerOrder.length }}/16 ghế
            <span v-if="room.playerOrder.length > seatedPlayers.length" class="normal-case tracking-normal text-zinc-500">
              (ghế đã rời vẫn giữ chỗ)
            </span>
          </p>
          <button
            v-if="me"
            type="button"
            class="min-h-12 px-2 text-xs font-bold text-cyan-300"
            @click="isEditingProfile = !isEditingProfile"
          >
            {{ isEditingProfile ? 'Đóng' : room.config.tableType === 'deck' ? '✏️ Sửa hồ sơ & mật báo' : '✏️ Sửa hồ sơ' }}
          </button>
        </div>

        <ProfileQuickForm
          v-if="isEditingProfile"
          class="mt-2"
          submit-label="Lưu hồ sơ"
          :secret-note="me?.secretNote"
          :persona-tags="me?.personaTags ?? []"
          :show-persona="room.config.tableType === 'deck'"
          :busy="false"
          @submit="onProfileSubmit"
        />

        <ul class="mt-2 flex-1 space-y-2 overflow-y-auto">
          <li
            v-for="player in seatedPlayers"
            :key="player.id"
            class="flex items-center gap-3 rounded-2xl border border-white/10 bg-zinc-900/75 px-3 py-2.5"
          >
            <span class="relative text-2xl">
              {{ player.avatar }}
              <span
                class="absolute -right-0.5 -bottom-0.5 h-3 w-3 rounded-full border-2 border-zinc-900"
                :class="player.isOnline ? 'bg-emerald-400' : 'bg-zinc-500'"
                :title="player.isOnline ? 'Đang online' : 'Đang offline'"
              />
            </span>
            <div class="min-w-0 flex-1">
              <p class="truncate text-sm font-bold text-white">
                {{ player.name }}
                <span v-if="player.id === room.hostId" class="text-xs text-amber-300">👑 Chủ phòng</span>
                <span v-if="player.id === uid" class="text-xs text-cyan-300">(Bạn)</span>
              </p>
              <p class="truncate text-[11px] text-zinc-400">
                <span v-if="player.isNonAlcohol" class="text-emerald-300">
                  🥤 {{ player.customPenaltyText || 'Không uống cồn' }}
                </span>
                <span v-else>🍻 Chơi theo luật bàn</span>
                · {{ player.isOnline ? 'Online' : 'Offline' }}
              </p>
              <p v-if="player.personaTags?.length || (player.secretNote && player.id === uid)" class="mt-1 flex flex-wrap gap-1 text-xs font-semibold">
                <span v-for="tag in player.personaTags" :key="tag" class="rounded-full bg-violet-500/20 px-2 py-0.5 text-violet-100">{{ tag }}</span>
                <!-- Own row only: a public badge would name the informant -->
                <span v-if="player.secretNote && player.id === uid" class="rounded-full bg-white/10 px-2 py-0.5 text-zinc-200">🕵️ Bạn đã gửi mật báo (chỉ bạn thấy)</span>
              </p>
            </div>
            <button
              v-if="isHost && player.id !== uid && !player.isOnline"
              type="button"
              class="min-h-12 shrink-0 rounded-xl border border-rose-400/40 bg-rose-500/10 px-3 text-xs font-extrabold text-rose-200 transition active:translate-y-0.5 disabled:opacity-50"
              :disabled="isProcessing || isActionLocked"
              :aria-label="`Mời ${player.name} ra khỏi phòng chờ`"
              @click="onRemoveOffline(player)"
            >
              Mời ra
            </button>
          </li>
        </ul>

        <ScenarioDirectorPanel
          v-if="isHost && room.config.tableType === 'deck'"
          class="mt-4"
          :vibe="room.config.vibe"
          v-model:busy="isDirecting"
          :mixed-count="previewDeckSize(room, false)"
          :players="seatedPlayers"
          :table-mode="tableMode"
          :cards="room.aiCards"
          :ai-director-only="Boolean(room.config.aiDirectorOnly)"
          :scenario-brief="room.config.scenarioBrief"
          :disabled="isProcessing || isActionLocked"
          :save="onScenario"
        />

        <!-- Vùng thao tác 1/3 dưới, luôn trong tầm tay dù bảng Đạo Diễn dài -->
        <div class="sticky bottom-0 z-10 -mx-4 mt-4 space-y-2.5 border-t border-white/10 bg-zinc-950/90 px-4 pt-3 backdrop-blur-md pb-[max(1rem,env(safe-area-inset-bottom))]">
          <ReactionOverlay :last-reaction="room.lastReaction" :disabled="!me" @send="onReaction" />
          <button
            v-if="firebaseRoom.canTakeover.value"
            type="button"
            class="min-h-12 w-full rounded-2xl border border-amber-400/50 bg-amber-500/15 text-sm font-extrabold text-amber-100"
            @click="isTakeoverOpen = true"
          >
            👑 Chủ phòng vắng mặt — Giữ phòng giúp
          </button>
          <p
            v-if="!isHost && room.aiCards.length"
            class="rounded-2xl border border-violet-400/30 bg-violet-500/10 p-3 text-center text-xs font-bold text-violet-100"
          >
            🎬 Kịch bản riêng {{ room.aiCards.length }} lá đã sẵn sàng. Ai cũng có phần!
          </p>
          <button
            v-if="isHost"
            type="button"
            class="min-h-14 w-full rounded-2xl bg-gradient-to-r from-cyan-400 to-pink-500 text-base font-black text-zinc-950 shadow-lg transition active:translate-y-0.5 disabled:opacity-40"
            :disabled="activePlayers.length < 2 || isProcessing || isDirecting"
            @click="onStartGame"
          >
            {{
              activePlayers.length < 2
                ? 'Cần ít nhất 2 người để bắt đầu'
                : isDirecting
                  ? '🎬 Chờ AI viết xong...'
                : isProcessing
                  ? 'Đang xào bài...'
                  : `🃏 Bắt đầu lật kèo (${activePlayers.length} người)`
            }}
          </button>
          <button
            v-else-if="me?.status === 'quit'"
            type="button"
            class="min-h-14 w-full rounded-2xl bg-gradient-to-r from-cyan-400 to-pink-500 text-base font-black text-zinc-950 transition active:translate-y-0.5 disabled:opacity-50"
            :disabled="isLoading"
            @click="retryJoin"
          >
            🪑 Bạn đã rời ghế — Ngồi lại vào bàn
          </button>
          <p v-else class="py-3 text-center text-sm font-bold text-zinc-300">⏳ Chờ chủ phòng bắt đầu ván...</p>
        </div>
      </section>

      <!-- Kết thúc: Bảng Phong Thần -->
      <div v-else-if="phase === 'finished'" class="flex flex-1 flex-col">
        <div v-if="isVideoRoom && videoCall.isInCall.value" class="mx-auto w-full max-w-md px-4 pt-[max(0.75rem,env(safe-area-inset-top))]">
          <VideoCallBar
            :render-audio-sink="false"
            :connection-state="videoCall.connectionState.value"
            :provider="videoCall.provider.value"
            :max-peers="videoCall.maxPeers.value"
            :participants="videoCall.participants.value"
            :mic-enabled="videoCall.micEnabled.value"
            :cam-enabled="videoCall.camEnabled.value"
            :is-watcher="videoCall.isWatcher.value"
            :is-busy="videoCall.isBusy.value"
            :is-in-app-warning="videoCall.isInAppWarning.value"
            :error="videoCall.error.value"
            :fallback-notice="videoCall.fallbackNotice.value"
            @join="videoCall.joinCall()"
            @join-watcher="videoCall.joinAsWatcher()"
            @leave="videoCall.leaveCall()"
            @toggle-mic="videoCall.toggleMic()"
            @toggle-cam="videoCall.toggleCam()"
            @switch-camera="videoCall.switchCamera()"
            @open-gallery="isGalleryOpen = true"
          />
        </div>
        <EndGameAwards
          :awards="awards"
          :players="orderedPlayers"
          :final-notice="lastNotice"
          @play-again="router.push('/setup?mode=room')"
          @go-home="leaveRoom"
        />
      </div>

      <!-- Bàn chơi -->
      <div
        v-else-if="phase === 'playing' && room && gameState && resolved && currentPlayer"
        class="flex flex-1 flex-col"
        :class="{ 'animate-shake': isShaking }"
      >
        <header class="flex items-center justify-between gap-2 px-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
          <button
            type="button"
            class="inline-flex min-h-12 items-center rounded-2xl border border-white/15 bg-zinc-900/80 px-3 font-mono text-sm font-black tracking-widest text-white"
            aria-label="Mời bạn vào phòng"
            @click="isQrOpen = true"
          >
            📲 {{ room.id }}
          </button>

          <div class="flex min-w-0 flex-1 flex-col items-center">
            <p class="text-[11px] font-extrabold uppercase tracking-[0.2em] text-zinc-400">
              {{ isKingsCup ? 'Cốc Vua' : 'Bàn Thẻ Tiệc' }}
            </p>
            <p class="flex items-center gap-1.5 text-sm font-black text-white tabular-nums">
              <span
                class="inline-block transition-transform duration-500"
                :class="gameState.turnDirection === -1 ? '-scale-x-100' : ''"
              >↻</span>
              {{ progressText }}
            </p>
          </div>

          <button
            type="button"
            aria-label="Người chơi"
            class="inline-flex min-h-12 items-center gap-1 rounded-2xl border border-white/15 bg-zinc-900/80 px-3 text-sm font-bold text-zinc-100"
            @click="isDrawerOpen = true"
          >
            👥 {{ activePlayers.length }}
          </button>
          <AudioController />
        </header>

        <!-- Dải avatar: ai online, ai đang tới lượt, ai đang nói -->
        <div class="flex gap-1.5 overflow-x-auto px-3 pt-2">
          <span
            v-for="p in seatedPlayers"
            :key="p.id"
            class="inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-1 text-xs font-bold"
            :class="[
              p.id === gameState.currentTurnUid ? 'border-cyan-300 bg-cyan-500/20 text-white' : 'border-white/10 bg-zinc-900/70 text-zinc-300',
              videoCall.activeSpeakerUid.value === p.id ? 'ring-2 ring-emerald-400/80' : '',
              p.isOnline ? '' : 'opacity-50',
              p.status === 'paused' ? 'line-through' : '',
            ]"
          >
            {{ p.avatar }} {{ p.name }}<span v-if="p.shields > 0" class="text-amber-300">🛡️{{ p.shields }}</span>
          </span>
        </div>

        <div v-if="isVideoRoom" class="px-3 pt-2">
          <VideoCallBar
            :render-audio-sink="false"
            :connection-state="videoCall.connectionState.value"
            :provider="videoCall.provider.value"
            :max-peers="videoCall.maxPeers.value"
            :participants="videoCall.participants.value"
            :mic-enabled="videoCall.micEnabled.value"
            :cam-enabled="videoCall.camEnabled.value"
            :is-watcher="videoCall.isWatcher.value"
            :is-busy="videoCall.isBusy.value"
            :is-in-app-warning="videoCall.isInAppWarning.value"
            :error="videoCall.error.value"
            :fallback-notice="videoCall.fallbackNotice.value"
            @join="videoCall.joinCall()"
            @join-watcher="videoCall.joinAsWatcher()"
            @leave="videoCall.leaveCall()"
            @toggle-mic="videoCall.toggleMic()"
            @toggle-cam="videoCall.toggleCam()"
            @switch-camera="videoCall.switchCamera()"
            @open-gallery="isGalleryOpen = true"
          />
        </div>

        <div class="space-y-2 px-3 pt-2">
          <KingsCupRing v-if="isKingsCup" :drawn-cards="kingsCupDrawnCards" :drawn-kings="gameState.kingsCupDrawnKings" />
          <ActiveRulesBar
            :active-rules="gameState.activeRules"
            :linked-pairs="gameState.linkedPairs"
            :players-map="gameState.playersMap"
          />
        </div>

        <div class="relative flex flex-1 items-center justify-center px-5 py-3">
          <VideoSpotlightPip
            v-if="isVideoRoom && videoCall.isInCall.value && videoCall.spotlightParticipant.value"
            class="absolute right-2 top-2"
            :participant="videoCall.spotlightParticipant.value"
            :current-turn-uid="gameState.currentTurnUid"
            :pinned-uid="videoCall.pinnedUid.value"
            :facing-mode="videoCall.facingMode.value"
          />
          <PlayingCard
            :card="resolved.card"
            :resolved-title="resolved.resolvedTitle"
            :resolved-content="resolved.resolvedContent"
            :current-player="currentPlayer"
            :default-penalty="gameState.config.defaultPenalty"
            :is-flipped="gameState.isCardFlipped"
            :is-hot-card="resolved.isHotCard"
            :can-interact="canAct && !isActionLocked && !isProcessing && !isAnyModalOpen"
            :drawn-count="gameState.currentCardIndex + 1"
            :total-cards="gameState.deck.length"
            :show-phases="!isKingsCup"
            :swipe-right-label="actionMode === 'task' && !activeVote ? 'Xong ✓' : ''"
            :swipe-left-label="canTakePenalty && !activeVote ? (currentPlayer.isNonAlcohol ? 'Uống 🥤' : 'Uống 🍻') : ''"
            :show-speak-button="true"
            :is-speaking="narrator.isSpeaking.value"
            :is-loading-speech="narrator.isLoadingCloud.value"
            @flip="onFlip"
            @swipe-complete="onSwipeComplete"
            @swipe-penalty="onSwipePenalty"
            @toggle-speak="onToggleSpeak"
          />
        </div>

        <!-- Vùng thao tác 1/3 dưới -->
        <div class="space-y-2.5 px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <TimerOverlay
            v-if="showTimer"
            :key="`timer-${gameState.currentCardIndex}-${gameState.hotCardsQueue.length}`"
            :preset-seconds="timerSeconds"
            :is-bomb="actionMode === 'bomb'"
            :can-control="canAct"
            :show-host-force-buttons="isHost"
            :external-timer="gameState.activeTimer"
            :card-key="resolved.card.id"
            @started="onTimerStarted"
            @stopped="onTimerStopped"
            @expired="actionMode === 'bomb' && onBombExpired()"
          />

          <ReactionOverlay :last-reaction="room.lastReaction" :disabled="!me" @send="onReaction" />

          <button
            v-if="isHost && !isKingsCup"
            type="button"
            class="mx-auto flex min-h-12 items-center rounded-full border border-amber-400/40 bg-amber-500/10 px-4 text-xs font-extrabold text-amber-100 transition active:translate-y-0.5 disabled:opacity-50"
            :disabled="hotCooldownLeft > 0 || Boolean(pendingHotCard)"
            @click="isHotAiOpen = true"
          >
            {{
              pendingHotCard
                ? '⚡ Kèo nóng đang chờ lượt tới...'
                : hotCooldownLeft > 0
                  ? `⚡ Kèo nóng hồi chiêu ${hotCooldownLeft}s`
                  : '⚡ AI Chế Kèo Nóng'
            }}
          </button>

          <button
            v-if="firebaseRoom.canSkipAfk.value"
            type="button"
            class="min-h-12 w-full rounded-2xl border border-amber-400/50 bg-amber-500/15 text-xs font-extrabold text-amber-100 disabled:opacity-50"
            :disabled="isProcessing || isActionLocked"
            @click="guard(firebaseRoom.skipAfkTurn)"
          >
            ⏭️ {{ currentPlayer.name }} đứng hình hơi lâu — Bỏ qua lượt
          </button>
          <button
            v-if="firebaseRoom.canTakeover.value"
            type="button"
            class="min-h-12 w-full rounded-2xl border border-amber-400/50 bg-amber-500/15 text-xs font-extrabold text-amber-100"
            @click="isTakeoverOpen = true"
          >
            👑 Bàn đang đứng — Giữ quyền chủ phòng giúp
          </button>

          <template v-if="canAct">
            <p v-if="!gameState.isCardFlipped" class="text-center text-xs text-zinc-400">
              <template v-if="isMyTurn">🫵 Lượt của bạn!</template>
              <template v-else>👑 Bạn là chủ phòng, có thể lật thay {{ currentPlayer.name }}.</template>
              <template v-if="nextPlayer && nextPlayer.id !== currentPlayer.id"> · Kế tiếp: {{ nextPlayer.name }}</template>
            </p>

            <button
              v-if="!gameState.isCardFlipped"
              type="button"
              class="min-h-14 w-full rounded-2xl bg-gradient-to-r from-cyan-400 to-pink-500 text-base font-black text-zinc-950 shadow-lg transition active:translate-y-0.5 disabled:opacity-50"
              :disabled="isActionLocked || isProcessing"
              :aria-busy="isActionLocked || isProcessing"
              @click="onFlip"
            >
              🃏 Lật bài
            </button>

            <template v-else>
              <div class="flex gap-2.5">
                <button
                  v-if="canTakePenalty"
                  type="button"
                  class="min-h-14 flex-1 rounded-2xl border border-rose-400/50 bg-rose-500/15 text-sm font-extrabold text-rose-100 transition active:translate-y-0.5 disabled:opacity-50"
                  :disabled="isActionLocked || isProcessing || Boolean(activeVote)"
                  @click="onTakePenalty"
                >
                  {{ currentPlayer.isNonAlcohol ? '🥤' : '🍻' }} Chịu phạt
                </button>
                <button
                  type="button"
                  class="min-h-14 flex-[2] rounded-2xl text-sm font-black transition active:translate-y-0.5 disabled:opacity-50"
                  :class="
                    isKingExplosion
                      ? 'bg-gradient-to-r from-amber-300 to-yellow-500 text-zinc-950 animate-heartbeat'
                      : 'bg-gradient-to-r from-emerald-400 to-cyan-400 text-zinc-950'
                  "
                  :disabled="isActionLocked || isProcessing || Boolean(activeVote)"
                  :aria-busy="isActionLocked || isProcessing"
                  @click="onPrimaryAction"
                >
                  {{ primaryLabel }}
                </button>
              </div>
              <p v-if="actionMode === 'task'" class="text-center text-[11px] text-zinc-500">
                Vuốt phải để hoàn thành · Vuốt trái để chịu phạt
              </p>
            </template>
          </template>
          <p v-else class="py-3 text-center text-sm font-bold text-zinc-300">{{ waitingText }}</p>
        </div>

        <GroupPenaltyPicker
          :open="Boolean(pendingPicker)"
          :players="orderedPlayers"
          :single-select="pickerSetup.singleSelect"
          :preselected-uids="pickerSetup.preselectedUids"
          :title="pickerSetup.title"
          :description="pickerSetup.description"
          @confirm="onPickerConfirm"
        />

        <KingsCupRuleModal
          :open="pendingMate || pendingRule"
          :mode="pendingMate ? 'mate' : 'new_rule'"
          :players="orderedPlayers"
          :current-turn-uid="gameState.currentTurnUid"
          @confirm-mate="onConfirmMate"
          @confirm-rule="onConfirmRule"
        />

        <ShieldPromptModal :open="Boolean(shieldPrompt)" :holder="shieldHolder" @decide="onShieldDecide" />

        <VoteModal
          :vote="activeVote"
          :players-map="gameState.playersMap"
          :eligible-uids="voteEligibleUids"
          :my-uid="uid"
          :is-host="isHost"
          :busy="isActionLocked"
          @cast="onVoteCast"
          @settle="onVoteSettle"
          @expired="onVoteSettle"
        >
          <template #spotlight>
            <div v-if="voteTargetParticipant" class="mx-auto w-44 aspect-[4/3]">
              <VideoTile
                class="h-full w-full"
                :participant="voteTargetParticipant"
                :mirror="voteTargetParticipant.isLocal && videoCall.facingMode.value === 'user'"
                badge="📹 Kiểm chứng trực tiếp"
              />
            </div>
          </template>
        </VoteModal>

        <PlayerDrawer
          v-model:open="isDrawerOpen"
          :players="orderedPlayers"
          :current-turn-uid="gameState.currentTurnUid"
          :allow-add-late="false"
          :manageable-uids="manageableUids"
          :can-end-game="isHost"
          @toggle-pause="onTogglePause"
          @quit-player="onQuitPlayer"
          @set-drink-mode="onSetDrinkMode"
          @end-game="onEndGame"
        />
      </div>

      <!-- Trạng thái hiếm: dữ liệu lá bài hỏng giữa ván -->
      <section
        v-else-if="phase === 'playing'"
        class="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center"
      >
        <div class="text-5xl">⚠️</div>
        <h1 class="text-xl font-black text-white">Bộ bài gặp trục trặc</h1>
        <p class="text-sm text-zinc-400">Không đọc được lá bài hiện tại.</p>
        <button
          v-if="isHost"
          type="button"
          class="min-h-12 w-full max-w-xs rounded-2xl bg-amber-500 text-sm font-extrabold text-zinc-950"
          @click="onEndGame"
        >
          🏁 Chốt bàn
        </button>
        <NuxtLink to="/" class="inline-flex min-h-12 items-center text-sm font-bold text-cyan-300">← Về trang chủ</NuxtLink>
      </section>

      <!-- Persistent remote audio sink across lobby -> playing -> finished so iOS Safari never drops playback unlock -->
      <div v-if="isVideoRoom && videoCall.isInCall.value" class="sr-only" aria-hidden="true">
        <audio
          v-for="p in remoteAudioParticipants"
          :key="`room-audio-${p.uid}`"
          :ref="(el) => bindRemoteAudio(el, p.audioStream)"
          autoplay
          playsinline
        />
      </div>

      <QrInviteModal v-if="room" v-model:open="isQrOpen" :code="room.id" />

      <VideoGalleryDrawer
        v-if="isVideoRoom"
        v-model:open="isGalleryOpen"
        :participants="videoCall.participants.value"
        :provider="videoCall.provider.value"
        :max-peers="videoCall.maxPeers.value"
        :current-turn-uid="gameState?.currentTurnUid ?? null"
        :pinned-uid="videoCall.pinnedUid.value"
        :facing-mode="videoCall.facingMode.value"
        @toggle-pin="videoCall.setPinnedUid"
      />

      <AiPromptModal
        v-if="room && isHost && room.config.tableType === 'deck'"
        v-model:open="isHotAiOpen"
        purpose="hot_card"
        :vibe="room.config.vibe"
        :players="activePlayers"
        :table-mode="tableMode"
        @accept="onHotCard"
      />

      <UModal
        :open="isTakeoverOpen"
        title="👑 Giữ phòng giúp chủ phòng?"
        description="Chủ phòng có thể chỉ đang rớt mạng hoặc tắt màn hình."
        @update:open="(val: boolean) => (isTakeoverOpen = val)"
      >
        <template #body>
          <p class="text-sm text-zinc-300">
            Bàn đang đứng khá lâu nên bạn có thể nhận quyền chủ phòng để cả bàn chơi tiếp (bỏ qua lượt vắng, chốt
            vote...). Nếu chủ phòng quay lại, hãy nhắn nhau một tiếng cho vui vẻ nhé!
          </p>
        </template>
        <template #footer>
          <div class="flex w-full gap-2.5">
            <button
              type="button"
              class="min-h-12 flex-1 rounded-xl border border-white/15 bg-white/5 text-sm font-bold text-zinc-200"
              @click="isTakeoverOpen = false"
            >
              Để chờ thêm
            </button>
            <button
              type="button"
              class="min-h-12 flex-1 rounded-xl bg-amber-400 text-sm font-extrabold text-zinc-950 disabled:opacity-50"
              :disabled="isProcessing"
              @click="confirmTakeover"
            >
              Nhận giữ phòng
            </button>
          </div>
        </template>
      </UModal>
    </div>
  </ClientOnly>
</template>
