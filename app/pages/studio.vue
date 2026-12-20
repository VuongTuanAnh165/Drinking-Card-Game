<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import AgeGateModal from '~/components/lobby/AgeGateModal.vue'
import AiPromptModal from '~/components/lobby/AiPromptModal.vue'
import CardVisualEditor from '~/components/studio/CardVisualEditor.vue'
import DeckShareModal from '~/components/studio/DeckShareModal.vue'
import type { AmbientTheme } from '~/components/ui/AmbientBackground.vue'
import { useUserLocalStore } from '~/stores/userLocalStore'
import { createId } from '~/utils/createId'
import type { Card, CardType, CustomDeck, VibeLevel } from '~~/shared/types/game'
import { MAX_DECK_CARDS, deckDisplayName, findDuplicateDeck, importedSharedHash, isShareActive, isShareCode, parseDeckFile, reassignCardIds } from '~~/shared/utils/deckShare'

usePageSeo({
  title: 'Studio bộ bài — LẬT KÈO',
  description: 'Tự chế bộ bài riêng cho hội mình, nhờ AI gợi ý, rồi gửi mã/link 1 chạm qua Zalo để cả nhóm cùng chơi.',
})

type ImportError = 'invalid_code' | 'not_found' | 'expired' | 'invalid' | 'unconfigured' | 'network'
type IncomingDeck = Omit<CustomDeck, 'id' | 'createdAt'> & { id?: string }

const IMPORT_ERRORS: Record<ImportError, { icon: string; title: string; text: string; canRetry: boolean }> = {
  invalid_code: { icon: '🔤', title: 'Mã chia sẻ không hợp lệ', text: 'Mã gồm đúng 6 ký tự chữ và số (không có 0, O, 1, I, L). Kiểm tra lại link bạn nhận được nhé.', canRetry: false },
  not_found: { icon: '🕵️', title: 'Mã chia sẻ không tồn tại', text: 'Không tìm thấy bộ bài nào với mã này. Có thể bạn bè gõ nhầm, nhờ họ gửi lại link nhé.', canRetry: false },
  expired: { icon: '⌛', title: 'Mã chia sẻ đã hết hạn', text: 'Mã chỉ sống 30 ngày. Nhờ người tạo bấm "Tạo mã mới" hoặc gửi file .json cho bạn.', canRetry: false },
  invalid: { icon: '🧩', title: 'Bộ bài bị hỏng', text: 'Dữ liệu bộ bài không hợp lệ nên không thể nhập. Nhờ người tạo chia sẻ lại nhé.', canRetry: false },
  unconfigured: { icon: '🛠️', title: 'Chưa bật chia sẻ bằng mã', text: 'Máy chủ này chưa cấu hình chia sẻ trực tuyến. Nhờ bạn bè gửi file .json thay thế nhé.', canRetry: false },
  network: { icon: '📴', title: 'Không tải được bộ bài', text: 'Mạng đang chập chờn. Kiểm tra Wi-Fi/4G rồi bấm thử lại nhé.', canRetry: true },
}
const VIBES: Array<{ id: VibeLevel; label: string; active: string }> = [
  { id: 'chill', label: '🧊 Làm quen', active: 'border-cyan-400 bg-cyan-500/15 text-cyan-100' },
  { id: 'party', label: '🔥 Hội bạn thân', active: 'border-pink-500 bg-pink-500/15 text-pink-100' },
  { id: 'couple', label: '💘 Cặp đôi', active: 'border-rose-400 bg-rose-500/15 text-rose-100' },
  { id: 'spicy_18', label: '🌶️ 18+ Tinh tế', active: 'border-amber-400 bg-rose-600/20 text-amber-100' },
]
const TYPE_EMOJI: Record<CardType, string> = {
  truth: '🤫',
  dare: '🔥',
  function: '🃏',
  global_rule: '📜',
  group: '🎉',
  duel: '⚔️',
  time_bomb: '💣',
}

const route = useRoute()
const router = useRouter()
const toast = useToast()
const { $firebase } = useNuxtApp()
const userStore = useUserLocalStore()
const theme = useState<AmbientTheme>('latkeo-theme', () => 'party')

const editingId = ref<string | null>(null)
const deck = computed(() => userStore.customDecks.find((d) => d.id === editingId.value))
const editingCard = ref<Card | null>(null)
const deleteTarget = ref<CustomDeck | null>(null)
const isAiOpen = ref(false)
const isShareOpen = ref(false)
const pendingVibe = ref<VibeLevel | null>(null)
/** An imported 18+ deck waits here until this device confirms age; declining keeps it saved but closed. */
const pendingAgeDeckId = ref<string | null>(null)

const importCode = ref('')
const importState = ref<'idle' | 'loading'>('idle')
const importError = ref<ImportError | null>(null)
const pendingImport = ref<{ incoming: IncomingDeck; existing: CustomDeck } | null>(null)
const isFileImporting = ref(false)
const fileInput = ref<HTMLInputElement | null>(null)

const cardCount = computed(() => deck.value?.cards.length ?? 0)
const isFull = computed(() => cardCount.value >= MAX_DECK_CARDS)
const nameError = computed(() => (deck.value && deck.value.name.trim().length < 2 ? 'Đặt tên bộ bài ít nhất 2 ký tự nhé.' : ''))
const playBlockReason = computed(() =>
  !deck.value ? '' : cardCount.value === 0 ? 'Thêm ít nhất 1 lá để chơi hoặc chia sẻ.' : nameError.value,
)

function setTheme(vibe: VibeLevel) {
  theme.value = vibe
}

function newCardId(): string {
  return `c-${createId().slice(0, 12)}`
}

function updateDeck(patch: Partial<CustomDeck>) {
  if (deck.value) userStore.saveCustomDeck({ ...deck.value, ...patch })
}

function openDeck(id: string) {
  const target = userStore.customDecks.find((d) => d.id === id)
  if (target?.vibe === 'spicy_18' && !userStore.ageVerified) {
    pendingAgeDeckId.value = id
    return
  }
  editingId.value = id
  if (target) setTheme(target.vibe)
}

function closeDeck() {
  editingId.value = null
  theme.value = 'party'
}

function createDeck() {
  const id = createId()
  userStore.saveCustomDeck({
    id,
    name: `Bộ bài số ${userStore.customDecks.length + 1}`,
    description: '',
    vibe: 'party',
    cards: [],
    createdAt: Date.now(),
  })
  openDeck(id)
}

function chooseVibe(vibe: VibeLevel) {
  if (vibe === 'spicy_18' && !userStore.ageVerified) {
    pendingVibe.value = vibe
    return
  }
  applyVibe(vibe)
}

function applyVibe(vibe: VibeLevel) {
  if (!deck.value) return
  // Cards follow the deck's vibe so pacing and theme stay consistent
  updateDeck({ vibe, cards: deck.value.cards.map((c) => ({ ...c, vibe })) })
  setTheme(vibe)
}

function confirmAge() {
  userStore.confirmAge18Plus()
  const deckId = pendingAgeDeckId.value
  if (deckId) {
    pendingAgeDeckId.value = null
    openDeck(deckId)
    return
  }
  pendingVibe.value = null
  applyVibe('spicy_18')
}

function cancelAge() {
  if (pendingAgeDeckId.value) {
    toast.add({ title: 'Đã lưu bộ bài 18+ nhưng chưa mở. Xác nhận đủ 18 tuổi khi muốn xem nhé.' })
  }
  pendingAgeDeckId.value = null
  pendingVibe.value = null
}

function addCard() {
  if (!deck.value || isFull.value) return
  editingCard.value = { id: newCardId(), type: 'dare', vibe: deck.value.vibe, intensity: 2, title: '', content: '' }
}

function saveCard(card: Card) {
  if (!deck.value) return
  const cards = [...deck.value.cards]
  const idx = cards.findIndex((c) => c.id === card.id)
  if (idx >= 0) cards[idx] = card
  else if (cards.length < MAX_DECK_CARDS) cards.push(card)
  updateDeck({ cards })
  editingCard.value = null
}

function duplicateCard(card: Card) {
  if (!deck.value || isFull.value) return
  const cards = [...deck.value.cards]
  cards.splice(cards.findIndex((c) => c.id === card.id) + 1, 0, { ...card, id: newCardId() })
  updateDeck({ cards })
}

function removeCard(card: Card) {
  if (!deck.value) return
  const before = deck.value.cards
  const deckId = deck.value.id
  updateDeck({ cards: before.filter((c) => c.id !== card.id) })
  toast.add({
    title: `Đã xóa lá "${card.title}"`,
    actions: [
      {
        label: 'Hoàn tác',
        onClick: () => {
          const target = userStore.customDecks.find((d) => d.id === deckId)
          if (target) userStore.saveCustomDeck({ ...target, cards: before })
        },
      },
    ],
  })
}

function acceptAiCards(cards: Card[]) {
  if (!deck.value) return
  const room = MAX_DECK_CARDS - deck.value.cards.length
  const vibe = deck.value.vibe
  const drafted = cards.slice(0, room).map((c) => ({ ...c, id: newCardId(), vibe, isAiGenerated: true }))
  updateDeck({ cards: [...deck.value.cards, ...drafted] })
  toast.add({
    title: cards.length > room ? `Đã thêm ${drafted.length} lá (bộ bài tối đa ${MAX_DECK_CARDS} lá)` : `Đã thêm ${drafted.length} lá nháp, sửa lại cho chuẩn hội mình nhé!`,
    color: 'success',
  })
}

function confirmDelete() {
  const target = deleteTarget.value
  if (!target) return
  userStore.deleteCustomDeck(target.id)
  if (editingId.value === target.id) closeDeck()
  deleteTarget.value = null
  toast.add({ title: `Đã xóa bộ bài "${deckDisplayName(target, userStore.ageVerified)}"` })
}

function onShared(code: string, sharedAt: number, sharedHash: string) {
  updateDeck({ shareCode: code, sharedAt, sharedHash })
}

function goPlay(mode: 'local' | 'room') {
  if (!deck.value || playBlockReason.value) return
  void router.push({ path: '/setup', query: { ...(mode === 'room' ? { mode: 'room' } : {}), deck: deck.value.id } })
}

// ---------- Nhập bộ bài (mã chia sẻ hoặc file .json) ----------

function storeIncoming(incoming: IncomingDeck, overwrite?: CustomDeck) {
  const id = overwrite?.id ?? createId()
  userStore.saveCustomDeck({
    ...incoming,
    id,
    // Fresh card ids: imported ids may collide with built-in decks or another local copy
    cards: reassignCardIds(incoming.cards, `c-${id.slice(0, 8)}`),
    createdAt: overwrite?.createdAt ?? Date.now(),
    sharedHash: importedSharedHash(incoming),
  })
  toast.add({ title: `Đã nhận bộ bài "${deckDisplayName(incoming, userStore.ageVerified)}" (${incoming.cards.length} lá) 🎉`, color: 'success' })
  openDeck(id)
}

function receiveDeck(incoming: IncomingDeck) {
  const existing = findDuplicateDeck(userStore.customDecks, incoming)
  if (existing) pendingImport.value = { incoming, existing }
  else storeIncoming(incoming)
}

function resolveDuplicate(mode: 'overwrite' | 'keep_both') {
  const pending = pendingImport.value
  if (!pending) return
  pendingImport.value = null
  storeIncoming(pending.incoming, mode === 'overwrite' ? pending.existing : undefined)
}

async function importFromCode(code: string) {
  if (importState.value === 'loading') return
  importError.value = null
  if (!isShareCode(code)) {
    importError.value = 'invalid_code'
    return
  }
  if (!navigator.onLine) {
    importError.value = 'network'
    return
  }
  importState.value = 'loading'
  try {
    // Firebase is only downloaded here, never for offline studio editing
    const { fetchSharedDeck } = await import('~/utils/sharedDeckFetch')
    const result = await fetchSharedDeck($firebase.load, code, Date.now())
    if (!result.ok) {
      importError.value = result.error
      return
    }
    const incoming: IncomingDeck = result.deck
    if (result.authorName && !incoming.description) incoming.description = `Bộ bài của ${result.authorName}`
    receiveDeck(incoming)
  } catch {
    importError.value = 'network'
  } finally {
    importState.value = 'idle'
  }
}

function dismissImportError() {
  importError.value = null
  importCode.value = ''
}

async function onFilePicked(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file || isFileImporting.value) return
  isFileImporting.value = true
  try {
    const result = parseDeckFile(await file.text(), file.size)
    if (!result.ok) {
      toast.add({ title: 'Không nhập được file', description: result.message, color: 'error' })
      return
    }
    receiveDeck({ ...result.deck })
  } catch {
    toast.add({ title: 'Không đọc được file', description: 'Thử chọn lại file .json nhé.', color: 'error' })
  } finally {
    isFileImporting.value = false
  }
}

onMounted(() => {
  const raw = route.query.import
  if (typeof raw !== 'string' || !raw) return
  importCode.value = raw.trim().toUpperCase()
  // Drop ?import from the URL so F5 / back does not import again
  const rest = { ...route.query }
  delete rest.import
  void router.replace({ query: rest })
  void importFromCode(importCode.value)
})
</script>

<template>
  <section class="mx-auto flex w-full max-w-2xl flex-1 flex-col">
    <ClientOnly>
      <template #fallback>
        <div class="flex flex-1 items-center justify-center py-20 text-sm text-zinc-400">Đang mở Studio...</div>
      </template>

      <!-- Đang tải bộ bài được chia sẻ -->
      <div v-if="importState === 'loading'" class="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center" aria-live="polite">
        <div class="h-14 w-14 animate-spin rounded-full border-4 border-white/15 border-t-cyan-400" />
        <p class="text-base font-extrabold text-white">Đang tải bộ bài {{ importCode }}...</p>
        <p class="text-xs text-zinc-400">Chỉ mất một giây thôi.</p>
      </div>

      <!-- Lỗi nhập mã -->
      <div v-else-if="importError" class="flex flex-1 flex-col px-5 pt-10" role="alert">
        <div class="flex flex-1 flex-col items-center justify-center text-center">
          <p class="text-6xl">{{ IMPORT_ERRORS[importError].icon }}</p>
          <h1 class="mt-4 text-2xl font-black text-white">{{ IMPORT_ERRORS[importError].title }}</h1>
          <p v-if="importCode" class="mt-2 font-mono text-lg font-bold tracking-[0.25em] text-zinc-300">{{ importCode }}</p>
          <p class="mt-3 max-w-sm text-sm text-zinc-300">{{ IMPORT_ERRORS[importError].text }}</p>
        </div>
        <div class="space-y-2.5 pt-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          <button
            v-if="IMPORT_ERRORS[importError].canRetry"
            type="button"
            class="min-h-14 w-full rounded-2xl bg-gradient-to-r from-cyan-400 to-pink-500 text-base font-black text-zinc-950 transition active:translate-y-0.5"
            @click="importFromCode(importCode)"
          >
            ↻ Thử lại
          </button>
          <button
            type="button"
            class="min-h-14 w-full rounded-2xl border border-white/15 bg-zinc-900/80 text-base font-extrabold text-zinc-100 transition active:translate-y-0.5"
            @click="dismissImportError"
          >
            🎨 Vào Studio của tôi
          </button>
          <NuxtLink
            to="/"
            class="flex min-h-12 w-full items-center justify-center rounded-2xl text-sm font-bold text-zinc-400"
          >
            ← Về trang chủ
          </NuxtLink>
        </div>
      </div>

      <!-- Sửa một bộ bài -->
      <template v-else-if="deck">
        <header class="flex items-center justify-between gap-3 px-4 pt-[max(1rem,env(safe-area-inset-top))]">
          <button
            type="button"
            class="inline-flex min-h-12 items-center rounded-2xl border border-white/15 bg-zinc-900/80 px-4 text-sm font-bold text-zinc-200"
            @click="closeDeck"
          >
            ← Bộ bài của tôi
          </button>
          <button
            type="button"
            class="min-h-12 rounded-2xl px-3 text-xs font-bold text-rose-300"
            @click="deleteTarget = deck"
          >
            🗑 Xóa bộ
          </button>
        </header>

        <div class="flex-1 space-y-5 px-4 py-5">
          <div class="space-y-3">
            <div>
              <label for="deck-name" class="text-xs font-extrabold uppercase tracking-wider text-zinc-400">Tên bộ bài</label>
              <input
                id="deck-name"
                :value="deck.name"
                type="text"
                maxlength="50"
                class="mt-1.5 min-h-12 w-full rounded-2xl border border-white/15 bg-zinc-900/80 px-3 text-base font-bold text-white focus:border-cyan-400 focus:outline-none"
                placeholder="VD: Kèo họp lớp 12A1"
                @input="updateDeck({ name: ($event.target as HTMLInputElement).value })"
              />
              <p v-if="nameError" class="mt-1 text-xs font-semibold text-amber-300">{{ nameError }}</p>
            </div>
            <div>
              <label for="deck-desc" class="text-xs font-extrabold uppercase tracking-wider text-zinc-400">Mô tả (tùy chọn)</label>
              <textarea
                id="deck-desc"
                :value="deck.description"
                rows="2"
                maxlength="160"
                class="mt-1.5 w-full rounded-2xl border border-white/15 bg-zinc-900/80 p-3 text-base text-white placeholder:text-zinc-500 focus:border-cyan-400 focus:outline-none"
                placeholder="VD: Dành riêng cho hội bạn cấp 3, nhiều chuyện cũ lắm!"
                @input="updateDeck({ description: ($event.target as HTMLTextAreaElement).value })"
              />
            </div>
            <div>
              <p class="text-xs font-extrabold uppercase tracking-wider text-zinc-400">Vibe</p>
              <div class="mt-1.5 grid grid-cols-2 gap-2">
                <button
                  v-for="v in VIBES"
                  :key="v.id"
                  type="button"
                  class="min-h-12 rounded-xl border text-sm font-extrabold transition active:translate-y-0.5"
                  :class="deck.vibe === v.id ? v.active : 'border-white/10 bg-white/5 text-zinc-300'"
                  :aria-pressed="deck.vibe === v.id"
                  @click="chooseVibe(v.id)"
                >
                  {{ v.label }}
                </button>
              </div>
            </div>
          </div>

          <div>
            <div class="flex items-center justify-between text-xs font-extrabold">
              <span class="uppercase tracking-wider text-zinc-400">Lá bài</span>
              <span class="tabular-nums" :class="isFull ? 'text-amber-300' : 'text-zinc-300'">{{ cardCount }}/{{ MAX_DECK_CARDS }} lá</span>
            </div>
            <div class="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10">
              <div
                class="h-full w-full origin-left rounded-full bg-gradient-to-r from-cyan-400 to-pink-500 transition-transform"
                :style="{ transform: `scaleX(${cardCount / MAX_DECK_CARDS})` }"
              />
            </div>
            <div class="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                class="min-h-12 rounded-xl border border-cyan-400/50 bg-cyan-500/15 text-sm font-extrabold text-cyan-100 transition active:translate-y-0.5 disabled:opacity-40"
                :disabled="isFull"
                @click="addCard"
              >
                ＋ Thêm lá
              </button>
              <button
                type="button"
                class="min-h-12 rounded-xl bg-violet-500 text-sm font-black text-white transition active:translate-y-0.5 disabled:opacity-40"
                :disabled="isFull"
                @click="isAiOpen = true"
              >
                ✨ AI soạn nháp
              </button>
            </div>
            <p v-if="isFull" class="mt-1.5 text-center text-xs font-semibold text-amber-300">Bộ bài đã đủ {{ MAX_DECK_CARDS }} lá. Xóa bớt để thêm lá mới.</p>

            <div v-if="cardCount === 0" class="mt-4 rounded-2xl border border-dashed border-white/15 p-6 text-center">
              <p class="text-3xl">🃏</p>
              <p class="mt-2 text-sm font-bold text-zinc-200">Bộ bài đang trống</p>
              <p class="mt-1 text-xs text-zinc-400">Tự viết từng lá, hoặc kể chuyện của hội để AI soạn nháp giúp.</p>
            </div>
            <ul v-else class="mt-4 space-y-2">
              <li
                v-for="(card, i) in deck.cards"
                :key="card.id"
                class="rounded-2xl border border-white/10 bg-zinc-900/80 p-3"
              >
                <button type="button" class="block w-full text-left" @click="editingCard = { ...card }">
                  <p class="flex items-center gap-1.5 text-sm font-extrabold text-white">
                    <span class="text-xs text-zinc-500 tabular-nums">{{ i + 1 }}.</span>
                    <span>{{ TYPE_EMOJI[card.type] }}</span>
                    <span class="truncate">{{ card.title }}</span>
                    <span class="ml-auto shrink-0 text-xs">{{ '🔥'.repeat(card.intensity) }}</span>
                  </p>
                  <p class="mt-1 line-clamp-2 text-xs leading-relaxed text-zinc-300">{{ card.content }}</p>
                </button>
                <div class="mt-2 grid grid-cols-3 gap-1.5">
                  <button type="button" class="min-h-12 rounded-xl bg-white/5 text-xs font-bold text-zinc-200" @click="editingCard = { ...card }">✏️ Sửa</button>
                  <button
                    type="button"
                    class="min-h-12 rounded-xl bg-white/5 text-xs font-bold text-zinc-200 disabled:opacity-40"
                    :disabled="isFull"
                    @click="duplicateCard(card)"
                  >
                    ⧉ Nhân bản
                  </button>
                  <button type="button" class="min-h-12 rounded-xl bg-white/5 text-xs font-bold text-rose-300" @click="removeCard(card)">🗑 Xóa</button>
                </div>
              </li>
            </ul>
          </div>
        </div>

        <!-- Vùng thao tác 1/3 dưới -->
        <div class="sticky bottom-0 z-10 space-y-2 border-t border-white/10 bg-zinc-950/90 px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur-md">
          <p v-if="playBlockReason" class="text-center text-xs font-semibold text-amber-300">{{ playBlockReason }}</p>
          <button
            type="button"
            class="min-h-14 w-full rounded-2xl bg-gradient-to-r from-cyan-400 to-pink-500 text-base font-black text-zinc-950 shadow-lg transition active:translate-y-0.5 disabled:opacity-40"
            :disabled="Boolean(playBlockReason)"
            @click="goPlay('local')"
          >
            🃏 Chơi ngay 1 máy
          </button>
          <div class="grid grid-cols-2 gap-2">
            <button
              type="button"
              class="min-h-12 rounded-2xl border border-pink-400/50 bg-pink-500/15 text-sm font-extrabold text-pink-100 transition active:translate-y-0.5 disabled:opacity-40"
              :disabled="Boolean(playBlockReason)"
              @click="goPlay('room')"
            >
              📡 Tạo phòng với bộ này
            </button>
            <button
              type="button"
              class="min-h-12 rounded-2xl border border-white/15 bg-zinc-900/80 text-sm font-extrabold text-zinc-100 transition active:translate-y-0.5 disabled:opacity-40"
              :disabled="Boolean(playBlockReason)"
              @click="isShareOpen = true"
            >
              🔗 Chia sẻ
            </button>
          </div>
        </div>

        <UModal
          :open="Boolean(editingCard)"
          :title="editingCard && deck.cards.some((c) => c.id === editingCard?.id) ? '✏️ Sửa lá bài' : '＋ Lá bài mới'"
          description="Dùng nút chèn tên để lá bài tự gọi đúng người khi chơi."
          @update:open="(val: boolean) => { if (!val) editingCard = null }"
        >
          <template #body>
            <CardVisualEditor
              v-if="editingCard"
              :key="editingCard.id"
              :card="editingCard"
              :vibe="deck.vibe"
              @save="saveCard"
              @cancel="editingCard = null"
            />
          </template>
        </UModal>
        <AiPromptModal v-model:open="isAiOpen" purpose="studio" :vibe="deck.vibe" @accept="acceptAiCards" />
        <DeckShareModal v-model:open="isShareOpen" :deck="deck" @shared="onShared" />
      </template>

      <!-- Danh sách bộ bài -->
      <template v-else>
        <header class="flex items-center justify-between gap-3 px-4 pt-[max(1rem,env(safe-area-inset-top))]">
          <NuxtLink
            to="/"
            class="inline-flex min-h-12 items-center rounded-2xl border border-white/15 bg-zinc-900/80 px-4 text-sm font-bold text-zinc-200"
          >
            ← Trang chủ
          </NuxtLink>
          <p class="text-sm font-black tracking-widest text-white">STUDIO BỘ BÀI</p>
        </header>

        <div class="flex-1 space-y-3 px-4 py-5">
          <div v-if="userStore.customDecks.length === 0" class="flex flex-col items-center rounded-3xl border border-dashed border-white/15 px-6 py-12 text-center">
            <p class="text-5xl">🎨</p>
            <p class="mt-3 text-lg font-black text-white">Chưa có bộ bài nào</p>
            <p class="mt-1.5 max-w-xs text-sm text-zinc-400">
              Tự chế bộ bài riêng cho hội mình (tối đa {{ MAX_DECK_CARDS }} lá), rồi gửi mã/link qua Zalo để cả nhóm cùng chơi.
            </p>
          </div>
          <ul v-else class="space-y-2.5">
            <li
              v-for="d in userStore.customDecks"
              :key="d.id"
              class="flex items-stretch gap-2 rounded-2xl border border-white/10 bg-zinc-900/80 p-2"
            >
              <button type="button" class="min-h-14 min-w-0 flex-1 rounded-xl px-2 text-left" @click="openDeck(d.id)">
                <p class="truncate text-base font-extrabold text-white">{{ deckDisplayName(d, userStore.ageVerified) }}</p>
                <p class="mt-0.5 text-xs text-zinc-400">
                  {{ VIBES.find((v) => v.id === d.vibe)?.label }} · {{ d.cards.length }} lá
                  <span v-if="isShareActive(d, Date.now())" class="ml-1 font-mono font-bold text-cyan-300">🔗 {{ d.shareCode }}</span>
                </p>
              </button>
              <button
                type="button"
                class="min-h-14 w-14 shrink-0 rounded-xl bg-white/5 text-lg"
                :aria-label="`Xóa bộ bài ${deckDisplayName(d, userStore.ageVerified)}`"
                @click="deleteTarget = d"
              >
                🗑
              </button>
            </li>
          </ul>
        </div>

        <div class="sticky bottom-0 z-10 space-y-2 border-t border-white/10 bg-zinc-950/90 px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur-md">
          <button
            type="button"
            class="min-h-14 w-full rounded-2xl bg-gradient-to-r from-cyan-400 to-pink-500 text-base font-black text-zinc-950 shadow-lg transition active:translate-y-0.5"
            @click="createDeck"
          >
            ＋ Tạo bộ bài mới
          </button>
          <button
            type="button"
            class="min-h-12 w-full rounded-2xl border border-white/15 bg-zinc-900/80 text-sm font-extrabold text-zinc-100 transition active:translate-y-0.5 disabled:opacity-40"
            :disabled="isFileImporting"
            @click="fileInput?.click()"
          >
            {{ isFileImporting ? 'Đang đọc file...' : '📂 Nhập file .json' }}
          </button>
          <input ref="fileInput" type="file" accept=".json,application/json" class="hidden" @change="onFilePicked" />
        </div>
      </template>

      <AgeGateModal :open="Boolean(pendingVibe || pendingAgeDeckId)" @confirm="confirmAge" @cancel="cancelAge" />

      <UModal
        :open="Boolean(deleteTarget)"
        title="🗑 Xóa bộ bài?"
        :description="deleteTarget ? `Bộ bài “${deckDisplayName(deleteTarget, userStore.ageVerified)}” (${deleteTarget.cards.length} lá) sẽ bị xóa khỏi máy này. Mã chia sẻ cũ vẫn dùng được tới khi hết hạn.` : ''"
        @update:open="(val: boolean) => { if (!val) deleteTarget = null }"
      >
        <template #footer>
          <div class="grid w-full grid-cols-2 gap-2">
            <button type="button" class="min-h-12 rounded-xl border border-white/15 bg-white/5 text-sm font-extrabold text-zinc-100" @click="deleteTarget = null">
              Giữ lại
            </button>
            <button type="button" class="min-h-12 rounded-xl bg-rose-500 text-sm font-black text-white" @click="confirmDelete">
              Xóa luôn
            </button>
          </div>
        </template>
      </UModal>

      <UModal
        :open="Boolean(pendingImport)"
        title="📥 Bộ bài này đã có trên máy"
        :description="pendingImport ? `Bạn đã có bộ “${deckDisplayName(pendingImport.existing, userStore.ageVerified)}”. Ghi đè bằng bản mới hay giữ cả hai?` : ''"
        :dismissible="false"
      >
        <template #footer>
          <div class="grid w-full grid-cols-2 gap-2">
            <button type="button" class="min-h-12 rounded-xl border border-white/15 bg-white/5 text-sm font-extrabold text-zinc-100" @click="resolveDuplicate('keep_both')">
              Giữ cả hai
            </button>
            <button type="button" class="min-h-12 rounded-xl bg-cyan-500 text-sm font-black text-zinc-950" @click="resolveDuplicate('overwrite')">
              Ghi đè bản cũ
            </button>
          </div>
        </template>
      </UModal>
    </ClientOnly>
  </section>
</template>
