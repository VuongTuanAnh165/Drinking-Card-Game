<template>
  <div class="w-full">
    <!-- Hiệu ứng viền đỏ chớp nhịp tim 3 giây cuối (chỉ animate opacity) -->
    <div
      v-if="isRunning && remainingSeconds <= 3 && remainingSeconds > 0"
      class="pointer-events-none fixed inset-0 z-30 border-8 border-rose-500/80 animate-heartbeat"
    />

    <div
      class="flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 transition"
      :class="
        isExploded
          ? 'border-rose-500/70 bg-rose-500/20 animate-shake'
          : isRunning && remainingSeconds <= 3
            ? 'border-rose-500/60 bg-rose-500/15'
            : 'border-white/15 bg-zinc-900/85'
      "
    >
      <!-- Trạng thái chưa chạy -->
      <template v-if="!isRunning && !isExploded">
        <div class="flex items-center gap-2 text-xs font-semibold text-zinc-300">
          <span>{{ isBomb ? '💣 Bom hẹn giờ ẩn (15–30s)' : `⏱️ Đồng hồ ${targetSeconds} giây` }}</span>
        </div>

        <div class="flex flex-wrap items-center gap-1.5">
          <button
            v-if="canControl && (presetSeconds > 0 || isBomb)"
            type="button"
            class="min-h-12 rounded-xl bg-amber-500 px-3.5 text-xs font-extrabold text-zinc-950 transition active:translate-y-0.5 hover:bg-amber-400"
            @click="startTimer(isBomb ? hiddenBombDuration : targetSeconds)"
          >
            {{ isBomb ? '💣 Kích hoạt Bom!' : `⏱️ Bắt đầu (${targetSeconds}s)` }}
          </button>

          <template v-if="showHostForceButtons && canControl">
            <button
              v-for="sec in [5, 10, 15]"
              :key="sec"
              type="button"
              class="min-h-12 rounded-xl border border-white/15 bg-white/5 px-3 text-xs font-bold text-zinc-200 transition active:translate-y-0.5 hover:border-amber-400/50 hover:text-amber-200"
              @click="startTimer(sec)"
            >
              Ép {{ sec }}s
            </button>
          </template>
        </div>
      </template>

      <!-- Đang đếm ngược -->
      <template v-else-if="isRunning">
        <div class="flex items-center gap-3">
          <span
            class="text-2xl font-black tabular-nums"
            :class="
              remainingSeconds <= 3
                ? 'text-rose-400 animate-heartbeat'
                : 'text-amber-300'
            "
          >
            {{ isBomb ? '💣 ĐANG ĐẾM...' : `${remainingSeconds}s` }}
          </span>
          <span class="text-xs font-semibold text-zinc-300">
            {{ isBomb ? 'Trả lời nhanh & chuyền ngay!' : remainingSeconds <= 3 ? 'Sắp hết giờ!' : 'Cố lên!' }}
          </span>
        </div>

        <button
          v-if="canControl"
          type="button"
          class="min-h-12 rounded-xl border border-white/15 bg-white/10 px-3 text-xs font-bold text-white transition active:translate-y-0.5"
          @click="stopTimer(false)"
        >
          Dừng giờ
        </button>
      </template>

      <!-- Đã về 0 -->
      <template v-else>
        <div class="flex items-center gap-2 text-sm font-extrabold text-rose-300">
          <span>🚨 HẾT GIỜ! {{ isBomb ? 'BÙM! Bom nổ rồi!' : 'Chốt chịu phạt thôi!' }}</span>
        </div>
        <button
          v-if="canControl"
          type="button"
          class="min-h-12 rounded-xl border border-rose-400/40 bg-rose-500/20 px-3 text-xs font-bold text-rose-100 transition active:translate-y-0.5"
          @click="resetState"
        >
          Đặt lại
        </button>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import { useSoundAndHaptics } from '~/composables/useSoundAndHaptics'

const props = withDefaults(
  defineProps<{
    presetSeconds?: number
    isBomb?: boolean
    canControl?: boolean
    showHostForceButtons?: boolean
    externalTimer?: { id: string; seconds: number; startedByUid: string } | null
    cardKey?: string
  }>(),
  {
    presetSeconds: 0,
    isBomb: false,
    canControl: true,
    showHostForceButtons: true,
    externalTimer: null,
    cardKey: '',
  },
)

const emit = defineEmits<{
  started: [seconds: number]
  expired: []
  stopped: []
}>()

const { playSfx, unlockAudio } = useSoundAndHaptics()

const isRunning = ref(false)
const isExploded = ref(false)
const remainingSeconds = ref(0)
let intervalId: ReturnType<typeof setInterval> | null = null

const targetSeconds = computed(() => (props.presetSeconds > 0 ? props.presetSeconds : 10))
const hiddenBombDuration = computed(() => 15 + Math.floor(Math.random() * 14))

function clearTimerInterval() {
  if (intervalId !== null) {
    clearInterval(intervalId)
    intervalId = null
  }
}

function runCountdown(seconds: number) {
  clearTimerInterval()
  isExploded.value = false
  isRunning.value = true
  remainingSeconds.value = seconds

  playSfx('tick')
  intervalId = setInterval(() => {
    remainingSeconds.value -= 1

    if (remainingSeconds.value <= 0) {
      clearTimerInterval()
      isRunning.value = false
      isExploded.value = true
      remainingSeconds.value = 0
      playSfx('alarm-boom')
      emit('expired')
      return
    }

    if (remainingSeconds.value <= 3) {
      playSfx('heartbeat')
    } else if (props.isBomb || remainingSeconds.value <= 6) {
      playSfx('tick')
    }
  }, 1000)
}

async function startTimer(seconds: number) {
  await unlockAudio()
  runCountdown(seconds)
  emit('started', seconds)
}

function stopTimer(silent = false) {
  clearTimerInterval()
  isRunning.value = false
  if (!silent) emit('stopped')
}

function resetState() {
  clearTimerInterval()
  isRunning.value = false
  isExploded.value = false
  remainingSeconds.value = 0
}

watch(
  () => props.cardKey,
  () => {
    resetState()
  },
)

watch(
  () => props.externalTimer?.id,
  (newId) => {
    if (!newId || !props.externalTimer) {
      resetState()
      return
    }
    runCountdown(props.externalTimer.seconds)
  },
)

onUnmounted(() => {
  clearTimerInterval()
})
</script>
