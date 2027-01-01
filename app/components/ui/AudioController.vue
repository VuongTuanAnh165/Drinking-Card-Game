<template>
  <div class="relative inline-flex items-center">
    <button
      type="button"
      class="inline-flex min-h-12 items-center gap-2 rounded-2xl border border-white/15 bg-zinc-900/80 px-3.5 text-sm font-semibold text-zinc-100 transition active:translate-y-0.5 hover:border-white/30"
      :aria-label="'Cài đặt âm thanh và rung'"
      @click="isOpen = !isOpen"
    >
      <span class="text-base">{{ statusIcon }}</span>
      <span class="hidden sm:inline">{{ statusLabel }}</span>
    </button>

    <div
      v-if="isOpen"
      class="fixed inset-0 z-40"
      @click="isOpen = false"
    />

    <div
      v-if="isOpen"
      class="absolute right-0 top-14 z-50 w-[min(19rem,calc(100vw-2rem))] rounded-2xl border border-white/15 bg-zinc-950/95 p-4 shadow-2xl"
    >
      <div class="mb-3 flex items-center justify-between">
        <span class="text-xs font-bold uppercase tracking-wider text-zinc-400">
          Âm thanh & Rung
        </span>
        <button
          type="button"
          class="rounded-lg px-2 py-1 text-xs font-semibold text-zinc-400 hover:bg-white/10 hover:text-white"
          @click="isOpen = false"
        >
          Đóng
        </button>
      </div>

      <div
        v-if="smartAudioMutedByScreen"
        class="mb-3 rounded-xl border border-amber-500/35 bg-amber-500/10 p-2.5 text-xs text-amber-200"
      >
        <p class="font-semibold">
          📺 TV Screen đang phát âm thanh
        </p>
        <p class="mt-0.5 text-amber-200/80">
          Điện thoại tự chuyển sang Chỉ Rung để chống vọng âm.
        </p>
        <button
          type="button"
          class="mt-2 min-h-9 w-full rounded-lg border border-amber-400/40 bg-amber-500/20 px-2.5 text-xs font-bold text-amber-100 transition active:translate-y-0.5"
          @click="toggleScreenOverride"
        >
          {{ screenAudioOverride ? 'Quay lại Chỉ Rung' : 'Bật lại tiếng trên máy này' }}
        </button>
      </div>

      <div class="space-y-2.5">
        <button
          type="button"
          class="flex min-h-12 w-full items-center justify-between rounded-xl border px-3 py-2 text-left transition active:translate-y-0.5"
          :class="
            userStore.audioPrefs.sfxEnabled
              ? 'border-cyan-500/40 bg-cyan-500/10 text-white'
              : 'border-white/10 bg-white/5 text-zinc-400'
          "
          @click="toggleSfx"
        >
          <div>
            <p class="text-sm font-bold">
              🔊 Hiệu ứng (SFX)
            </p>
            <p class="text-[11px] text-zinc-400">
              Không cắt nhạc Spotify của bàn
            </p>
          </div>
          <span class="text-xs font-extrabold uppercase">
            {{ userStore.audioPrefs.sfxEnabled ? 'BẬT' : 'TẮT' }}
          </span>
        </button>

        <button
          type="button"
          class="flex min-h-12 w-full items-center justify-between rounded-xl border px-3 py-2 text-left transition active:translate-y-0.5"
          :class="
            userStore.audioPrefs.bgmEnabled
              ? 'border-pink-500/40 bg-pink-500/10 text-white'
              : 'border-white/10 bg-white/5 text-zinc-400'
          "
          @click="toggleBgm"
        >
          <div>
            <p class="text-sm font-bold">
              🎵 Nhạc nền (BGM)
            </p>
            <p class="text-[11px] text-zinc-400">
              0KB · Không bản quyền Livestream
            </p>
          </div>
          <span class="text-xs font-extrabold uppercase">
            {{ userStore.audioPrefs.bgmEnabled ? 'BẬT' : 'TẮT' }}
          </span>
        </button>

        <button
          type="button"
          class="flex min-h-12 w-full items-center justify-between rounded-xl border px-3 py-2 text-left transition active:translate-y-0.5"
          :class="
            userStore.audioPrefs.hapticsEnabled
              ? 'border-emerald-500/40 bg-emerald-500/10 text-white'
              : 'border-white/10 bg-white/5 text-zinc-400'
          "
          @click="toggleHaptics"
        >
          <div>
            <p class="text-sm font-bold">
              📳 Rung phản hồi
            </p>
            <p class="text-[11px] text-zinc-400">
              Báo lượt & nhịp tim 3s cuối
            </p>
          </div>
          <span class="text-xs font-extrabold uppercase">
            {{ userStore.audioPrefs.hapticsEnabled ? 'BẬT' : 'TẮT' }}
          </span>
        </button>

        <div class="rounded-xl border border-white/10 bg-white/[0.03] p-2 space-y-2">
          <button
            type="button"
            class="flex min-h-12 w-full items-center justify-between rounded-xl border px-3 py-2 text-left transition active:translate-y-0.5"
            :class="
              userStore.audioPrefs.ttsAutoRead
                ? 'border-violet-400/50 bg-violet-500/15 text-white'
                : 'border-white/10 bg-white/5 text-zinc-400'
            "
            @click="toggleTtsAutoRead"
          >
            <div>
              <p class="text-sm font-bold">
                🗣️ MC tự đọc bài
              </p>
              <p class="text-[11px] text-zinc-400">
                Tự đọc to khi lật thẻ · 0đ
              </p>
            </div>
            <span class="text-xs font-extrabold uppercase">
              {{ userStore.audioPrefs.ttsAutoRead ? 'BẬT' : 'TẮT' }}
            </span>
          </button>

          <div class="flex items-center justify-between gap-2 px-1">
            <span class="text-[11px] font-semibold text-zinc-400">Nguồn giọng đọc:</span>
            <button
              type="button"
              class="min-h-9 rounded-lg border px-2.5 text-[11px] font-extrabold transition"
              :class="
                userStore.audioPrefs.ttsPreferCloud
                  ? 'border-fuchsia-400/50 bg-fuchsia-500/15 text-fuchsia-100'
                  : 'border-cyan-400/40 bg-cyan-500/10 text-cyan-100'
              "
              @click="toggleTtsVoiceMode"
            >
              {{ userStore.audioPrefs.ttsPreferCloud ? '✨ MC AI (Cloud)' : '⚡ Giọng máy (0ms)' }}
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useSoundAndHaptics } from '~/composables/useSoundAndHaptics'
import { useUserLocalStore } from '~/stores/userLocalStore'

const userStore = useUserLocalStore()
const {
  smartAudioMutedByScreen,
  screenAudioOverride,
  isEffectiveAudioMuted,
  unlockAudio,
  playSfx,
  syncBgmPlayback,
  setScreenAudioOverride,
  vibrate,
} = useSoundAndHaptics()

const isOpen = ref(false)

const statusIcon = computed(() => {
  if (isEffectiveAudioMuted.value) return '📳'
  if (userStore.audioPrefs.sfxEnabled || userStore.audioPrefs.bgmEnabled) return '🔊'
  return '🔇'
})

const statusLabel = computed(() => {
  if (isEffectiveAudioMuted.value) return 'Chỉ rung (TV)'
  if (userStore.audioPrefs.bgmEnabled) return 'SFX + BGM'
  if (userStore.audioPrefs.sfxEnabled) return 'SFX'
  return 'Tắt tiếng'
})

async function toggleSfx() {
  await unlockAudio()
  const next = !userStore.audioPrefs.sfxEnabled
  userStore.setAudioPrefs({ sfxEnabled: next })
  if (next) playSfx('clink')
}

async function toggleBgm() {
  await unlockAudio()
  const next = !userStore.audioPrefs.bgmEnabled
  userStore.setAudioPrefs({ bgmEnabled: next })
  syncBgmPlayback()
}

function toggleHaptics() {
  const next = !userStore.audioPrefs.hapticsEnabled
  userStore.setAudioPrefs({ hapticsEnabled: next })
  if (next) vibrate(25)
}

function toggleTtsAutoRead() {
  const next = !userStore.audioPrefs.ttsAutoRead
  userStore.setAudioPrefs({ ttsAutoRead: next })
  if (next) playSfx('clink')
}

function toggleTtsVoiceMode() {
  userStore.setAudioPrefs({ ttsPreferCloud: !userStore.audioPrefs.ttsPreferCloud })
}

async function toggleScreenOverride() {
  await unlockAudio()
  setScreenAudioOverride(!screenAudioOverride.value)
}
</script>
