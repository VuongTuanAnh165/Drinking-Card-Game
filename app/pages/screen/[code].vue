<script setup lang="ts">
import { useFullscreen, useLocalStorage } from '@vueuse/core'
import { type ComponentPublicInstance, computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import ActiveRulesBar from '~/components/game/ActiveRulesBar.vue'
import EndGameAwards from '~/components/game/EndGameAwards.vue'
import KingsCupRing from '~/components/game/KingsCupRing.vue'
import PlayingCard from '~/components/game/PlayingCard.vue'
import VideoTile from '~/components/call/VideoTile.vue'
import { fireConfetti, flashScreen } from '~/utils/celebrate'
import ReactionOverlay from '~/components/game/ReactionOverlay.vue'
import TimerOverlay from '~/components/game/TimerOverlay.vue'
import type { AmbientTheme } from '~/components/ui/AmbientBackground.vue'
import { useCardNarrator } from '~/composables/useCardNarrator'
import { useFirebaseRoom } from '~/composables/useFirebaseRoom'
import { useVideoCall } from '~/composables/useVideoCall'
import { resolvePlayerPenalty } from '~/data/penalties'
import {
  computeEndGameAwards,
  evaluateVoteOutcome,
  getNextTurnUid,
  getOrderedPlayers,
  resolveCurrentCard,
} from '~/composables/useGameEngine'
import { useSoundAndHaptics } from '~/composables/useSoundAndHaptics'
import type { PendingPenaltyNotice } from '~/stores/gameStore'
import { type AudioPrefs, useUserLocalStore } from '~/stores/userLocalStore'
import { getCardActionMode } from '~/utils/cardAction'
import { ROOM_ERROR_MESSAGES, ROOM_ERROR_VIEW } from '~/utils/roomSync'
import { countedVotes, diffPenaltyLines, eligibleVoterUids } from '~/utils/roomTurn'
import type { Player, VoteSession } from '~~/shared/types/game'

/**
 * Shared TV / Livestream view: read-only spectator of the room (no seat, no playersMap write).
 * Its only write is `hasScreenAudio` (Smart Audio Routing), allowed by a dedicated firestore.rules branch.
 */
const route = useRoute()
const userStore = useUserLocalStore()
const theme = useState<AmbientTheme>('latkeo-theme', () => 'party')
const { playSfx, unlockAudio, setBgmTheme, syncBgmPlayback, stopBgm, requestWakeLock, releaseWakeLock } =
  useSoundAndHaptics()
const firebaseRoom = useFirebaseRoom()
const { room, uid, gameState, error, isLoading } = firebaseRoom
const narrator = useCardNarrator()
const videoCall = useVideoCall({
  room,
  uid,
  role: 'screen',
  currentTurnUid: computed(() => gameState.value?.currentTurnUid ?? null),
})
const { isFullscreen, toggle: toggleFullscreen } = useFullscreen()
const isTvAudioOn = ref(false)
const isTvMcOn = ref(true)
const showCamOnLivestream = ref(false)
const isVideoRoom = computed(() => Boolean(room.value?.config.enableVideoCall))
const remoteAudioParticipants = computed(() =>
  videoCall.participants.value.filter((p) => !p.isLocal && Boolean(p.audioStream)),
)
const tvAudioElements = new Map<string, HTMLAudioElement>()

function bindTvAudio(participantUid: string, el: Element | ComponentPublicInstance | null, stream: MediaStream | null) {
  if (!(el instanceof HTMLAudioElement)) {
    tvAudioElements.delete(participantUid)
    return
  }
  tvAudioElements.set(participantUid, el)
  if (el.srcObject !== stream) el.srcObject = stream
  if (stream && isTvAudioOn.value) el.play().catch(() => undefined)
}

const code = computed(() => String(route.params.code ?? '').toUpperCase())
usePageSeo({
  title: () => `Màn chiếu ${code.value} — LẬT KÈO`,
  description: 'Màn hình TV / Livestream 16:9 của bàn LẬT KÈO.',
  noindex: true,
})
useHead({
  // Every rem-based size scales with the TV width so text stays readable from ~3m (24px base on 1080p)
  htmlAttrs: { style: 'font-size: clamp(16px, 1.25vw, 48px)' },
})

/** Hides room code + QR while streaming; remembered on this TV only. */
const isLivestreamSafe = useLocalStorage('latkeo-tv-livestream-safe', false)

onMounted(() => {
  void firebaseRoom.spectate(code.value)
  void requestWakeLock()
})

type Phase = 'loading' | 'error' | 'lobby' | 'playing' | 'finished'
const phase = computed<Phase>(() => {
  if (error.value) return 'error'
  if (!room.value || !gameState.value) return 'loading'
  return room.value.status
})

const canRetry = computed(() => error.value === 'network' || error.value === 'auth_failed')

function retry() {
  void firebaseRoom.spectate(code.value)
}

// ---------- QR vào phòng ----------
const roomUrl = computed(() => (import.meta.client ? `${window.location.origin}/room/${code.value}` : ''))
const qrDataUrl = ref('')

watch(
  () => phase.value === 'lobby' && !qrDataUrl.value,
  async (needsQr) => {
    if (!needsQr || !roomUrl.value) return
    try {
      const { toDataURL } = await import('qrcode')
      qrDataUrl.value = await toDataURL(roomUrl.value, { margin: 1, width: 640, errorCorrectionLevel: 'M' })
    } catch {
      qrDataUrl.value = ''
    }
  },
  { immediate: true },
)

// ---------- Âm thanh TV ----------
// TV sound lives only for this session: the machine's own audio prefs come back when the screen closes
let machineAudioPrefs: AudioPrefs | null = null
let tvMcTimer: ReturnType<typeof setTimeout> | null = null

function clearTvMcTimer() {
  if (tvMcTimer !== null) {
    clearTimeout(tvMcTimer)
    tvMcTimer = null
  }
}

function restoreMachineAudioPrefs() {
  if (machineAudioPrefs) userStore.setAudioPrefs(machineAudioPrefs)
}

async function setTvAudio(enabled: boolean) {
  machineAudioPrefs ??= { ...userStore.audioPrefs }
  if (enabled) {
    // Browsers only start audio after a tap: this button is that tap
    const unlocked = await unlockAudio()
    if (!unlocked) return
    userStore.setAudioPrefs({ sfxEnabled: true, bgmEnabled: true })
    setBgmTheme(theme.value)
    syncBgmPlayback()
    playSfx('fanfare')
    // Resume any remote WebRTC call audio elements inside the same user gesture
    for (const audioEl of tvAudioElements.values()) {
      audioEl.muted = false
      audioEl.play().catch(() => undefined)
    }
  } else {
    clearTvMcTimer()
    userStore.setAudioPrefs({ sfxEnabled: false, bgmEnabled: false })
    narrator.stopSpeaking()
    for (const audioEl of tvAudioElements.values()) {
      audioEl.muted = true
    }
  }
  isTvAudioOn.value = enabled
  await firebaseRoom.setScreenAudio(enabled)
}

// Phones go back to normal sound when the TV tab closes; bfcache restore turns it back on
const onPageHide = () => {
  restoreMachineAudioPrefs()
  if (isTvAudioOn.value) void firebaseRoom.setScreenAudio(false)
}
const onPageShow = (event: PageTransitionEvent) => {
  if (!event.persisted || !isTvAudioOn.value) return
  userStore.setAudioPrefs({ sfxEnabled: true, bgmEnabled: true })
  void firebaseRoom.setScreenAudio(true)
}

onMounted(() => {
  window.addEventListener('pagehide', onPageHide)
  window.addEventListener('pageshow', onPageShow)
})

onBeforeUnmount(() => {
  window.removeEventListener('pagehide', onPageHide)
  window.removeEventListener('pageshow', onPageShow)
  clearTvMcTimer()
  tvAudioElements.clear()
  narrator.stopSpeaking()
  void videoCall.leaveCall()
  onPageHide()
  stopBgm()
  void releaseWakeLock()
})

// ---------- Bàn chơi ----------
const orderedPlayers = computed<Player[]>(() => (gameState.value ? getOrderedPlayers(gameState.value) : []))
const seatedPlayers = computed(() => orderedPlayers.value.filter((p) => p.status !== 'quit'))
const resolved = computed(() => (gameState.value ? resolveCurrentCard(gameState.value) : null))
const currentPlayer = computed<Player | null>(() =>
  gameState.value ? (gameState.value.playersMap[gameState.value.currentTurnUid] ?? null) : null,
)
const nextPlayer = computed<Player | null>(() => {
  const g = gameState.value
  if (!g) return null
  const next = g.playersMap[getNextTurnUid(g)]
  return next && next.id !== g.currentTurnUid ? next : null
})
const isKingsCup = computed(() => gameState.value?.config.tableType === 'kings_cup')
const actionMode = computed(() => getCardActionMode(resolved.value?.card))
const timerSeconds = computed(() => resolved.value?.card.timerSeconds ?? 0)
const showTimer = computed(
  () =>
    Boolean(gameState.value?.isCardFlipped) &&
    (timerSeconds.value > 0 || actionMode.value === 'bomb') &&
    Boolean(gameState.value?.activeTimer),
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

const VIBE_LABEL: Record<string, string> = {
  chill: '🌙 Làm quen',
  party: '🎉 Quẩy',
  couple: '💘 Cặp đôi',
  spicy_18: '🌶️ 18+',
}
const configSummary = computed(() => {
  const config = room.value?.config
  if (!config) return ''
  if (config.tableType === 'kings_cup') return '🏆 Cốc Vua · 52 lá'
  return `${VIBE_LABEL[config.vibe] ?? config.vibe} · ${config.deckSize} lá`
})

// ---------- Vote (chỉ xem) ----------
const activeVote = computed<VoteSession | null>(() => gameState.value?.activeVote ?? null)
const voteView = computed(() => {
  const g = gameState.value
  const vote = activeVote.value
  if (!g || !vote) return null
  const outcome = evaluateVoteOutcome(countedVotes(g, vote))
  return {
    target: g.playersMap[vote.targetPlayerId] ?? null,
    passCount: outcome.passCount,
    failCount: outcome.failCount,
    voted: outcome.passCount + outcome.failCount,
    eligible: eligibleVoterUids(g, vote).length,
    failVoters: outcome.failVoterUids.map((uid) => g.playersMap[uid]).filter((p): p is Player => Boolean(p)),
  }
})

// ---------- Hiệu ứng đồng bộ ----------
const lastNotice = ref<PendingPenaltyNotice | null>(null)
const isShaking = ref(false)
let noticeTimer: ReturnType<typeof setTimeout> | null = null

watch(
  () => room.value?.config,
  (config) => {
    if (!config) return
    theme.value = config.tableType === 'kings_cup' ? 'kings_cup' : config.vibe
    setBgmTheme(theme.value)
  },
  { immediate: true },
)

watch(gameState, (next, prev) => {
  if (!next || !prev) return
  if (prev.status === 'lobby' && next.status === 'playing') playSfx('shuffle')
  if (next.status === 'finished' && prev.status === 'playing') {
    playSfx('fanfare')
    flashScreen('rgba(236, 72, 153, 0.6)', 0.4)
    void fireConfetti(['#06b6d4', '#ec4899', '#eab308'], 1.3)
  }
  if (prev.status !== 'playing') return

  if (next.isCardFlipped && !prev.isCardFlipped) {
    playSfx('flip')
    clearTvMcTimer()
    if (isTvAudioOn.value && isTvMcOn.value) {
      const cardRes = resolveCurrentCard(next)
      const player = next.playersMap[next.currentTurnUid]
      if (cardRes && player) {
        const pen = resolvePlayerPenalty(player, next.config.defaultPenalty, cardRes.card.penaltyWeight ?? 2, cardRes.card.id.length)
        tvMcTimer = setTimeout(() => {
          tvMcTimer = null
          if (isTvAudioOn.value && isTvMcOn.value) {
            void narrator.speakCard(
              { card: cardRes.card, resolvedTitle: cardRes.resolvedTitle, resolvedContent: cardRes.resolvedContent, penaltyText: pen.text },
              { manual: true },
            )
          }
        }, 350)
      }
    }
  } else if (!next.isCardFlipped && prev.isCardFlipped) {
    clearTvMcTimer()
    narrator.stopSpeaking()
  }
  if (next.turnDirection !== prev.turnDirection) playSfx('swipe')
  if (next.kingsCupDrawnKings === 4 && prev.kingsCupDrawnKings < 4) {
    playSfx('alarm-boom')
    isShaking.value = true
    setTimeout(() => {
      isShaking.value = false
    }, 700)
    flashScreen('rgba(250, 204, 21, 0.85)')
    void fireConfetti(['#eab308', '#facc15', '#fde68a', '#10b981'], 1.6)
  }

  const closed = prev.activeVote
  if (closed && next.activeVote?.voteId !== closed.voteId) {
    playSfx(evaluateVoteOutcome(countedVotes(prev, closed)).result === 'fail' ? 'alarm-boom' : 'fanfare')
  }

  const lines = diffPenaltyLines(prev, next, resolveCurrentCard(prev)?.card)
  if (lines.length > 0) {
    playSfx('stamp')
    lastNotice.value = { lines }
    if (noticeTimer) clearTimeout(noticeTimer)
    noticeTimer = setTimeout(() => {
      lastNotice.value = null
    }, 6000)
  }
})

onBeforeUnmount(() => {
  if (noticeTimer) clearTimeout(noticeTimer)
})

// Auto-connect TV screen as subscribe-only watcher when the room has Video Call enabled
watch(
  () => [room.value?.id, room.value?.config.enableVideoCall, uid.value] as const,
  ([roomId, enabled, myUid]) => {
    if (roomId && enabled && myUid && !videoCall.isInCall.value && !videoCall.isBusy.value) {
      void videoCall.joinAsWatcher()
    }
  },
  { immediate: true },
)

const awards = computed(() => (gameState.value ? computeEndGameAwards(gameState.value) : []))
</script>

<template>
  <ClientOnly>
    <template #fallback>
      <div class="flex flex-1 items-center justify-center text-xl text-zinc-400">Đang mở màn chiếu...</div>
    </template>

    <div class="relative flex h-dvh flex-col overflow-hidden" :class="{ 'animate-shake': isShaking }">
      <!-- Thanh điều khiển nhỏ góc màn hình -->
      <header class="flex items-center justify-between gap-4 px-8 pt-5">
        <div class="flex items-center gap-4">
          <p class="bg-gradient-to-r from-cyan-300 to-pink-400 bg-clip-text text-3xl font-black tracking-tight text-transparent">
            LẬT KÈO
          </p>
          <span
            v-if="room && phase !== 'lobby'"
            class="rounded-xl border border-white/15 bg-zinc-900/80 px-3 py-1 font-mono text-xl font-black tracking-[0.2em] text-white"
          >
            {{ isLivestreamSafe ? '🔒 ••••••' : room.id }}
          </span>
          <span v-if="phase === 'playing'" class="text-xl font-black text-zinc-200 tabular-nums">
            <span
              class="inline-block transition-transform duration-500"
              :class="gameState?.turnDirection === -1 ? '-scale-x-100' : ''"
            >↻</span>
            {{ progressText }}
          </span>
        </div>

        <div class="flex items-center gap-2">
          <button
            v-if="room && isTvAudioOn"
            type="button"
            class="min-h-12 rounded-2xl border px-4 text-sm font-extrabold transition active:translate-y-0.5"
            :class="isTvMcOn ? 'border-violet-400/50 bg-violet-500/20 text-violet-100' : 'border-white/15 bg-zinc-900/80 text-zinc-300'"
            :aria-pressed="isTvMcOn"
            @click="isTvMcOn = !isTvMcOn; if (!isTvMcOn) { clearTvMcTimer(); narrator.stopSpeaking() }"
          >
            {{ isTvMcOn ? '🗣️ MC TV: BẬT' : '🗣️ MC TV: TẮT' }}
          </button>
          <button
            v-if="room"
            type="button"
            class="min-h-12 rounded-2xl border px-4 text-sm font-extrabold transition active:translate-y-0.5"
            :class="isTvAudioOn ? 'border-pink-400/50 bg-pink-500/20 text-pink-100' : 'border-white/15 bg-zinc-900/80 text-zinc-200'"
            :aria-pressed="isTvAudioOn"
            @click="setTvAudio(!isTvAudioOn)"
          >
            {{ isTvAudioOn ? '🔊 Âm thanh TV: BẬT' : '🔇 Âm thanh TV: TẮT' }}
          </button>
          <button
            type="button"
            class="min-h-12 rounded-2xl border px-4 text-sm font-extrabold transition active:translate-y-0.5"
            :class="isLivestreamSafe ? 'border-rose-400/60 bg-rose-500/20 text-rose-100' : 'border-white/15 bg-zinc-900/80 text-zinc-200'"
            :aria-pressed="isLivestreamSafe"
            @click="isLivestreamSafe = !isLivestreamSafe"
          >
            {{ isLivestreamSafe ? '🔴 Đang livestream (đã che mã)' : '🎥 Chế độ Livestream' }}
          </button>
          <button
            type="button"
            class="min-h-12 rounded-2xl border border-white/15 bg-zinc-900/80 px-4 text-sm font-extrabold text-zinc-200 transition active:translate-y-0.5"
            :aria-label="isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'"
            @click="toggleFullscreen"
          >
            {{ isFullscreen ? '🗗' : '⛶' }}
          </button>
        </div>
      </header>

      <!-- Gợi ý bật âm thanh: trình duyệt cần 1 chạm -->
      <button
        v-if="room && !isTvAudioOn && phase !== 'error'"
        type="button"
        class="mx-auto mt-3 min-h-12 rounded-full border border-pink-400/40 bg-pink-500/10 px-6 text-base font-bold text-pink-100 transition active:translate-y-0.5"
        @click="setTvAudio(true)"
      >
        🎵 Chạm để bật nhạc nền Game Show (không bản quyền, an toàn Livestream) — điện thoại sẽ tự chuyển Chỉ Rung
      </button>

      <!-- Đang tải -->
      <section v-if="phase === 'loading'" class="flex flex-1 flex-col items-center justify-center gap-4" aria-busy="true">
        <div class="h-16 w-16 animate-spin rounded-full border-4 border-white/15 border-t-cyan-300" />
        <p class="text-2xl font-bold text-zinc-300">
          {{ isLoading ? `Đang kết nối phòng ${code}...` : 'Đang đồng bộ bàn chơi...' }}
        </p>
      </section>

      <!-- Lỗi -->
      <section
        v-else-if="phase === 'error' && error"
        class="flex flex-1 flex-col items-center justify-center gap-5 px-10 text-center"
      >
        <div class="text-8xl">{{ ROOM_ERROR_VIEW[error].icon }}</div>
        <h1 class="text-5xl font-black text-white">{{ ROOM_ERROR_VIEW[error].title }}</h1>
        <p class="max-w-3xl text-2xl text-zinc-300">{{ ROOM_ERROR_MESSAGES[error] }}</p>
        <div class="flex gap-3">
          <button
            v-if="canRetry"
            type="button"
            class="min-h-14 rounded-2xl bg-gradient-to-r from-cyan-400 to-pink-500 px-8 text-lg font-black text-zinc-950 disabled:opacity-50"
            :disabled="isLoading"
            @click="retry"
          >
            🔁 Thử lại
          </button>
          <NuxtLink
            to="/"
            class="flex min-h-14 items-center rounded-2xl border border-white/15 bg-white/5 px-8 text-lg font-bold text-zinc-200"
          >
            ← Về trang chủ
          </NuxtLink>
        </div>
      </section>

      <!-- Phòng chờ -->
      <section v-else-if="phase === 'lobby' && room" class="grid flex-1 grid-cols-[minmax(0,5fr)_minmax(0,6fr)] gap-10 px-10 py-6">
        <div class="flex flex-col items-center justify-center gap-5 text-center">
          <p class="text-2xl font-extrabold uppercase tracking-[0.3em] text-cyan-200">Quét QR để vào bàn</p>
          <template v-if="!isLivestreamSafe">
            <div class="flex aspect-square w-[min(24rem,45dvh)] items-center justify-center rounded-3xl bg-white p-4">
              <img v-if="qrDataUrl" :src="qrDataUrl" :alt="`QR vào phòng ${room.id}`" class="h-full w-full" />
              <span v-else class="text-lg font-semibold text-zinc-500">Đang vẽ QR...</span>
            </div>
            <p class="font-mono text-8xl font-black tracking-[0.2em] text-white tabular-nums" aria-label="Mã phòng">
              {{ room.id }}
            </p>
            <p class="text-xl text-zinc-300">hoặc nhập mã ở trang chủ LẬT KÈO</p>
          </template>
          <div
            v-else
            class="flex aspect-square w-[min(24rem,45dvh)] flex-col items-center justify-center gap-3 rounded-3xl border-2 border-dashed border-rose-400/50 bg-rose-500/10 p-6"
          >
            <span class="text-7xl">🔒</span>
            <p class="text-3xl font-black text-rose-100">Đang livestream</p>
            <p class="text-lg text-rose-200/80">Mã phòng & QR đã được che. Người trong phòng vẫn chơi bình thường.</p>
          </div>
        </div>

        <div class="flex min-h-0 flex-col gap-4">
          <div>
            <p class="text-xl font-bold text-zinc-300">{{ configSummary }}</p>
            <h1 class="text-5xl font-black text-white">Người chơi ({{ seatedPlayers.length }}/16)</h1>
          </div>
          <TransitionGroup tag="ul" name="tv-pop" class="grid min-h-0 flex-1 auto-rows-min grid-cols-2 gap-3 overflow-hidden">
            <li
              v-for="player in seatedPlayers"
              :key="player.id"
              class="flex items-center gap-3 rounded-2xl border border-white/10 bg-zinc-900/75 px-4 py-3"
              :class="{ 'opacity-50': !player.isOnline }"
            >
              <span class="text-4xl">{{ player.avatar }}</span>
              <span class="min-w-0 truncate text-2xl font-bold text-white">{{ player.name }}</span>
              <span v-if="player.id === room.hostId" class="text-xl">👑</span>
            </li>
          </TransitionGroup>
          <p class="text-center text-2xl font-bold text-zinc-300">⏳ Chờ chủ phòng bắt đầu ván...</p>
        </div>
      </section>

      <!-- Kết thúc: Bảng Phong Thần -->
      <div v-else-if="phase === 'finished'" class="flex-1 overflow-y-auto">
        <EndGameAwards
          :awards="awards"
          :players="orderedPlayers"
          :final-notice="lastNotice"
          view-only
        />
      </div>

      <!-- Bàn chơi -->
      <section
        v-else-if="phase === 'playing' && room && gameState && resolved && currentPlayer"
        class="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] gap-8 px-8 py-5"
      >
        <!-- Trái: lượt chơi + bảng thống kê -->
        <div class="flex min-h-0 flex-col gap-4">
          <div class="rounded-3xl border-2 border-cyan-300/60 bg-cyan-500/10 p-5">
            <p class="text-lg font-extrabold uppercase tracking-[0.25em] text-cyan-200">Tới lượt</p>
            <p class="mt-1 flex items-center gap-3 text-5xl font-black text-white">
              <span>{{ currentPlayer.avatar }}</span>
              <span class="min-w-0 truncate">{{ currentPlayer.name }}</span>
            </p>
            <p v-if="nextPlayer" class="mt-3 text-2xl font-bold text-zinc-300">
              Kế tiếp: {{ nextPlayer.avatar }} {{ nextPlayer.name }}
            </p>

            <!-- Video Spotlight của người đang thực hiện thử thách (chỉ hiện khi phòng Online bật Call) -->
            <div v-if="isVideoRoom && videoCall.spotlightParticipant.value" class="mt-4">
              <div
                v-if="!isLivestreamSafe || showCamOnLivestream"
                class="aspect-video w-full overflow-hidden rounded-2xl"
              >
                <VideoTile
                  class="h-full w-full"
                  :participant="videoCall.spotlightParticipant.value"
                  badge="📹 Trực tiếp"
                />
              </div>
              <div
                v-else
                class="flex items-center justify-between gap-2 rounded-2xl border border-rose-400/35 bg-rose-500/10 px-4 py-3 text-base text-rose-100"
              >
                <span>🔒 Camera đang ẩn (Chế độ Livestream)</span>
                <button
                  type="button"
                  class="min-h-10 rounded-xl bg-rose-500/30 px-3 text-sm font-extrabold text-white"
                  @click="showCamOnLivestream = true"
                >
                  👁️ Hiện Cam
                </button>
              </div>
            </div>
          </div>

          <div class="min-h-0 flex-1 overflow-hidden rounded-3xl border border-white/10 bg-zinc-900/70 p-4">
            <p class="mb-2 text-base font-extrabold uppercase tracking-wider text-zinc-400">Bảng thống kê</p>
            <ul class="space-y-1.5">
              <li
                v-for="p in seatedPlayers"
                :key="p.id"
                class="flex items-center gap-2 rounded-xl px-2 py-1 text-xl"
                :class="[
                  p.id === gameState.currentTurnUid ? 'bg-cyan-500/20 text-white' : 'text-zinc-200',
                  p.isOnline ? '' : 'opacity-50',
                  p.status === 'paused' ? 'line-through' : '',
                ]"
              >
                <span>{{ p.avatar }}</span>
                <span class="min-w-0 flex-1 truncate font-bold">{{ p.name }}</span>
                <span v-if="p.shields > 0" class="text-amber-300">🛡️{{ p.shields }}</span>
                <span class="tabular-nums text-pink-200">{{ p.isNonAlcohol ? '🥤' : '🍻' }} {{ p.stats.penaltiesTaken }}</span>
                <span class="tabular-nums text-emerald-200">✅ {{ p.stats.tasksCompleted }}</span>
              </li>
            </ul>
          </div>
        </div>

        <!-- Giữa: lá bài lật 3D đồng bộ -->
        <div class="flex items-center justify-center">
          <PlayingCard
            class="!max-w-none w-[min(24rem,calc((100dvh-12rem)*5/7))]"
            :card="resolved.card"
            :resolved-title="resolved.resolvedTitle"
            :resolved-content="resolved.resolvedContent"
            :current-player="currentPlayer"
            :default-penalty="gameState.config.defaultPenalty"
            :is-flipped="gameState.isCardFlipped"
            :is-hot-card="resolved.isHotCard"
            :can-interact="false"
            :drawn-count="gameState.currentCardIndex + 1"
            :total-cards="gameState.deck.length"
            :show-phases="!isKingsCup"
          />
        </div>

        <!-- Phải: đồng hồ, cốc vua, luật, vote, phạt -->
        <div class="flex min-h-0 flex-col gap-4 overflow-hidden">
          <TimerOverlay
            v-if="showTimer"
            :key="`timer-${gameState.currentCardIndex}-${gameState.hotCardsQueue.length}`"
            :preset-seconds="timerSeconds"
            :is-bomb="actionMode === 'bomb'"
            :can-control="false"
            :show-host-force-buttons="false"
            :external-timer="gameState.activeTimer"
            :card-key="resolved.card.id"
          />
          <KingsCupRing v-if="isKingsCup" :drawn-cards="kingsCupDrawnCards" :drawn-kings="gameState.kingsCupDrawnKings" />
          <ActiveRulesBar
            :active-rules="gameState.activeRules"
            :linked-pairs="gameState.linkedPairs"
            :players-map="gameState.playersMap"
          />

          <div v-if="voteView && activeVote" class="rounded-3xl border-2 border-amber-400/50 bg-zinc-950/85 p-5">
            <p class="text-lg font-extrabold uppercase tracking-wider text-amber-300">🗳️ Cả bàn chấm điểm</p>
            <p v-if="voteView.target" class="mt-1 text-3xl font-black text-white">
              {{ voteView.target.avatar }} {{ voteView.target.name }} làm có đạt không?
            </p>
            <div class="mt-3 h-2 overflow-hidden rounded-full bg-white/10">
              <div
                :key="activeVote.voteId"
                class="tv-vote-bar h-full origin-left rounded-full bg-gradient-to-r from-amber-400 to-rose-500"
                :style="{ animationDuration: `${activeVote.durationMs}ms` }"
              />
            </div>
            <div class="mt-3 grid grid-cols-2 gap-3 text-center">
              <p class="rounded-2xl bg-emerald-500/15 py-2 text-4xl font-black text-emerald-300">👍 {{ voteView.passCount }}</p>
              <p class="rounded-2xl bg-rose-500/15 py-2 text-4xl font-black text-rose-300">👎 {{ voteView.failCount }}</p>
            </div>
            <div v-if="voteView.failVoters.length > 0" class="mt-3 flex flex-wrap gap-2">
              <span
                v-for="p in voteView.failVoters"
                :key="p.id"
                class="rounded-full bg-rose-500/20 px-3 py-1 text-lg font-bold text-rose-100"
              >
                {{ p.avatar }} {{ p.name }}
              </span>
            </div>
            <p class="mt-2 text-lg text-zinc-400">{{ voteView.voted }}/{{ voteView.eligible }} người đã chấm · Hòa là Phạt</p>
          </div>

          <Transition name="tv-pop">
            <div v-if="lastNotice" class="rounded-3xl border-2 border-amber-400/40 bg-amber-500/15 p-5">
              <p class="text-lg font-extrabold uppercase tracking-wider text-amber-300">🍻 Vừa chốt phạt</p>
              <p v-for="line in lastNotice.lines" :key="line.uid" class="mt-1 text-2xl font-bold text-amber-50">
                {{ line.avatar }} {{ line.name }}: {{ line.icon }} {{ line.text }}
              </p>
            </div>
          </Transition>
        </div>
      </section>

      <!-- Trạng thái hiếm: dữ liệu lá bài hỏng -->
      <section v-else-if="phase === 'playing'" class="flex flex-1 flex-col items-center justify-center gap-4 text-center">
        <div class="text-7xl">⚠️</div>
        <h1 class="text-4xl font-black text-white">Đang chờ chủ phòng xử lý bộ bài...</h1>
      </section>

      <!-- Luồng âm thanh cuộc gọi trên TV: chỉ phát khi Âm thanh TV đang BẬT -->
      <div v-if="isVideoRoom && videoCall.isInCall.value" class="sr-only" aria-hidden="true">
        <audio
          v-for="p in remoteAudioParticipants"
          :key="`tv-audio-${p.uid}`"
          :ref="(el) => bindTvAudio(p.uid, el, p.audioStream)"
          autoplay
          playsinline
          :muted="!isTvAudioOn"
        />
      </div>

      <ReactionOverlay v-if="room" :last-reaction="room.lastReaction" :disabled="true" display-only />
    </div>
  </ClientOnly>
</template>

<style scoped>
.tv-vote-bar {
  animation-name: tv-vote-shrink;
  animation-timing-function: linear;
  animation-fill-mode: forwards;
}

@keyframes tv-vote-shrink {
  from {
    transform: scaleX(1);
  }
  to {
    transform: scaleX(0);
  }
}

.tv-pop-enter-active,
.tv-pop-leave-active {
  transition:
    transform 0.35s ease,
    opacity 0.35s ease;
}

.tv-pop-enter-from,
.tv-pop-leave-to {
  transform: scale(0.9);
  opacity: 0;
}
</style>
