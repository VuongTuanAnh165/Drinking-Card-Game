<template>
  <div class="space-y-4">
    <div class="grid grid-cols-2 gap-1 rounded-2xl border border-white/10 bg-black/40 p-1" role="tablist">
      <button
        v-for="tab in TABS"
        :key="tab.value"
        type="button"
        role="tab"
        class="min-h-12 rounded-xl text-sm font-extrabold transition"
        :class="view === tab.value ? 'bg-white/15 text-white' : 'text-zinc-400'"
        :aria-selected="view === tab.value"
        @click="view = tab.value"
      >
        {{ tab.label }}
      </button>
    </div>

    <div v-if="view === 'preview'" class="pointer-events-none">
      <PlayingCard
        :card="previewCard"
        :resolved-title="fillSample(draft.title) || 'Tiêu đề lá bài'"
        :resolved-content="fillSample(draft.content) || 'Nội dung lá bài sẽ hiện ở đây.'"
        :current-player="SAMPLE_PLAYER"
        default-penalty="alcohol_25"
        :is-flipped="true"
        :can-interact="false"
      />
      <p class="mt-2 text-center text-[11px] text-zinc-500">Tên trong bản xem trước chỉ là ví dụ.</p>
    </div>

    <template v-else>
      <fieldset>
        <legend class="text-xs font-extrabold uppercase tracking-wider text-zinc-400">Loại lá</legend>
        <div class="mt-1.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <button
            v-for="t in CARD_TYPES"
            :key="t.value"
            type="button"
            class="min-h-12 rounded-xl border px-2 text-xs font-extrabold transition active:translate-y-0.5"
            :class="draft.type === t.value ? 'border-cyan-400 bg-cyan-500/20 text-cyan-100' : 'border-white/10 bg-white/5 text-zinc-300'"
            :aria-pressed="draft.type === t.value"
            @click="setType(t.value)"
          >
            {{ t.emoji }} {{ t.label }}
          </button>
        </div>
        <p class="mt-1 text-[11px] text-zinc-500">{{ typeHint }}</p>
      </fieldset>

      <fieldset>
        <legend class="text-xs font-extrabold uppercase tracking-wider text-zinc-400">Độ nóng</legend>
        <div class="mt-1.5 grid grid-cols-3 gap-2">
          <button
            v-for="lv in INTENSITIES"
            :key="lv.value"
            type="button"
            class="min-h-12 rounded-xl border text-xs font-extrabold transition active:translate-y-0.5"
            :class="draft.intensity === lv.value ? 'border-pink-400 bg-pink-500/20 text-pink-100' : 'border-white/10 bg-white/5 text-zinc-300'"
            :aria-pressed="draft.intensity === lv.value"
            @click="draft.intensity = lv.value"
          >
            {{ '🔥'.repeat(lv.value) }} {{ lv.label }}
          </button>
        </div>
      </fieldset>

      <div>
        <label for="card-title" class="text-xs font-extrabold uppercase tracking-wider text-zinc-400">Tiêu đề</label>
        <input
          id="card-title"
          v-model="draft.title"
          type="text"
          maxlength="60"
          class="mt-1.5 min-h-12 w-full rounded-2xl border border-white/15 bg-zinc-900/80 px-3 text-base text-white placeholder:text-zinc-500 focus:border-cyan-400 focus:outline-none"
          placeholder="VD: Bí mật phòng 302"
        />
      </div>

      <div>
        <div class="flex items-end justify-between gap-2">
          <label for="card-content" class="text-xs font-extrabold uppercase tracking-wider text-zinc-400">Nội dung</label>
          <span class="text-[11px] tabular-nums" :class="draft.content.length > 250 ? 'text-rose-300' : 'text-zinc-500'">
            {{ draft.content.length }}/250
          </span>
        </div>
        <textarea
          id="card-content"
          ref="contentEl"
          v-model="draft.content"
          rows="4"
          maxlength="250"
          class="mt-1.5 w-full rounded-2xl border border-white/15 bg-zinc-900/80 p-3 text-base text-white placeholder:text-zinc-500 focus:border-cyan-400 focus:outline-none"
          placeholder="VD: {player} kể lại lần quê nhất trước mặt {randomPlayer}."
        />
        <div class="mt-1.5 flex flex-wrap gap-1.5" aria-label="Chèn tên người chơi">
          <button
            v-for="tag in TAGS"
            :key="tag.value"
            type="button"
            class="min-h-10 rounded-full border border-violet-400/40 bg-violet-500/10 px-3 text-xs font-bold text-violet-100 transition active:translate-y-0.5"
            @mousedown.prevent
            @click="insertTag(tag.value)"
          >
            + {{ tag.label }}
          </button>
        </div>
      </div>

      <div v-if="draft.type === 'function'">
        <p class="text-xs font-extrabold uppercase tracking-wider text-zinc-400">Hiệu ứng</p>
        <div class="mt-1.5 grid grid-cols-3 gap-2">
          <button
            v-for="fx in EFFECTS"
            :key="fx.value"
            type="button"
            class="min-h-12 rounded-xl border px-1 text-xs font-extrabold transition active:translate-y-0.5"
            :class="draft.functionEffect === fx.value ? 'border-amber-400 bg-amber-500/20 text-amber-100' : 'border-white/10 bg-white/5 text-zinc-300'"
            :aria-pressed="draft.functionEffect === fx.value"
            @click="draft.functionEffect = fx.value"
          >
            {{ fx.label }}
          </button>
        </div>
      </div>

      <div v-if="showDuration" class="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/5 p-3">
        <label for="card-duration" class="text-sm font-bold text-zinc-200">Hiệu lực trong (lượt)</label>
        <input
          id="card-duration"
          v-model.number="draft.durationTurns"
          type="number"
          inputmode="numeric"
          min="1"
          max="10"
          class="min-h-12 w-20 rounded-xl border border-white/15 bg-black/40 text-center text-base font-bold text-white focus:border-cyan-400 focus:outline-none"
        />
      </div>

      <div class="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/5 p-3">
        <label class="flex min-h-12 flex-1 cursor-pointer items-center gap-2 text-sm font-bold text-zinc-200">
          <input v-model="hasTimer" type="checkbox" class="h-5 w-5 accent-cyan-500" />
          ⏱️ Đếm ngược
        </label>
        <input
          v-if="hasTimer"
          v-model.number="draft.timerSeconds"
          type="number"
          inputmode="numeric"
          min="3"
          max="120"
          aria-label="Số giây đếm ngược"
          class="min-h-12 w-20 rounded-xl border border-white/15 bg-black/40 text-center text-base font-bold text-white focus:border-cyan-400 focus:outline-none"
        />
        <span v-if="hasTimer" class="text-xs text-zinc-400">giây</span>
      </div>

      <label class="flex min-h-12 cursor-pointer items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-3 text-sm font-bold text-zinc-200">
        <input v-model="draft.requiresVote" type="checkbox" class="h-5 w-5 accent-amber-500" />
        🗳️ Cả bàn chấm Đạt / Phạt sau khi làm
      </label>
    </template>

    <ul v-if="errors.length" class="space-y-1 rounded-2xl border border-rose-400/40 bg-rose-500/10 p-3" role="alert">
      <li v-for="err in errors" :key="err" class="text-xs font-semibold text-rose-200">• {{ err }}</li>
    </ul>

    <div class="grid grid-cols-2 gap-2">
      <button
        type="button"
        class="min-h-12 rounded-xl border border-white/15 bg-white/5 text-sm font-extrabold text-zinc-100 transition active:translate-y-0.5"
        @click="emit('cancel')"
      >
        Hủy
      </button>
      <button
        type="button"
        class="min-h-12 rounded-xl bg-gradient-to-r from-cyan-400 to-pink-500 text-sm font-black text-zinc-950 transition active:translate-y-0.5"
        @click="save"
      >
        ✅ Lưu lá này
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, reactive, ref, watch } from 'vue'
import PlayingCard from '~/components/game/PlayingCard.vue'
import { createPlayerEntity } from '~/composables/useGameEngine'
import { CardSchema } from '~~/shared/schemas/gameSchemas'
import type { Card, CardType, FunctionEffect, VibeLevel } from '~~/shared/types/game'

/** The draft is copied once: the parent remounts this editor (:key) for each card. */
const props = defineProps<{ card: Card; vibe: VibeLevel }>()
const emit = defineEmits<{ save: [card: Card]; cancel: [] }>()

const TABS = [
  { value: 'edit', label: '✏️ Soạn' },
  { value: 'preview', label: '👁 Xem trước' },
] as const
const CARD_TYPES: Array<{ value: CardType; label: string; emoji: string; hint: string }> = [
  { value: 'truth', label: 'Thật', emoji: '🤫', hint: 'Câu hỏi phải trả lời thật lòng, không thì phạt.' },
  { value: 'dare', label: 'Thách', emoji: '🔥', hint: 'Thử thách phải làm ngay, không làm thì phạt.' },
  { value: 'group', label: 'Cả Bàn', emoji: '🎉', hint: 'Cả bàn cùng chơi, ai thua thì phạt.' },
  { value: 'duel', label: 'Đấu Đôi', emoji: '⚔️', hint: 'Hai người đối đầu, người thua chịu phạt.' },
  { value: 'time_bomb', label: 'Bom Hẹn Giờ', emoji: '💣', hint: 'Làm xong trước khi hết giờ, nổ là phạt.' },
  { value: 'global_rule', label: 'Luật Ngầm', emoji: '📜', hint: 'Luật áp cho cả bàn trong vài lượt, ai phạm là phạt.' },
  { value: 'function', label: 'Chức Năng', emoji: '🃏', hint: 'Khiên miễn phạt, Đảo chiều lượt hoặc Cạ cứng.' },
]
const INTENSITIES = [
  { value: 1, label: 'Nhẹ' },
  { value: 2, label: 'Vừa' },
  { value: 3, label: 'Cháy' },
] as const
const EFFECTS: Array<{ value: FunctionEffect; label: string }> = [
  { value: 'shield', label: '🛡️ Khiên' },
  { value: 'reverse', label: '🔄 Đảo chiều' },
  { value: 'soulmate', label: '🤝 Cạ cứng' },
]
const TAGS = [
  { value: '{player}', label: 'Người rút' },
  { value: '{nextPlayer}', label: 'Người kế' },
  { value: '{randomPlayer}', label: 'Ngẫu nhiên' },
  { value: '{oppositeGender}', label: 'Khác giới' },
] as const
const SAMPLE_NAMES: Record<string, string> = {
  '{player}': 'Minh',
  '{nextPlayer}': 'Lan',
  '{randomPlayer}': 'Tuấn',
  '{oppositeGender}': 'Hà',
}
const SAMPLE_PLAYER = createPlayerEntity({ id: 'preview', name: 'Minh', avatar: '😎', isNonAlcohol: false }, 0)
const FIELD_MESSAGES: Record<string, string> = {
  timerSeconds: 'Thời gian đếm ngược từ 3 đến 120 giây.',
  durationTurns: 'Số lượt hiệu lực từ 1 đến 10.',
}

const view = ref<'edit' | 'preview'>('edit')
const contentEl = ref<HTMLTextAreaElement | null>(null)
const draft = reactive<Card>({ ...props.card })
const hasTimer = ref(Boolean(props.card.timerSeconds))
const errors = ref<string[]>([])

const typeHint = computed(() => CARD_TYPES.find((t) => t.value === draft.type)?.hint ?? '')
const showDuration = computed(
  () => draft.type === 'global_rule' || (draft.type === 'function' && draft.functionEffect === 'soulmate'),
)
const previewCard = computed<Card>(() => ({ ...draft, vibe: props.vibe }))

function setType(type: CardType) {
  draft.type = type
  if (type === 'function') draft.functionEffect ??= 'shield'
  if (type === 'global_rule') draft.durationTurns ??= 4
  if (type === 'time_bomb' && !hasTimer.value) {
    hasTimer.value = true
    draft.timerSeconds = 30
  }
}

watch(hasTimer, (on) => {
  if (on) draft.timerSeconds ??= 30
})

function fillSample(text: string): string {
  return text.replace(/\{(player|nextPlayer|randomPlayer|oppositeGender)\}/g, (tag) => SAMPLE_NAMES[tag] ?? tag)
}

async function insertTag(tag: string) {
  const el = contentEl.value
  const start = el?.selectionStart ?? draft.content.length
  const end = el?.selectionEnd ?? start
  draft.content = `${draft.content.slice(0, start)}${tag}${draft.content.slice(end)}`.slice(0, 250)
  await nextTick()
  if (!el) return
  const caret = Math.min(start + tag.length, draft.content.length)
  el.focus()
  el.setSelectionRange(caret, caret)
}

function save() {
  const candidate: Card = {
    id: draft.id,
    type: draft.type,
    vibe: props.vibe,
    intensity: draft.intensity,
    title: draft.title,
    content: draft.content,
    ...(draft.requiresVote ? { requiresVote: true } : {}),
    ...(hasTimer.value ? { timerSeconds: Number(draft.timerSeconds) } : {}),
    ...(showDuration.value ? { durationTurns: Number(draft.durationTurns) } : {}),
    ...(draft.type === 'function' && draft.functionEffect ? { functionEffect: draft.functionEffect } : {}),
    ...(draft.isAiGenerated ? { isAiGenerated: true } : {}),
  }
  const parsed = CardSchema.safeParse(candidate)
  if (!parsed.success) {
    const messages = parsed.error.issues.map((issue) => {
      const field = String(issue.path[0] ?? '')
      return FIELD_MESSAGES[field] ?? (field === 'title' || field === 'content' ? issue.message : 'Lá bài chưa hợp lệ, kiểm tra lại các ô nhé.')
    })
    errors.value = [...new Set(messages)]
    view.value = 'edit'
    return
  }
  errors.value = []
  // candidate never carries undefined keys, so parsed output is Firestore-safe as is
  emit('save', parsed.data)
}
</script>
