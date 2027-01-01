<template>
  <section class="space-y-3 rounded-2xl border border-violet-400/40 bg-violet-500/10 p-3.5" :aria-busy="isProcessing">
    <div>
      <h2 class="text-base font-black text-white">🎬 AI Đạo Diễn</h2>
      <p class="mt-0.5 text-xs leading-relaxed text-violet-100">
        Kể chuyện của hội, AI viết kịch bản 3 hồi riêng cho bàn này.
      </p>
      <p class="mt-1 text-xs font-bold text-violet-200">
        {{ noteCount ? `🕵️ Đã nhận ${noteCount} ${isLocal ? 'ghi chú drama' : 'mật báo'}` : emptyNoteText }}
      </p>
    </div>

    <!-- Đã có kịch bản: chỉ tóm tắt, không lộ nội dung -->
    <template v-if="cards.length">
      <div class="rounded-2xl border border-white/10 bg-zinc-900/80 p-3">
        <p class="text-sm font-extrabold text-white">
          {{ isStaticDeck ? `📦 AI đang bận: đã chọn sẵn ${cards.length} lá hợp chuyện của hội` : `✅ Kịch bản ${cards.length} lá đã sẵn sàng` }}
        </p>
        <dl class="mt-2 grid grid-cols-3 gap-2 text-center">
          <div v-for="(label, i) in ACT_LABELS" :key="label" class="rounded-xl bg-black/40 px-1 py-2">
            <dd class="text-lg font-black text-white tabular-nums">{{ acts[i] }}</dd>
            <dt class="text-xs text-zinc-300">{{ label }}</dt>
          </div>
        </dl>
        <p class="mt-2 text-xs text-zinc-400">Nội dung được giấu để bạn cũng bất ngờ như cả bàn.</p>
      </div>

      <div class="grid grid-cols-2 gap-2" role="group" aria-label="Cách trộn bài">
        <button
          v-for="option in MIX_OPTIONS"
          :key="option.label"
          type="button"
          class="min-h-14 rounded-xl border px-2 py-1.5 text-sm font-extrabold transition active:translate-y-0.5 disabled:opacity-50"
          :class="aiDirectorOnly === option.only ? 'border-violet-400 bg-violet-500/30 text-white' : 'border-white/15 bg-white/5 text-zinc-300'"
          :aria-pressed="aiDirectorOnly === option.only"
          :disabled="disabled"
          @click="apply(cards, option.only)"
        >
          {{ option.label }}
          <span class="block text-xs font-semibold text-zinc-300">{{ option.only ? cards.length : mixedCount }} lượt</span>
        </button>
      </div>

      <ul v-if="isPreviewing" class="max-h-72 space-y-2 overflow-y-auto pr-1">
        <li v-for="card in cards" :key="card.id" class="rounded-xl border border-white/10 bg-zinc-900/80 p-3">
          <p class="text-sm font-extrabold text-white">{{ card.title }}</p>
          <p class="mt-0.5 text-xs leading-relaxed text-zinc-300">{{ card.content }}</p>
        </li>
      </ul>

      <div class="grid grid-cols-2 gap-2">
        <button
          type="button"
          class="min-h-12 rounded-xl border border-white/15 bg-white/5 text-sm font-extrabold text-zinc-100 transition active:translate-y-0.5"
          :aria-expanded="isPreviewing"
          @click="isPreviewing = !isPreviewing"
        >
          {{ isPreviewing ? '🙈 Giấu lại' : '👁️ Xem trước' }}
        </button>
        <button
          type="button"
          class="min-h-12 rounded-xl border border-white/15 bg-white/5 text-sm font-extrabold text-zinc-100 transition active:translate-y-0.5 disabled:opacity-50"
          :disabled="disabled"
          @click="apply([], false)"
        >
          ↺ Bỏ, viết lại
        </button>
      </div>
    </template>

    <div v-else-if="unsaved" class="space-y-2 rounded-2xl border border-amber-400/40 bg-amber-500/10 p-3" role="alert">
      <p class="text-sm font-bold text-amber-100">Kịch bản {{ unsaved.cards.length }} lá đã viết xong nhưng chưa lưu được vào phòng.</p>
      <div class="grid grid-cols-2 gap-2">
        <button type="button" class="min-h-12 rounded-xl border border-white/15 bg-white/5 text-sm font-extrabold text-zinc-100" @click="unsaved = null">
          Bỏ
        </button>
        <button
          type="button"
          class="min-h-12 rounded-xl bg-amber-400 text-sm font-black text-zinc-950 disabled:opacity-50"
          :disabled="disabled"
          @click="saveUnsaved"
        >
          💾 Lưu lại
        </button>
      </div>
    </div>

    <template v-else>
      <div>
        <label :for="briefId" class="text-xs font-bold text-zinc-200">Bối cảnh / kịch bản bàn chơi</label>
        <textarea
          :id="briefId"
          v-model="brief"
          rows="3"
          maxlength="400"
          :disabled="isProcessing"
          placeholder="VD: Hội cấp 3 gặp lại sau 5 năm, Tuấn mới chia tay, Hà nợ cả nhóm một chầu..."
          class="mt-1.5 w-full rounded-xl border border-white/15 bg-zinc-900/80 p-3 text-base text-white placeholder:text-zinc-500 outline-none focus:border-violet-400"
        />
        <div class="mt-1.5 flex flex-wrap gap-2">
          <button
            v-for="sample in SAMPLES"
            :key="sample.label"
            type="button"
            class="min-h-12 rounded-full border border-white/15 bg-white/5 px-3 text-xs font-bold text-zinc-200 transition active:translate-y-0.5"
            :disabled="isProcessing"
            @click="brief = sample.brief"
          >
            {{ sample.label }}
          </button>
        </div>
      </div>

      <div class="grid grid-cols-3 gap-2" role="group" aria-label="Số lá kịch bản">
        <button
          v-for="n in [16, 20, 24]"
          :key="n"
          type="button"
          class="min-h-12 rounded-xl border text-sm font-extrabold transition active:translate-y-0.5"
          :class="count === n ? 'border-violet-400 bg-violet-500/30 text-white' : 'border-white/15 bg-white/5 text-zinc-300'"
          :aria-pressed="count === n"
          :disabled="isProcessing"
          @click="count = n"
        >
          {{ n }} lá
        </button>
      </div>

      <div ref="turnstileEl" class="flex min-h-[65px] justify-center" />

      <p v-if="!online" class="text-center text-xs font-semibold text-amber-300" role="alert">
        📴 Đang mất mạng, AI tạm nghỉ. Cứ chơi bằng kho bài có sẵn nhé!
      </p>
      <p v-else-if="errorMessage" class="text-center text-xs font-semibold text-amber-300" role="alert">{{ errorMessage }}</p>
      <p v-if="isProcessing" class="text-center text-xs font-semibold text-violet-100" role="status">
        {{ loadingLine }} (có thể mất tới 15 giây)
      </p>

      <button
        type="button"
        class="min-h-14 w-full rounded-2xl bg-violet-500 text-base font-black text-white transition active:translate-y-0.5 disabled:opacity-40"
        :disabled="!canSubmit"
        @click="generate"
      >
        {{ isProcessing ? 'Đang viết kịch bản...' : '🎬 Đạo diễn cho bàn này' }}
      </button>
      <p class="text-xs leading-relaxed text-zinc-400">
        Tên, tâm trạng và {{ isLocal ? 'ghi chú' : 'mật báo' }} của người chơi sẽ được gửi cho dịch vụ AI bên ngoài để viết bài.
      </p>
    </template>
  </section>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, useId, watch } from 'vue'
import { type AiTableMode, useAiDeckRequest } from '~/composables/useAiDeckRequest'
import { DEFAULT_SCENARIO_BRIEF, countActs, toAiPlayers } from '~/utils/scenario'
import type { Card, Player, VibeLevel } from '~~/shared/types/game'

export interface ScenarioChoice {
  cards: Card[]
  scenarioBrief: string
  aiDirectorOnly: boolean
}

/** AI Director for /setup and the room lobby. The parent owns the cards; this panel never shows them unless asked. */
const props = defineProps<{
  vibe: VibeLevel
  /** Turns of the table when the screenplay is mixed with the other cards. */
  mixedCount: number
  players: Player[]
  tableMode: AiTableMode
  cards: Card[]
  aiDirectorOnly: boolean
  scenarioBrief?: string
  disabled?: boolean
  /** Returns false when the choice could not be stored; the panel then keeps the screenplay and offers a retry. */
  save: (choice: ScenarioChoice) => boolean | Promise<boolean>
}>()
/** True while the AI writes: starting the game then would throw the screenplay away. */
const busy = defineModel<boolean>('busy', { default: false })

const ACT_LABELS = ['Châm ngòi', 'Gài bẫy', 'Cao trào']
const MIX_OPTIONS = [
  { label: '🔀 Đan xen kho bài', only: false },
  { label: '🎬 Chỉ kịch bản riêng', only: true },
]
const SAMPLES = [
  { label: '🎓 Họp lớp', brief: 'Hội bạn cấp 3 họp lớp sau nhiều năm, nhiều chuyện tình học trò chưa từng kể.' },
  { label: '💔 Hậu chia tay', brief: 'Trong bàn có người mới chia tay, cả hội vừa an ủi vừa cà khịa, cấm bi lụy.' },
  { label: '💼 Team công ty', brief: 'Đồng nghiệp đi chơi sau giờ làm, khui chuyện deadline và họp hành, không đụng chuyện lương thưởng của nhau.' },
  { label: '🎂 Sinh nhật', brief: 'Tiệc sinh nhật: chủ tiệc là tâm điểm, cả bàn lần lượt khui kỷ niệm với chủ tiệc.' },
  { label: '💘 Ghép đôi', brief: 'Bàn có hai người đang mập mờ, cả hội âm mưu đẩy thuyền mà không nói thẳng ra.' },
  { label: '🔥 Bóc phốt bạn thân', brief: 'Hội bạn thân lâu năm, biết hết tật xấu của nhau, tối nay lật kèo bóc phốt vui vẻ.' },
]

const turnstileEl = ref<HTMLElement | null>(null)
const { online, isProcessing, errorMessage, loadingLine, isReady, request } = useAiDeckRequest(turnstileEl)
const briefId = useId()
const brief = ref(props.scenarioBrief ?? '')
const count = ref(20)
const isPreviewing = ref(false)
/** Written but not stored yet: each screenplay costs a daily AI use. */
const unsaved = ref<ScenarioChoice | null>(null)

const isLocal = computed(() => props.tableMode === 'local')
const noteCount = computed(() => props.players.filter((p) => p.secretNote).length)
const emptyNoteText = computed(() =>
  isLocal.value ? 'Mẹo: bấm 🎭 cạnh tên từng người để thêm drama.' : 'Mẹo: mỗi người có thể thả mật báo trong "Sửa hồ sơ".',
)
const acts = computed(() => countActs(props.cards))
const isStaticDeck = computed(() => props.cards.every((c) => !c.isAiGenerated))
// Mood chips or tips alone are enough material: the story box stays optional then
const hasMaterial = computed(
  () => brief.value.trim().length >= 2 || props.players.some((p) => p.secretNote || p.personaTags?.length),
)
const canSubmit = computed(() => isReady.value && !props.disabled && props.players.length >= 2 && hasMaterial.value)

watch(isProcessing, (value) => {
  busy.value = value
})
onBeforeUnmount(() => {
  busy.value = false
})

async function apply(cards: Card[], aiDirectorOnly: boolean) {
  isPreviewing.value = false
  return props.save({ cards, scenarioBrief: brief.value.trim(), aiDirectorOnly })
}

async function saveUnsaved() {
  const choice = unsaved.value
  if (choice && (await props.save(choice))) unsaved.value = null
}

async function generate() {
  if (!canSubmit.value) return
  const vibe = props.vibe
  const result = await request({
    purpose: 'director',
    vibe: props.vibe,
    prompt: brief.value.trim().length >= 2 ? brief.value.trim() : DEFAULT_SCENARIO_BRIEF,
    players: toAiPlayers(props.players),
    tableMode: props.tableMode,
    count: count.value,
  })
  if (!result) return
  if (props.vibe !== vibe) {
    errorMessage.value = 'Bạn vừa đổi cấp độ bàn nên kịch bản cũ không còn hợp. Bấm đạo diễn lại nhé!'
    return
  }
  const choice = { cards: result.cards, scenarioBrief: brief.value.trim(), aiDirectorOnly: props.aiDirectorOnly }
  if (!(await props.save(choice))) unsaved.value = choice
}
</script>
