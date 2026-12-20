<script setup lang="ts">
import { computed, defineAsyncComponent, ref, watch } from 'vue'
import AiPromptModal from '~/components/lobby/AiPromptModal.vue'
import ModeSelector from '~/components/lobby/ModeSelector.vue'
import PlayerSetup from '~/components/lobby/PlayerSetup.vue'
import type { AmbientTheme } from '~/components/ui/AmbientBackground.vue'
import {
  type LocalGameConfig,
  createPlayerEntity,
  getOrderedPlayers,
} from '~/composables/useGameEngine'
import { useGameStore } from '~/stores/gameStore'
import { useUserLocalStore } from '~/stores/userLocalStore'
import type { Card, Player } from '~~/shared/types/game'

const route = useRoute()
// /setup?mode=room: same table config, but the host creates a multiplayer room instead of listing players
const isRoomMode = computed(() => route.query.mode === 'room')
// Async chunk: Firebase is only downloaded once the room mode is actually shown
const CreateRoomPanel = defineAsyncComponent(() => import('~/components/lobby/CreateRoomPanel.vue'))

usePageSeo({
  title: () => (isRoomMode.value ? 'Tạo phòng nhiều máy — LẬT KÈO' : 'Bày bàn chơi — LẬT KÈO'),
  description:
    "Chọn kiểu bàn (Bộ bài 4 cấp độ hoặc King's Cup 52 lá), thêm người chơi, chọn phạt có cồn hay không cồn rồi lật bài thôi!",
})

const router = useRouter()
const gameStore = useGameStore()
const userStore = useUserLocalStore()
const theme = useState<AmbientTheme>('latkeo-theme', () => 'party')

// Prefill from the last table on this device so "one more round" takes a single tap
const previousGame = gameStore.game
const hasUnfinishedGame = computed(() => gameStore.isPlaying)

const config = ref<LocalGameConfig>(
  previousGame
    ? { ...previousGame.config, kingsCupCustomRules: undefined }
    : {
        tableType: 'deck',
        deckFilter: 'classic',
        vibe: 'party',
        deckSize: 40,
        defaultPenalty: 'alcohol_25',
        turnInterstitialEnabled: true,
      },
)
// /setup?deck=ID comes from the Studio's "Chơi ngay" / "Tạo phòng" buttons
const studioDeck = userStore.customDecks.find((d) => d.id === route.query.deck)
if (studioDeck) {
  // Studio deck plays on its own by default; the host can untick to mix with the built-in decks
  config.value = { ...config.value, tableType: 'deck', vibe: studioDeck.vibe, useCustomDeckOnly: true }
}
const selectedCustomDeckId = ref<string | null>(studioDeck?.id ?? previousGame?.config.customDeckId ?? null)
const players = ref<Player[]>(
  previousGame
    ? getOrderedPlayers(previousGame)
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
    : [],
)
const isStarting = ref(false)
const isAiOpen = ref(false)
// Optional AI opening cards (1-device); cleared when the vibe or table type changes so they always match the table
const aiCards = ref<Card[]>([])
watch(() => [config.value.vibe, config.value.tableType], () => {
  aiCards.value = []
})
const startError = ref('')

theme.value = config.value.tableType === 'kings_cup' ? 'kings_cup' : config.value.vibe

const selectedCustomDeck = computed(() =>
  config.value.tableType === 'deck'
    ? userStore.customDecks.find((d) => d.id === selectedCustomDeckId.value)
    : undefined,
)

// Custom-only tables just run out of cards early: say so instead of surprising the group
const shortDeckHint = computed(() => {
  const deck = selectedCustomDeck.value
  if (!deck || !config.value.useCustomDeckOnly || deck.cards.length >= config.value.deckSize) return ''
  return `Bộ "${deck.name}" có ${deck.cards.length} lá — ván sẽ dài ${deck.cards.length} lượt.`
})

const ageError = computed(() =>
  config.value.tableType === 'deck' && config.value.vibe === 'spicy_18' && !userStore.ageVerified
    ? 'Chế độ 18+ cần xác nhận độ tuổi trước khi vào bàn.'
    : '',
)

const validationError = computed(() => {
  if (players.value.length < 2) {
    return `Cần ít nhất 2 người chơi (đang có ${players.value.length}).`
  }
  return ageError.value
})

const startLabel = computed(() => {
  if (config.value.tableType === 'kings_cup') return '🏆 Vào bàn Cốc Vua'
  if (config.value.vibe === 'couple' && players.value.length === 2) return '💘 Bắt đầu hẹn hò'
  return '🃏 Bắt đầu lật kèo'
})

async function startGame() {
  if (isStarting.value || validationError.value) return
  isStarting.value = true
  startError.value = ''
  try {
    const deck = selectedCustomDeck.value
    gameStore.startLocalGame({
      config: {
        ...config.value,
        customDeckId: deck?.id,
        useCustomDeckOnly: Boolean(deck) && Boolean(config.value.useCustomDeckOnly),
        kingsCupCustomRules:
          config.value.tableType === 'kings_cup' ? { ...userStore.kingsCupCustomRules } : undefined,
      },
      players: players.value,
      customCards: deck?.cards,
      aiCards: config.value.tableType === 'deck' ? aiCards.value : undefined,
    })
    if (!gameStore.isPlaying) {
      startError.value = 'Không đủ lá bài cho cấu hình này. Hãy đổi bộ lọc hoặc cấp độ khác nhé!'
      return
    }
    useTrackEvent('game_start', { mode: 'local', table_type: config.value.tableType, vibe: config.value.vibe, players: players.value.length })
    await router.push('/play/local')
  } finally {
    isStarting.value = false
  }
}
</script>

<template>
  <section class="mx-auto flex w-full max-w-2xl flex-1 flex-col">
    <header class="flex items-center justify-between gap-3 px-4 pt-[max(1rem,env(safe-area-inset-top))]">
      <NuxtLink
        to="/"
        class="inline-flex min-h-12 items-center rounded-2xl border border-white/15 bg-zinc-900/80 px-4 text-sm font-bold text-zinc-200"
      >
        ← Trang chủ
      </NuxtLink>
      <p class="text-sm font-black tracking-widest text-white">{{ isRoomMode ? 'TẠO PHÒNG' : 'BÀY BÀN CHƠI' }}</p>
    </header>

    <ClientOnly>
      <template #fallback>
        <div class="flex flex-1 items-center justify-center py-20 text-sm text-zinc-400">
          Đang dọn bàn tiệc...
        </div>
      </template>

      <div class="flex-1 space-y-6 px-4 py-5">
        <div
          v-if="hasUnfinishedGame && !isRoomMode"
          class="flex items-center justify-between gap-3 rounded-2xl border border-cyan-400/40 bg-cyan-500/10 p-3.5"
        >
          <p class="text-xs font-semibold text-cyan-100">
            Bàn trước vẫn đang chơi dở. Bắt đầu ván mới sẽ thay thế ván đó.
          </p>
          <NuxtLink
            to="/play/local"
            class="inline-flex min-h-12 shrink-0 items-center rounded-xl bg-cyan-500 px-4 text-xs font-extrabold text-zinc-950"
          >
            Chơi tiếp
          </NuxtLink>
        </div>

        <ModeSelector
          v-model="config"
          v-model:selected-custom-deck-id="selectedCustomDeckId"
          @theme-preview="(t) => (theme = t)"
        />

        <p v-if="shortDeckHint" class="rounded-2xl border border-fuchsia-400/30 bg-fuchsia-500/10 p-3 text-xs font-semibold text-fuchsia-100">
          ℹ️ {{ shortDeckHint }}
        </p>

        <CreateRoomPanel
          v-if="isRoomMode"
          :config="config"
          :custom-cards="selectedCustomDeck?.cards"
          :block-reason="ageError"
        />
        <section v-else>
          <p class="mb-2 text-xs font-extrabold uppercase tracking-wider text-zinc-400">
            Người chơi
          </p>
          <PlayerSetup v-model="players" />
        </section>

        <section
          v-if="!isRoomMode && config.tableType === 'deck'"
          class="rounded-2xl border border-violet-400/30 bg-violet-500/10 p-3.5"
        >
          <div class="flex items-center justify-between gap-3">
            <p class="text-xs font-semibold text-violet-100">
              {{
                aiCards.length
                  ? `✨ ${aiCards.length} lá chế riêng cho hội mình sẽ ra đầu ván.`
                  : '✨ Tùy chọn: kể chuyện của hội, AI chế thêm bài riêng (cần mạng).'
              }}
            </p>
            <button
              v-if="aiCards.length"
              type="button"
              class="min-h-12 shrink-0 rounded-xl border border-white/15 px-3 text-xs font-extrabold text-zinc-200"
              @click="aiCards = []"
            >
              Bỏ
            </button>
            <button
              v-else
              type="button"
              class="min-h-12 shrink-0 rounded-xl bg-violet-500 px-4 text-xs font-black text-white transition active:translate-y-0.5"
              @click="isAiOpen = true"
            >
              AI chế bài
            </button>
          </div>
        </section>
        <AiPromptModal
          v-if="!isRoomMode"
          v-model:open="isAiOpen"
          purpose="opening"
          :vibe="config.vibe"
          :player-names="players.map((p) => p.name)"
          @accept="(cards: Card[]) => (aiCards = cards)"
        />
      </div>

      <div
        v-if="!isRoomMode"
        class="sticky bottom-0 z-10 space-y-2 border-t border-white/10 bg-zinc-950/90 px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur-md"
      >
        <p
          v-if="validationError || startError"
          class="text-center text-xs font-semibold text-amber-300"
        >
          {{ startError || validationError }}
        </p>
        <button
          type="button"
          class="min-h-14 w-full rounded-2xl bg-gradient-to-r from-cyan-400 to-pink-500 px-6 text-base font-black text-zinc-950 shadow-lg transition active:translate-y-0.5 disabled:opacity-40"
          :disabled="Boolean(validationError) || isStarting"
          @click="startGame"
        >
          {{ isStarting ? 'Đang xào bài...' : startLabel }}
        </button>
      </div>
    </ClientOnly>
  </section>
</template>
