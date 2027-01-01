<template>
  <div
    v-if="participant"
    class="z-20 flex flex-col items-end gap-1.5"
    @pointerdown.stop
    @touchstart.stop
  >
    <!-- Chế độ thu gọn 1 viên pill -->
    <button
      v-if="isCollapsed"
      type="button"
      class="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-cyan-400/50 bg-zinc-950/90 px-3 text-xs font-extrabold text-cyan-100 shadow-lg transition active:scale-95"
      @click="isCollapsed = false"
    >
      <span>📹 {{ participant.avatar }} {{ participant.name }}</span>
      <span class="text-[10px] text-cyan-300">Mở</span>
    </button>

    <!-- Khung Video Spotlight nổi gọn -->
    <div
      v-else
      class="relative overflow-hidden rounded-2xl shadow-[0_14px_36px_rgba(0,0,0,0.7)] transition-transform duration-200"
      :class="isExpanded ? 'w-44 aspect-[3/4]' : 'w-28 aspect-[3/4]'"
    >
      <VideoTile
        class="h-full w-full"
        :participant="participant"
        :mirror="participant.isLocal && facingMode === 'user'"
        :compact="!isExpanded"
        :badge="badgeText"
      />

      <!-- Nút phóng to / thu gọn nhanh trên góc trên phải -->
      <div class="absolute right-1 top-1 flex items-center gap-1">
        <button
          type="button"
          class="flex h-7 w-7 items-center justify-center rounded-lg bg-black/70 text-[11px] font-bold text-white hover:bg-black/90"
          :aria-label="isExpanded ? 'Thu nhỏ video' : 'Phóng to video'"
          @click.stop="isExpanded = !isExpanded"
        >
          {{ isExpanded ? '↙' : '↗' }}
        </button>
        <button
          type="button"
          class="flex h-7 w-7 items-center justify-center rounded-lg bg-black/70 text-[11px] font-bold text-zinc-300 hover:bg-black/90"
          aria-label="Ẩn khung video"
          @click.stop="isCollapsed = true"
        >
          ✕
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import VideoTile from '~/components/call/VideoTile.vue'
import type { CallParticipantView, FacingMode } from '~/utils/call/types'

const props = withDefaults(
  defineProps<{
    participant: CallParticipantView | null
    currentTurnUid?: string | null
    pinnedUid?: string | null
    facingMode?: FacingMode
  }>(),
  {
    currentTurnUid: null,
    pinnedUid: null,
    facingMode: 'user',
  },
)

const isCollapsed = ref(false)
const isExpanded = ref(false)

const badgeText = computed(() => {
  if (!props.participant) return ''
  if (props.pinnedUid === props.participant.uid) return '📌 Đã ghim'
  if (props.currentTurnUid === props.participant.uid) return '🎯 Tới lượt'
  return ''
})
</script>
