<template>
  <UModal
    :open="open"
    title="🗳️ Cả bàn chấm điểm"
    :description="target ? `${target.avatar} ${target.name} làm có đạt không? Hòa là Phạt!` : ''"
    @update:open="(val: boolean) => !val && emit('cancel')"
  >
    <template #body>
      <div class="space-y-2">
        <div
          v-for="voter in voters"
          :key="voter.id"
          class="flex items-center justify-between gap-2 rounded-2xl border border-white/10 bg-zinc-900 p-2.5"
        >
          <span class="min-w-0 truncate text-sm font-bold text-white">{{ voter.avatar }} {{ voter.name }}</span>
          <div class="flex shrink-0 gap-1.5">
            <button
              type="button"
              class="min-h-12 rounded-xl border px-3 text-xs font-extrabold transition active:translate-y-0.5"
              :class="votes[voter.id] === 'pass' ? 'border-emerald-400 bg-emerald-500 text-zinc-950' : 'border-white/15 bg-white/5 text-emerald-200'"
              @click="castVote(voter.id, 'pass')"
            >
              👍 Đạt
            </button>
            <button
              type="button"
              class="min-h-12 rounded-xl border px-3 text-xs font-extrabold transition active:translate-y-0.5"
              :class="votes[voter.id] === 'fail' ? 'border-rose-400 bg-rose-500 text-white' : 'border-white/15 bg-white/5 text-rose-200'"
              @click="castVote(voter.id, 'fail')"
            >
              👎 Phạt
            </button>
          </div>
        </div>
        <p class="pt-1 text-center text-xs font-bold text-zinc-300">
          👍 {{ tally.pass }} · 👎 {{ tally.fail }} — {{ verdictText }}
        </p>
      </div>
    </template>

    <template #footer>
      <button
        type="button"
        class="min-h-12 w-full rounded-xl bg-amber-500 px-4 text-sm font-extrabold text-zinc-950 transition active:translate-y-0.5"
        @click="emit('confirm', { ...votes })"
      >
        Chốt phiếu
      </button>
    </template>
  </UModal>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { evaluateVoteOutcome } from '~/composables/useGameEngine'
import type { Player } from '~~/shared/types/game'

const props = defineProps<{
  open: boolean
  target: Player | null
  players: readonly Player[]
}>()

const emit = defineEmits<{
  confirm: [votes: Record<string, 'pass' | 'fail'>]
  cancel: []
}>()

const votes = ref<Record<string, 'pass' | 'fail'>>({})

const voters = computed(() =>
  props.players.filter((p) => p.status === 'active' && p.id !== props.target?.id),
)
const tally = computed(() => {
  const outcome = evaluateVoteOutcome(votes.value)
  return { pass: outcome.passCount, fail: outcome.failCount, result: outcome.result }
})
const verdictText = computed(() => {
  if (tally.value.pass + tally.value.fail === 0) return 'Chưa ai bấm, mặc định Đạt'
  return tally.value.result === 'fail' ? 'Đang nghiêng về PHẠT' : 'Đang nghiêng về ĐẠT'
})

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) votes.value = {}
  },
)

function castVote(uid: string, choice: 'pass' | 'fail') {
  votes.value = { ...votes.value, [uid]: choice }
}
</script>
