<template>
  <UModal
    :open="Boolean(vote)"
    title="🗳️ Cả bàn chấm điểm"
    :description="target ? `${target.avatar} ${target.name} làm có đạt không? Hòa là Phạt!` : ''"
    :dismissible="false"
    :close="false"
  >
    <template #body>
      <div v-if="vote" class="space-y-4">
        <slot name="spotlight" />
        <!-- Đếm ngược 8s cục bộ: chỉ scaleX, không phụ thuộc đồng hồ máy khác -->
        <div>
          <div class="flex items-baseline justify-between">
            <span class="text-xs font-semibold text-zinc-400">Còn lại</span>
            <span
              class="text-3xl font-black tabular-nums"
              :class="remainingMs <= 3000 ? 'text-rose-400' : 'text-amber-300'"
            >
              {{ (remainingMs / 1000).toFixed(1) }}s
            </span>
          </div>
          <div class="mt-1.5 h-2 overflow-hidden rounded-full bg-white/10">
            <div
              class="h-full origin-left rounded-full bg-gradient-to-r from-amber-400 to-rose-500"
              :style="{ transform: `scaleX(${remainingMs / vote.durationMs})` }"
            />
          </div>
        </div>

        <div class="grid grid-cols-2 gap-2 text-center">
          <div class="rounded-2xl border border-emerald-400/30 bg-emerald-500/10 p-2.5">
            <p class="text-2xl font-black text-emerald-300">👍 {{ outcome.passCount }}</p>
            <p class="text-[11px] text-zinc-400">Đạt</p>
          </div>
          <div class="rounded-2xl border border-rose-400/30 bg-rose-500/10 p-2.5">
            <p class="text-2xl font-black text-rose-300">👎 {{ outcome.failCount }}</p>
            <p class="text-[11px] text-zinc-400">Phạt</p>
          </div>
        </div>

        <div v-if="failVoters.length > 0" class="rounded-2xl border border-rose-400/25 bg-black/30 p-2.5">
          <p class="mb-1.5 text-[11px] font-extrabold uppercase tracking-wider text-rose-300">Ai đã bấm Phạt</p>
          <div class="flex flex-wrap gap-1.5">
            <span
              v-for="p in failVoters"
              :key="p.id"
              class="inline-flex items-center gap-1 rounded-full bg-rose-500/20 px-2.5 py-1 text-xs font-bold text-rose-100"
            >
              {{ p.avatar }} {{ p.name }}
            </span>
          </div>
        </div>

        <p class="text-center text-xs text-zinc-400">
          {{ votedCount }}/{{ eligibleUids.length }} người đã chấm · {{ verdictText }}
        </p>

        <p v-if="!canVote" class="text-center text-sm font-bold text-zinc-200">
          {{ myUid === vote.targetPlayerId ? '🙈 Bạn đang bị chấm, hồi hộp chờ cả bàn nhé!' : 'Bạn đang xem kết quả.' }}
        </p>
      </div>
    </template>

    <template #footer>
      <div class="w-full space-y-2">
        <div v-if="canVote" class="flex gap-2.5">
          <button
            type="button"
            class="min-h-14 flex-1 rounded-2xl border text-base font-black transition active:translate-y-0.5 disabled:opacity-50"
            :class="myVote === 'pass' ? 'border-emerald-300 bg-emerald-500 text-zinc-950' : 'border-emerald-400/40 bg-emerald-500/10 text-emerald-200'"
            :disabled="busy"
            @click="emit('cast', 'pass')"
          >
            👍 Đạt
          </button>
          <button
            type="button"
            class="min-h-14 flex-1 rounded-2xl border text-base font-black transition active:translate-y-0.5 disabled:opacity-50"
            :class="myVote === 'fail' ? 'border-rose-300 bg-rose-500 text-white' : 'border-rose-400/40 bg-rose-500/10 text-rose-200'"
            :disabled="busy"
            @click="emit('cast', 'fail')"
          >
            👎 Phạt
          </button>
        </div>
        <button
          v-if="isHost"
          type="button"
          class="min-h-12 w-full rounded-xl bg-amber-500 text-sm font-extrabold text-zinc-950 transition active:translate-y-0.5 disabled:opacity-50"
          :disabled="busy"
          @click="vote && emit('settle', vote.voteId)"
        >
          ⚡ Chốt nhanh (Host)
        </button>
      </div>
    </template>
  </UModal>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { evaluateVoteOutcome } from '~/composables/useGameEngine'
import type { Player, VoteSession } from '~~/shared/types/game'

const props = defineProps<{
  vote: VoteSession | null
  playersMap: Record<string, Player>
  /** Active players other than the target (see eligibleVoterUids). */
  eligibleUids: readonly string[]
  myUid: string
  isHost: boolean
  busy: boolean
}>()

const emit = defineEmits<{
  cast: [choice: 'pass' | 'fail']
  settle: [voteId: string]
  /** Local 8s countdown for this voteId reached 0 on this device. */
  expired: [voteId: string]
}>()

const remainingMs = ref(0)
let timer: ReturnType<typeof setInterval> | null = null

const target = computed(() => (props.vote ? (props.playersMap[props.vote.targetPlayerId] ?? null) : null))
const counted = computed(() => {
  const votes = props.vote?.votes ?? {}
  return Object.fromEntries(Object.entries(votes).filter(([uid]) => props.eligibleUids.includes(uid)))
})
const outcome = computed(() => evaluateVoteOutcome(counted.value))
const votedCount = computed(() => Object.keys(counted.value).length)
const failVoters = computed(() =>
  outcome.value.failVoterUids.map((uid) => props.playersMap[uid]).filter((p): p is Player => Boolean(p)),
)
const canVote = computed(() => props.eligibleUids.includes(props.myUid))
const myVote = computed(() => props.vote?.votes[props.myUid])
const verdictText = computed(() => {
  if (votedCount.value === 0) return 'Chưa ai bấm, mặc định Đạt'
  return outcome.value.result === 'fail' ? 'Đang nghiêng về PHẠT' : 'Đang nghiêng về ĐẠT'
})

function stop() {
  if (timer !== null) clearInterval(timer)
  timer = null
}

// Each device starts its own countdown when it first receives a voteId, so clock skew between phones is irrelevant
watch(
  () => props.vote?.voteId,
  (voteId) => {
    stop()
    const vote = props.vote
    if (!voteId || !vote) return
    const deadline = performance.now() + vote.durationMs
    remainingMs.value = vote.durationMs
    timer = setInterval(() => {
      remainingMs.value = Math.max(0, deadline - performance.now())
      if (remainingMs.value === 0) {
        stop()
        emit('expired', voteId)
      }
    }, 100)
  },
  { immediate: true },
)

onBeforeUnmount(stop)
</script>
