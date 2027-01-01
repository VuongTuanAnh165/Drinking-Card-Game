<template>
  <UDrawer
    :open="open"
    title="📹 Lưới Camera Cả Bàn"
    :description="drawerDescription"
    @update:open="(val: boolean) => emit('update:open', val)"
  >
    <template #body>
      <div class="space-y-3 pb-4">
        <div
          v-if="participants.length === 0"
          class="rounded-2xl border border-dashed border-white/15 py-10 text-center text-sm text-zinc-400"
        >
          Chưa có ai bật Camera/Mic trong phòng gọi.
        </div>

        <div v-else class="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          <button
            v-for="p in participants"
            :key="p.uid"
            type="button"
            class="group relative aspect-[3/4] w-full overflow-hidden rounded-2xl text-left transition active:scale-[0.98]"
            @click="emit('togglePin', p.uid)"
          >
            <VideoTile
              class="h-full w-full"
              :participant="p"
              :mirror="p.isLocal && facingMode === 'user'"
              :badge="pinnedUid === p.uid ? '📌 Ghim' : currentTurnUid === p.uid ? '🎯 Tới lượt' : ''"
            />
          </button>
        </div>

        <p class="text-center text-[11px] text-zinc-400">
          Chạm vào ô bất kỳ để ghim lên khung Spotlight (chạm lại để tự theo lượt chơi).
        </p>
      </div>
    </template>
  </UDrawer>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import VideoTile from '~/components/call/VideoTile.vue'
import type { CallProvider } from '~~/shared/types/call'
import type { CallParticipantView, FacingMode } from '~/utils/call/types'

const props = defineProps<{
  open: boolean
  participants: readonly CallParticipantView[]
  provider: CallProvider | null
  maxPeers: number
  currentTurnUid?: string | null
  pinnedUid?: string | null
  facingMode: FacingMode
}>()

const emit = defineEmits<{
  'update:open': [value: boolean]
  togglePin: [uid: string]
}>()

const drawerDescription = computed(() => {
  const tierLabel = props.provider === 'p2p' ? 'Kênh dự phòng P2P (0đ)' : 'LiveKit HD SFU (0đ)'
  return `${props.participants.length}/${props.maxPeers} người đang trong call · ${tierLabel}`
})
</script>
