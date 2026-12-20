<script setup lang="ts">
import { computed, ref } from 'vue'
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
import type { Player } from '~~/shared/types/game'

useHead({ title: 'Bày bàn chơi — LẬT KÈO' })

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
const selectedCustomDeckId = ref<string | null>(previousGame?.config.customDeckId ?? null)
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
const startError = ref('')

theme.value = config.value.tableType === 'kings_cup' ? 'kings_cup' : config.value.vibe

const selectedCustomDeck = computed(() =>
  config.value.tableType === 'deck'
    ? userStore.customDecks.find((d) => d.id === selectedCustomDeckId.value)
    : undefined,
)

const validationError = computed(() => {
  if (players.value.length < 2) {
    return `Cần ít nhất 2 người chơi (đang có ${players.value.length}).`
  }
  if (config.value.tableType === 'deck' && config.value.vibe === 'spicy_18' && !userStore.ageVerified) {
    return 'Chế độ 18+ cần xác nhận độ tuổi trước khi vào bàn.'
  }
  return ''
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
    })
    if (!gameStore.isPlaying) {
      startError.value = 'Không đủ lá bài cho cấu hình này. Hãy đổi bộ lọc hoặc cấp độ khác nhé!'
      return
    }
    await router.push('/play/local')
  } finally {
    isStarting.value = false
  }
}
</script>

<template>
  <section class="mx-auto flex w-full max-w-2xl flex-1 flex-col">
    <header class="flex items-center justify-between gap-3 px-4 pt-4">
      <NuxtLink
        to="/"
        class="inline-flex min-h-12 items-center rounded-2xl border border-white/15 bg-zinc-900/80 px-4 text-sm font-bold text-zinc-200"
      >
        ← Trang chủ
      </NuxtLink>
      <p class="text-sm font-black tracking-widest text-white">BÀY BÀN CHƠI</p>
    </header>

    <ClientOnly>
      <template #fallback>
        <div class="flex flex-1 items-center justify-center py-20 text-sm text-zinc-400">
          Đang dọn bàn tiệc...
        </div>
      </template>

      <div class="flex-1 space-y-6 px-4 py-5">
        <div
          v-if="hasUnfinishedGame"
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

        <section>
          <p class="mb-2 text-xs font-extrabold uppercase tracking-wider text-zinc-400">
            Người chơi
          </p>
          <PlayerSetup v-model="players" />
        </section>
      </div>

      <div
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
