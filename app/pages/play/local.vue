<script setup lang="ts">
import { useIntervalFn, useNow } from '@vueuse/core'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import ActiveRulesBar from '~/components/game/ActiveRulesBar.vue'
import EndGameAwards from '~/components/game/EndGameAwards.vue'
import GroupPenaltyPicker from '~/components/game/GroupPenaltyPicker.vue'
import KingsCupRing from '~/components/game/KingsCupRing.vue'
import KingsCupRuleModal from '~/components/game/KingsCupRuleModal.vue'
import LocalVoteModal from '~/components/game/LocalVoteModal.vue'
import PlayerDrawer from '~/components/game/PlayerDrawer.vue'
import PlayingCard from '~/components/game/PlayingCard.vue'
import ShieldPromptModal from '~/components/game/ShieldPromptModal.vue'
import TimerOverlay from '~/components/game/TimerOverlay.vue'
import TurnInterstitial from '~/components/game/TurnInterstitial.vue'
import AiPromptModal from '~/components/lobby/AiPromptModal.vue'
import AudioController from '~/components/ui/AudioController.vue'
import type { AmbientTheme } from '~/components/ui/AmbientBackground.vue'
import { createPlayerEntity, getOrderedPlayers } from '~/composables/useGameEngine'
import { useCardNarrator } from '~/composables/useCardNarrator'
import { useSoundAndHaptics } from '~/composables/useSoundAndHaptics'
import { resolvePlayerPenalty } from '~/data/penalties'
import { useGameStore } from '~/stores/gameStore'
import { useUserLocalStore } from '~/stores/userLocalStore'
import type { Card, Player } from '~~/shared/types/game'
import { type ActionMode, getCardActionMode, getPickerSetup, getPrimaryActionLabel } from '~/utils/cardAction'
import { fireConfetti, flashScreen } from '~/utils/celebrate'


usePageSeo({ title: 'Bàn chơi 1 máy — LẬT KÈO', description: SITE_DESCRIPTION, noindex: true })

const router = useRouter()
const toast = useToast()
const gameStore = useGameStore()
const userStore = useUserLocalStore()
const theme = useState<AmbientTheme>('latkeo-theme', () => 'party')
const { playSfx, vibrate, unlockAudio, setBgmTheme, requestWakeLock, releaseWakeLock } =
  useSoundAndHaptics()
const narrator = useCardNarrator()

const game = computed(() => gameStore.game)
const resolved = computed(() => gameStore.resolvedCard)
const currentPlayer = computed(() => gameStore.currentPlayer)
const isKingsCup = computed(() => game.value?.config.tableType === 'kings_cup')

const isDrawerOpen = ref(false)
const isVoteOpen = ref(false)
const isBombPickerOpen = ref(false)
const isShaking = ref(false)
const isHotAiOpen = ref(false)
const hotCooldownUntil = useState<number>('latkeo-ai-hot-cooldown', () => 0)
const clock = useNow({ scheduler: (cb) => useIntervalFn(cb, 1000) })
const hotCooldownLeft = computed(() => Math.max(0, Math.ceil((hotCooldownUntil.value - clock.value.getTime()) / 1000)))

// Drunk-proof lock: swallows the second tap of a double tap across every turn-changing button
const isActionLocked = ref(false)
function guard(fn: () => void) {
  if (isActionLocked.value || gameStore.isProcessing) return
  isActionLocked.value = true
  try {
    fn()
  } finally {
    setTimeout(() => {
      isActionLocked.value = false
    }, 450)
  }
}

const actionMode = computed<ActionMode>(() => getCardActionMode(resolved.value?.card))

const isKingExplosion = computed(
  () => actionMode.value === 'king' && (game.value?.kingsCupDrawnKings ?? 0) >= 4,
)

const primaryLabel = computed(() => getPrimaryActionLabel(actionMode.value, isKingExplosion.value))

const canTakePenalty = computed(() => actionMode.value === 'task' || actionMode.value === 'vote')

const timerSeconds = computed(() => resolved.value?.card.timerSeconds ?? 0)
const showTimer = computed(
  () => Boolean(game.value?.isCardFlipped) && (timerSeconds.value > 0 || actionMode.value === 'bomb'),
)

const pickerSetup = computed(() =>
  getPickerSetup(resolved.value?.card, gameStore.activePlayers, isBombPickerOpen.value),
)

const shieldHolder = computed<Player | null>(() => {
  const prompt = gameStore.pendingShieldPrompt
  return prompt && game.value ? (game.value.playersMap[prompt.holderUid] ?? null) : null
})

const isAnyModalOpen = computed(
  () =>
    gameStore.showInterstitial ||
    gameStore.pendingGroupPicker ||
    gameStore.pendingMatePicker ||
    gameStore.pendingKingRuleModal ||
    Boolean(gameStore.pendingShieldPrompt) ||
    isVoteOpen.value ||
    isBombPickerOpen.value ||
    isDrawerOpen.value ||
    isHotAiOpen.value,
)

const kingsCupDrawnCards = computed(() =>
  game.value ? game.value.currentCardIndex + (game.value.isCardFlipped ? 1 : 0) : 0,
)

const speechParams = computed(() => {
  const g = game.value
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
  () => [game.value?.isCardFlipped, resolved.value?.card.id, gameStore.showInterstitial, game.value?.status] as const,
  ([flipped, cardId, interstitial, status], prev) => {
    clearAutoSpeak()
    if (!flipped || interstitial || status !== 'playing' || cardId !== prev?.[1]) {
      narrator.stopSpeaking()
    }
    if (flipped && !interstitial && status === 'playing' && !prev?.[0] && userStore.audioPrefs.ttsAutoRead && speechParams.value) {
      const snapshot = speechParams.value
      autoSpeakTimer = setTimeout(() => {
        void narrator.speakCard(snapshot)
      }, 320)
    }
  },
)

function onInterstitialReady() {
  guard(() => {
    void unlockAudio()
    playSfx('shuffle')
    gameStore.dismissInterstitial()
  })
}

function onFlip() {
  guard(() => {
    void unlockAudio()
    gameStore.flipCard()
    playSfx('flip')
  })
}

function penalizeCurrent() {
  const uid = game.value?.currentTurnUid
  if (!uid) return
  gameStore.triggerPenaltyOnTargets([uid])
}

function onPrimaryAction() {
  guard(() => {
    switch (actionMode.value) {
      case 'vote':
        isVoteOpen.value = true
        return
      case 'bomb':
        isBombPickerOpen.value = true
        return
      case 'self':
        penalizeCurrent()
        return
      case 'king':
        if (isKingExplosion.value) penalizeCurrent()
        else {
          playSfx('clink')
          gameStore.completeCurrentCardSuccess()
        }
        return
      default:
        if (actionMode.value === 'task') playSfx('fanfare')
        gameStore.completeCurrentCardSuccess()
    }
  })
}

function onTakePenalty() {
  guard(penalizeCurrent)
}

function onSwipeComplete() {
  if (actionMode.value === 'task') onPrimaryAction()
}

function onSwipePenalty() {
  if (canTakePenalty.value) onTakePenalty()
}

function onPickerConfirm(uids: string[]) {
  guard(() => {
    if (isBombPickerOpen.value) {
      isBombPickerOpen.value = false
      gameStore.triggerPenaltyOnTargets(uids)
      return
    }
    gameStore.confirmGroupPenalty(uids)
  })
}

function onBombExpired() {
  vibrate([200, 80, 200])
  isBombPickerOpen.value = true
}

function onShieldDecide(useShield: boolean) {
  guard(() => {
    if (useShield) playSfx('clink')
    gameStore.resolveShieldDecision(useShield)
  })
}

function onConfirmMate(mateUid: string) {
  guard(() => gameStore.confirmMateSelection(mateUid))
}

function onConfirmRule(title: string, text: string) {
  guard(() => gameStore.confirmKingRule(title, text))
}

function onVoteConfirm(votes: Record<string, 'pass' | 'fail'>) {
  guard(() => {
    isVoteOpen.value = false
    const result = gameStore.resolveLocalVote(votes)
    if (result) {
      toast.add({
        title: result === 'fail' ? '👎 Cả bàn chốt: PHẠT!' : '👍 Cả bàn chốt: ĐẠT!',
        color: result === 'fail' ? 'error' : 'success',
      })
    }
  })
}

function onAddLate(payload: Pick<Player, 'name' | 'avatar' | 'gender' | 'isNonAlcohol'>) {
  gameStore.addPlayerMidGame({ ...payload, customPenaltyText: undefined })
  toast.add({ title: `🥳 ${payload.name} đã vào bàn!`, color: 'success' })
}

function onHotCard(cards: Card[]) {
  const card = cards[0]
  if (!card) return
  gameStore.pushHotAiCard(card)
  toast.add({ title: '⚡ Kèo nóng đã vào bàn!', description: 'Lượt rút kế tiếp sẽ trúng kèo này.', color: 'warning' })
}

function onEndGame() {
  isDrawerOpen.value = false
  gameStore.endGameEarly()
}

function playAgain() {
  guard(() => {
    const prev = game.value
    if (!prev) return
    const players = getOrderedPlayers(prev)
      .filter((p) => p.status !== 'quit')
      .map((p) =>
        createPlayerEntity({
          id: p.id,
          name: p.name,
          avatar: p.avatar,
          gender: p.gender,
          isNonAlcohol: p.isNonAlcohol,
          customPenaltyText: p.customPenaltyText,
        }),
      )
    if (players.length < 2) {
      void router.push('/setup')
      return
    }
    const deck = userStore.customDecks.find((d) => d.id === prev.config.customDeckId)
    gameStore.startLocalGame({
      config: {
        ...prev.config,
        customDeckId: deck?.id,
        useCustomDeckOnly: Boolean(deck) && Boolean(prev.config.useCustomDeckOnly),
        kingsCupCustomRules:
          prev.config.tableType === 'kings_cup' ? { ...userStore.kingsCupCustomRules } : undefined,
      },
      players,
      customCards: deck?.cards,
    })
    void requestWakeLock()
  })
}

function shakeScreen() {
  isShaking.value = true
  setTimeout(() => {
    isShaking.value = false
  }, 700)
}

watch(
  () => game.value?.config,
  (config) => {
    if (!config) return
    theme.value = config.tableType === 'kings_cup' ? 'kings_cup' : config.vibe
    setBgmTheme(theme.value)
  },
  { immediate: true },
)

watch(
  () => gameStore.lastReversedAt,
  () => {
    playSfx('swipe')
    toast.add({ title: '🔄 Đảo chiều! Vòng chơi quay ngược lại.', color: 'warning' })
  },
)

watch(
  () => gameStore.lastKingsCupExplosionAt,
  () => {
    playSfx('alarm-boom')
    flashScreen('rgba(250, 204, 21, 0.85)')
    shakeScreen()
    void fireConfetti(['#eab308', '#facc15', '#fde68a', '#10b981'], 1.3)
  },
)

watch(
  () => gameStore.lastPenaltyNotice,
  (notice) => {
    if (!notice || notice.lines.length === 0) return
    playSfx('stamp')
    if (game.value?.config.turnInterstitialEnabled === false) {
      toast.add({
        title: '🍻 Chốt phạt',
        description: notice.lines
          .map((l) => `${l.avatar} ${l.name}${l.isLinked ? ' (Cạ cứng)' : ''}: ${l.icon} ${l.text}`)
          .join(' · '),
        color: 'warning',
      })
    }
  },
)

watch(
  () => game.value?.status,
  (status, prevStatus) => {
    if (status === 'finished' && prevStatus === 'playing') {
      playSfx('fanfare')
      flashScreen('rgba(236, 72, 153, 0.6)', 0.4)
      void fireConfetti(['#06b6d4', '#ec4899', '#eab308'])
      void releaseWakeLock()
    }
  },
)

onMounted(() => {
  if (gameStore.isPlaying) void requestWakeLock()
})

onBeforeUnmount(() => {
  clearAutoSpeak()
  narrator.stopSpeaking()
  void releaseWakeLock()
})
</script>

<template>
  <ClientOnly>
    <template #fallback>
      <div class="flex flex-1 items-center justify-center text-sm text-zinc-400">
        Đang dọn bàn tiệc...
      </div>
    </template>

    <!-- Empty: vào thẳng link mà chưa có ván -->
    <section
      v-if="!game"
      class="safe-bottom flex flex-1 flex-col items-center justify-center gap-5 px-6 text-center"
    >
      <div class="text-6xl">🃏</div>
      <div>
        <h1 class="text-2xl font-black text-white">Bàn đang trống</h1>
        <p class="mt-1 text-sm text-zinc-400">Chưa có ván nào trên máy này. Bày bàn và gọi hội bạn vào thôi!</p>
      </div>
      <NuxtLink
        to="/setup"
        class="inline-flex min-h-14 w-full max-w-xs items-center justify-center rounded-2xl bg-gradient-to-r from-cyan-400 to-pink-500 text-base font-black text-zinc-950"
      >
        Bày bàn mới
      </NuxtLink>
      <NuxtLink to="/" class="inline-flex min-h-12 items-center text-sm font-bold text-zinc-300">
        ← Về trang chủ
      </NuxtLink>
    </section>

    <!-- Kết thúc: Bảng Phong Thần -->
    <EndGameAwards
      v-else-if="game.status === 'finished'"
      :awards="gameStore.awards"
      :players="gameStore.orderedPlayers"
      :final-notice="gameStore.lastPenaltyNotice"
      @play-again="playAgain"
      @go-home="router.push('/')"
    />

    <!-- Error: dữ liệu ván bị hỏng -->
    <section
      v-else-if="!resolved || !currentPlayer"
      class="safe-bottom flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center"
    >
      <div class="text-5xl">⚠️</div>
      <h1 class="text-xl font-black text-white">Bộ bài gặp trục trặc</h1>
      <p class="text-sm text-zinc-400">Không đọc được lá bài hiện tại. Chốt bàn để xem kết quả hoặc bày bàn mới.</p>
      <button
        type="button"
        class="min-h-12 w-full max-w-xs rounded-2xl bg-amber-500 text-sm font-extrabold text-zinc-950"
        @click="gameStore.endGameEarly()"
      >
        🏁 Chốt bàn
      </button>
      <NuxtLink to="/setup" class="inline-flex min-h-12 items-center text-sm font-bold text-cyan-300">
        Bày bàn mới
      </NuxtLink>
    </section>

    <!-- Bàn chơi -->
    <div v-else class="flex min-h-full flex-1 flex-col" :class="{ 'animate-shake': isShaking }">
      <header class="flex items-center justify-between gap-2 px-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <NuxtLink
          to="/"
          aria-label="Về trang chủ (ván được lưu lại)"
          class="inline-flex min-h-12 min-w-12 items-center justify-center rounded-2xl border border-white/15 bg-zinc-900/80 text-lg"
        >
          🏠
        </NuxtLink>

        <div class="flex min-w-0 flex-1 flex-col items-center">
          <p class="text-[11px] font-extrabold uppercase tracking-[0.2em] text-zinc-400">
            {{ isKingsCup ? 'Cốc Vua' : 'Bàn Thẻ Tiệc' }}
          </p>
          <p class="flex items-center gap-1.5 text-sm font-black text-white tabular-nums">
            <span
              class="inline-block transition-transform duration-500"
              :class="game.turnDirection === -1 ? '-scale-x-100' : ''"
              :title="game.turnDirection === 1 ? 'Thuận chiều' : 'Đảo chiều'"
            >↻</span>
            <span v-if="!isKingsCup">{{ gameStore.progressText }}</span>
            <span v-else>{{ kingsCupDrawnCards }} / 52</span>
          </p>
        </div>

        <button
          type="button"
          aria-label="Quản lý người chơi"
          class="inline-flex min-h-12 items-center gap-1 rounded-2xl border border-white/15 bg-zinc-900/80 px-3 text-sm font-bold text-zinc-100"
          @click="isDrawerOpen = true"
        >
          👥 {{ gameStore.activePlayers.length }}
        </button>
        <AudioController />
      </header>

      <div class="space-y-2 px-3 pt-3">
        <KingsCupRing
          v-if="isKingsCup"
          :drawn-cards="kingsCupDrawnCards"
          :drawn-kings="game.kingsCupDrawnKings"
        />
        <ActiveRulesBar
          :active-rules="game.activeRules"
          :linked-pairs="game.linkedPairs"
          :players-map="game.playersMap"
        />
      </div>

      <div class="flex flex-1 items-center justify-center px-5 py-4">
        <PlayingCard
          :card="resolved.card"
          :resolved-title="resolved.resolvedTitle"
          :resolved-content="resolved.resolvedContent"
          :current-player="currentPlayer"
          :default-penalty="game.config.defaultPenalty"
          :is-flipped="game.isCardFlipped"
          :is-hot-card="resolved.isHotCard"
          :can-interact="!isActionLocked && !isAnyModalOpen"
          :drawn-count="game.currentCardIndex + 1"
          :total-cards="game.deck.length"
          :show-phases="!isKingsCup"
          :swipe-right-label="actionMode === 'task' ? 'Xong ✓' : ''"
          :swipe-left-label="canTakePenalty ? (currentPlayer.isNonAlcohol ? 'Uống 🥤' : 'Uống 🍻') : ''"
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
        <button
          v-if="!isKingsCup"
          type="button"
          class="mx-auto flex min-h-12 items-center rounded-full border border-amber-400/40 bg-amber-500/10 px-4 text-xs font-extrabold text-amber-100 transition active:translate-y-0.5 disabled:opacity-50"
          :disabled="hotCooldownLeft > 0"
          @click="isHotAiOpen = true"
        >
          {{ hotCooldownLeft > 0 ? `⚡ Kèo nóng hồi chiêu ${hotCooldownLeft}s` : '⚡ AI Chế Kèo Nóng' }}
        </button>
        <TimerOverlay
          v-if="showTimer"
          :key="`timer-${game.currentCardIndex}`"
          :preset-seconds="timerSeconds"
          :is-bomb="actionMode === 'bomb'"
          :card-key="resolved.card.id"
          @expired="actionMode === 'bomb' && onBombExpired()"
        />

        <p v-if="!game.isCardFlipped" class="text-center text-xs text-zinc-400">
          Lượt của <span class="font-bold text-white">{{ currentPlayer.avatar }} {{ currentPlayer.name }}</span>
          <template v-if="gameStore.nextPlayer && gameStore.nextPlayer.id !== currentPlayer.id">
            · Kế tiếp: {{ gameStore.nextPlayer.name }}
          </template>
        </p>

        <button
          v-if="!game.isCardFlipped"
          type="button"
          class="min-h-14 w-full rounded-2xl bg-gradient-to-r from-cyan-400 to-pink-500 text-base font-black text-zinc-950 shadow-lg transition active:translate-y-0.5 disabled:opacity-50"
          :disabled="isActionLocked"
          :aria-busy="isActionLocked"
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
              :disabled="isActionLocked"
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
              :disabled="isActionLocked"
              :aria-busy="isActionLocked"
              @click="onPrimaryAction"
            >
              {{ primaryLabel }}
            </button>
          </div>
          <p v-if="actionMode === 'task'" class="text-center text-[11px] text-zinc-500">
            Vuốt phải để hoàn thành · Vuốt trái để chịu phạt
          </p>
        </template>
      </div>

      <TurnInterstitial
        :visible="gameStore.showInterstitial"
        :current-player="currentPlayer"
        :turn-direction="game.turnDirection"
        :penalty-notice="gameStore.lastPenaltyNotice"
        @ready="onInterstitialReady"
      />

      <GroupPenaltyPicker
        :open="gameStore.pendingGroupPicker || isBombPickerOpen"
        :players="gameStore.orderedPlayers"
        :single-select="pickerSetup.singleSelect"
        :preselected-uids="pickerSetup.preselectedUids"
        :title="pickerSetup.title"
        :description="pickerSetup.description"
        @confirm="onPickerConfirm"
      />

      <KingsCupRuleModal
        :open="gameStore.pendingMatePicker || gameStore.pendingKingRuleModal"
        :mode="gameStore.pendingMatePicker ? 'mate' : 'new_rule'"
        :players="gameStore.orderedPlayers"
        :current-turn-uid="game.currentTurnUid"
        @confirm-mate="onConfirmMate"
        @confirm-rule="onConfirmRule"
      />

      <ShieldPromptModal
        :open="Boolean(gameStore.pendingShieldPrompt)"
        :holder="shieldHolder"
        @decide="onShieldDecide"
      />

      <LocalVoteModal
        :open="isVoteOpen"
        :target="currentPlayer"
        :players="gameStore.orderedPlayers"
        @confirm="onVoteConfirm"
        @cancel="isVoteOpen = false"
      />

      <AiPromptModal
        v-if="!isKingsCup"
        v-model:open="isHotAiOpen"
        purpose="hot_card"
        :vibe="game.config.vibe"
        :players="gameStore.activePlayers"
        table-mode="local"
        @accept="onHotCard"
      />

      <PlayerDrawer
        v-model:open="isDrawerOpen"
        :players="gameStore.orderedPlayers"
        :current-turn-uid="game.currentTurnUid"
        @add-late="onAddLate"
        @toggle-pause="gameStore.togglePauseMidGame"
        @quit-player="gameStore.quitMidGame"
        @set-drink-mode="gameStore.setPlayerDrinkMode"
        @end-game="onEndGame"
      />
    </div>
  </ClientOnly>
</template>
