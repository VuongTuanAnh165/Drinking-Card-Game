<template>
  <div
    class="relative overflow-hidden rounded-2xl border bg-zinc-950 transition-transform"
    :class="[
      participant.isSpeaking
        ? 'border-cyan-300 ring-2 ring-cyan-400/70'
        : 'border-white/15',
    ]"
  >
    <!-- Video element (always muted here; remote voice plays from VideoCallBar's single audio sink so voices never duplicate) -->
    <video
      v-if="hasLiveVideo"
      ref="videoEl"
      autoplay
      playsinline
      muted
      class="h-full w-full object-cover"
      :class="{ '-scale-x-100': mirror }"
    />

    <!-- Fallback avatar when camera is off -->
    <div
      v-else
      class="flex h-full w-full flex-col items-center justify-center gap-1 bg-gradient-to-br from-zinc-900 via-zinc-950 to-zinc-900 p-2 text-center"
    >
      <span :class="compact ? 'text-3xl' : 'text-5xl'">{{ participant.avatar }}</span>
      <span v-if="!compact" class="text-[11px] font-semibold text-zinc-400">Camera đang tắt</span>
    </div>

    <!-- Top badge (optional spotlight/pin indicator) -->
    <div v-if="badge" class="pointer-events-none absolute left-1.5 top-1.5">
      <span class="rounded-full bg-black/70 px-2 py-0.5 text-[10px] font-extrabold text-cyan-200">
        {{ badge }}
      </span>
    </div>

    <!-- Bottom overlay: Name & Mic state -->
    <div
      class="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between gap-1 bg-gradient-to-t from-black/85 via-black/45 to-transparent px-2 py-1.5"
    >
      <span class="truncate text-[11px] font-extrabold text-white">
        {{ participant.avatar }} {{ participant.name }}<template v-if="participant.isLocal"> (Bạn)</template>
      </span>
      <span
        class="shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-bold"
        :class="participant.micEnabled ? 'bg-emerald-500/25 text-emerald-200' : 'bg-rose-500/30 text-rose-200'"
      >
        {{ participant.micEnabled ? (participant.isSpeaking ? '🎙️' : '🎤') : '🔇' }}
      </span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watchEffect } from 'vue'
import type { CallParticipantView } from '~/utils/call/types'

const props = withDefaults(
  defineProps<{
    participant: CallParticipantView
    mirror?: boolean
    compact?: boolean
    badge?: string
  }>(),
  {
    mirror: false,
    compact: false,
    badge: '',
  },
)

const videoEl = ref<HTMLVideoElement | null>(null)
const hasLiveVideo = computed(
  () => props.participant.camEnabled && Boolean(props.participant.videoStream),
)

watchEffect(() => {
  const el = videoEl.value
  const stream = hasLiveVideo.value ? props.participant.videoStream : null
  if (!el) return
  if (el.srcObject !== stream) {
    el.srcObject = stream
  }
  if (stream) {
    el.play().catch(() => undefined)
  }
})

onBeforeUnmount(() => {
  if (videoEl.value) {
    videoEl.value.srcObject = null
  }
})
</script>
