<template>
  <UModal
    :open="open"
    :title="mode === 'mate' ? '🔗 Chọn Cạ Cứng Đồng Hành' : '👑 Đặt Luật Vua Mới (Lá J)'"
    :description="
      mode === 'mate'
        ? 'Trong 4 lượt tới, một người chịu phạt thì người kia phải chịu phạt chung!'
        : 'Luật sẽ được ghim trên đầu màn hình suốt 5 lượt. Ai vi phạm là uống!'
    "
    :dismissible="false"
  >
    <template #body>
      <!-- Chế độ chọn Cạ Cứng -->
      <div v-if="mode === 'mate'" class="grid grid-cols-2 gap-2.5">
        <button
          v-for="player in candidateMates"
          :key="player.id"
          type="button"
          class="flex min-h-14 items-center gap-2.5 rounded-2xl border p-3 text-left transition active:translate-y-0.5"
          :class="
            selectedMateUid === player.id
              ? 'border-pink-400 bg-pink-500/20 text-white'
              : 'border-white/10 bg-zinc-900 text-zinc-200 hover:border-white/25'
          "
          @click="selectedMateUid = player.id"
        >
          <span class="text-2xl">{{ player.avatar }}</span>
          <span class="truncate text-sm font-bold">{{ player.name }}</span>
        </button>
      </div>

      <!-- Chế độ nhập Luật Vua (Lá J) -->
      <div v-else class="space-y-3">
        <div>
          <label class="mb-1 block text-xs font-bold text-zinc-400">Tên luật ngắn gọn</label>
          <input
            v-model="ruleTitle"
            type="text"
            maxlength="40"
            placeholder="VD: Cấm nói tiếng Anh"
            class="min-h-12 w-full rounded-xl border border-white/15 bg-black/50 px-3 text-sm text-white outline-none focus:border-amber-400"
          />
        </div>
        <div>
          <label class="mb-1 block text-xs font-bold text-zinc-400">Chi tiết hình phạt</label>
          <textarea
            v-model="ruleText"
            rows="2"
            maxlength="160"
            placeholder="Ai chêm từ tiếng Anh phải uống 1 ngụm..."
            class="w-full rounded-xl border border-white/15 bg-black/50 p-3 text-sm text-white outline-none focus:border-amber-400"
          />
        </div>

        <div>
          <p class="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-300">
            ⚡ Gợi ý nhanh 1 chạm:
          </p>
          <div class="flex max-h-36 flex-wrap gap-1.5 overflow-y-auto">
            <button
              v-for="(preset, idx) in JACK_SUGGESTED_RULES"
              :key="idx"
              type="button"
              class="min-h-12 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-left text-xs text-zinc-200 hover:border-amber-400/50 hover:bg-amber-500/10"
              @click="applySuggestedRule(preset)"
            >
              {{ preset }}
            </button>
          </div>
        </div>
      </div>
    </template>

    <template #footer>
      <button
        v-if="mode === 'mate'"
        type="button"
        class="min-h-12 w-full rounded-xl bg-pink-500 px-4 text-sm font-extrabold text-white transition active:translate-y-0.5 disabled:opacity-40"
        :disabled="!selectedMateUid"
        @click="selectedMateUid && emit('confirmMate', selectedMateUid)"
      >
        Xác nhận Cạ cứng 🔗
      </button>

      <button
        v-else
        type="button"
        class="min-h-12 w-full rounded-xl bg-amber-500 px-4 text-sm font-extrabold text-zinc-950 transition active:translate-y-0.5 disabled:opacity-40"
        :disabled="!ruleText.trim()"
        @click="emit('confirmRule', ruleTitle.trim() || 'Luật Vua', ruleText.trim())"
      >
        Ghim Luật Lên Bàn 👑
      </button>
    </template>
  </UModal>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { JACK_SUGGESTED_RULES } from '~/data/decks/kings-cup'
import type { Player } from '~~/shared/types/game'

const props = defineProps<{
  open: boolean
  mode: 'mate' | 'new_rule'
  players: readonly Player[]
  currentTurnUid: string
}>()

const emit = defineEmits<{
  confirmMate: [mateUid: string]
  confirmRule: [title: string, text: string]
}>()

const selectedMateUid = ref<string>('')
const ruleTitle = ref('Luật Vua')
const ruleText = ref('')

const candidateMates = computed(() =>
  props.players.filter((p) => p.status === 'active' && p.id !== props.currentTurnUid),
)

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      selectedMateUid.value = candidateMates.value[0]?.id ?? ''
      ruleTitle.value = 'Luật Vua'
      ruleText.value = ''
    }
  },
)

function applySuggestedRule(preset: string) {
  const head = preset.split('—')[0]!.trim()
  // Cut at a word boundary so the pinned chip stays readable
  ruleTitle.value =
    head.length <= 30 ? head : `${head.slice(0, 30).replace(/\s+\S*$/, '')}…`
  ruleText.value = preset
}
</script>
