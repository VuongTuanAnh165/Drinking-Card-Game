<template>
  <div class="space-y-2">
    <!-- Single authoritative audio sink for all remote callers so audio never doubles or cuts out when PiP collapses -->
    <div v-if="renderAudioSink" class="sr-only" aria-hidden="true">
      <audio
        v-for="p in remoteAudioParticipants"
        :key="`audio-${p.uid}`"
        :ref="(el) => bindAudioStream(el, p.audioStream)"
        autoplay
        playsinline
        :muted="muteRemoteAudio"
      />
    </div>

    <!-- Cảnh báo Zalo / Messenger WebView -->
    <div
      v-if="isInAppWarning"
      class="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-400/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-100"
    >
      <p class="min-w-0 flex-1">
        ⚠️ Trình duyệt trong Zalo/Messenger hay chặn Camera. Mở bằng Safari/Chrome để gọi mượt nhất!
      </p>
      <button
        type="button"
        class="min-h-10 shrink-0 rounded-xl bg-amber-400 px-3 text-xs font-extrabold text-zinc-950 transition active:translate-y-0.5"
        @click="copyCurrentUrl"
      >
        {{ copiedLink ? '✓ Đã copy' : '📋 Copy link' }}
      </button>
    </div>

    <!-- Thanh điều khiển chính -->
    <div class="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/15 bg-zinc-900/85 px-2.5 py-2">
      <!-- Chưa vào Call -->
      <template v-if="!isInCall">
        <div class="flex items-center gap-2 text-xs font-bold text-zinc-200">
          <span>📹</span>
          <span>Phòng Online có Camera & Mic</span>
        </div>
        <div class="flex items-center gap-1.5">
          <button
            type="button"
            class="min-h-12 rounded-xl border border-white/15 bg-white/5 px-3 text-xs font-bold text-zinc-200 transition active:translate-y-0.5 disabled:opacity-50"
            :disabled="isBusy"
            @click="emit('joinWatcher')"
          >
            👀 Chỉ xem
          </button>
          <button
            type="button"
            class="min-h-12 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 px-3.5 text-xs font-black text-zinc-950 transition active:translate-y-0.5 disabled:opacity-50"
            :disabled="isBusy"
            @click="emit('join')"
          >
            {{ connectionState === 'connecting' ? 'Đang nối...' : '📹 Vào Call' }}
          </button>
        </div>
      </template>

      <!-- Đang ở trong Call -->
      <template v-else>
        <div class="flex items-center gap-1.5">
          <button
            v-if="!isWatcher"
            type="button"
            class="min-h-12 min-w-12 rounded-xl border px-3 text-xs font-extrabold transition active:translate-y-0.5 disabled:opacity-50"
            :class="
              micEnabled
                ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-100'
                : 'border-rose-400/50 bg-rose-500/20 text-rose-100'
            "
            :disabled="isBusy"
            :aria-label="micEnabled ? 'Tắt Mic' : 'Bật Mic'"
            @click="emit('toggleMic')"
          >
            {{ micEnabled ? '🎙️' : '🔇' }}
          </button>

          <button
            v-if="!isWatcher"
            type="button"
            class="min-h-12 min-w-12 rounded-xl border px-3 text-xs font-extrabold transition active:translate-y-0.5 disabled:opacity-50"
            :class="
              camEnabled
                ? 'border-cyan-400/50 bg-cyan-500/15 text-cyan-100'
                : 'border-white/15 bg-white/5 text-zinc-300'
            "
            :disabled="isBusy"
            :aria-label="camEnabled ? 'Tắt Camera' : 'Bật Camera'"
            @click="emit('toggleCam')"
          >
            {{ camEnabled ? '📷' : '🚫' }}
          </button>

          <button
            v-if="!isWatcher && camEnabled"
            type="button"
            class="min-h-12 min-w-12 rounded-xl border border-white/15 bg-white/5 px-2.5 text-xs font-bold text-zinc-200 transition active:translate-y-0.5 disabled:opacity-50"
            :disabled="isBusy"
            aria-label="Đổi camera trước sau"
            @click="emit('switchCamera')"
          >
            🔄
          </button>

          <span
            class="rounded-full border px-2 py-1 text-[10px] font-extrabold uppercase tracking-wider"
            :class="
              provider === 'p2p'
                ? 'border-amber-400/40 bg-amber-500/15 text-amber-200'
                : 'border-cyan-400/40 bg-cyan-500/15 text-cyan-200'
            "
          >
            {{ isWatcher ? '👀 Xem' : provider === 'p2p' ? 'P2P 0đ' : 'HD SFU' }}
          </span>
        </div>

        <div class="flex items-center gap-1.5">
          <button
            type="button"
            class="min-h-12 rounded-xl border border-white/15 bg-white/10 px-3 text-xs font-extrabold text-white transition active:translate-y-0.5"
            @click="emit('openGallery')"
          >
            👥 {{ participants.length }}/{{ maxPeers }}
          </button>

          <button
            type="button"
            class="min-h-12 rounded-xl border border-rose-500/50 bg-rose-600/80 px-3 text-xs font-extrabold text-white transition active:translate-y-0.5 disabled:opacity-50"
            :disabled="isBusy"
            aria-label="Rời cuộc gọi"
            @click="emit('leave')"
          >
            📞
          </button>
        </div>
      </template>
    </div>

    <!-- Thông báo fallback / lỗi mềm -->
    <p
      v-if="fallbackNotice"
      class="rounded-xl border border-amber-400/30 bg-amber-500/10 px-3 py-1.5 text-[11px] font-semibold text-amber-200"
    >
      {{ fallbackNotice }}
    </p>
    <p
      v-if="error"
      role="status"
      class="rounded-xl border border-rose-400/35 bg-rose-500/10 px-3 py-1.5 text-[11px] font-semibold text-rose-200"
    >
      {{ error }}
    </p>
  </div>
</template>

<script setup lang="ts">
import { type ComponentPublicInstance, computed, ref } from 'vue'
import type { CallConnectionState, CallProvider } from '~~/shared/types/call'
import type { CallParticipantView } from '~/utils/call/types'

const props = withDefaults(
  defineProps<{
    connectionState: CallConnectionState
    provider: CallProvider | null
    maxPeers: number
    participants: readonly CallParticipantView[]
    micEnabled: boolean
    camEnabled: boolean
    isWatcher: boolean
    isBusy: boolean
    isInAppWarning: boolean
    error: string | null
    fallbackNotice: string | null
    muteRemoteAudio?: boolean
    renderAudioSink?: boolean
  }>(),
  {
    muteRemoteAudio: false,
    renderAudioSink: true,
  },
)

const emit = defineEmits<{
  join: []
  joinWatcher: []
  leave: []
  toggleMic: []
  toggleCam: []
  switchCamera: []
  openGallery: []
}>()

const isInCall = computed(
  () => props.connectionState !== 'idle' && props.connectionState !== 'error',
)

const remoteAudioParticipants = computed(() =>
  props.participants.filter((p) => !p.isLocal && Boolean(p.audioStream)),
)

const copiedLink = ref(false)

function bindAudioStream(el: Element | ComponentPublicInstance | null, stream: MediaStream | null) {
  if (!(el instanceof HTMLAudioElement)) return
  if (el.srcObject !== stream) {
    el.srcObject = stream
  }
  if (stream && !props.muteRemoteAudio) {
    el.play().catch(() => undefined)
  }
}

async function copyCurrentUrl() {
  if (typeof window === 'undefined') return
  try {
    await navigator.clipboard.writeText(window.location.href)
    copiedLink.value = true
    setTimeout(() => {
      copiedLink.value = false
    }, 2200)
  } catch {
    copiedLink.value = false
  }
}
</script>
