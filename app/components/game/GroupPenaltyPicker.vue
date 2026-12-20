<template>
  <UModal
    :open="open"
    :title="title || (singleSelect ? '👉 Chọn người chịu phạt' : '🎉 Chốt kết quả cả bàn')"
    :description="
      description ||
        (singleSelect
          ? 'Chạm vào người vừa thua cuộc hoặc bị chỉ định.'
          : 'Chạm chọn những ai vừa thua kèo này để ghi nhận phạt (hoặc bỏ trống nếu cả bàn qua ải).')
    "
    :dismissible="false"
  >
    <template #body>
      <div class="grid grid-cols-2 gap-2.5">
        <button
          v-for="player in activePlayers"
          :key="player.id"
          type="button"
          class="flex min-h-14 items-center justify-between gap-2 rounded-2xl border p-3 text-left transition active:translate-y-0.5"
          :class="
            selectedSet.has(player.id)
              ? 'border-rose-400 bg-rose-500/20 text-white'
              : 'border-white/10 bg-zinc-900 text-zinc-200 hover:border-white/25'
          "
          @click="togglePlayer(player.id)"
        >
          <div class="flex min-w-0 items-center gap-2">
            <span class="text-2xl">{{ player.avatar }}</span>
            <span class="truncate text-sm font-bold">{{ player.name }}</span>
          </div>
          <span class="text-sm">
            {{ selectedSet.has(player.id) ? (player.isNonAlcohol ? '🥤' : '🍻') : '' }}
          </span>
        </button>
      </div>
    </template>

    <template #footer>
      <div class="flex w-full gap-2.5">
        <button
          v-if="!singleSelect"
          type="button"
          class="min-h-12 flex-1 rounded-xl border border-white/15 bg-white/5 px-3 text-xs font-bold text-zinc-200 transition active:translate-y-0.5"
          @click="emit('confirm', [])"
        >
          Không ai thua ✓
        </button>
        <button
          type="button"
          class="min-h-12 flex-1 rounded-xl bg-rose-500 px-4 text-sm font-extrabold text-white transition active:translate-y-0.5 disabled:opacity-40"
          :disabled="singleSelect && selectedUids.length === 0"
          @click="emit('confirm', selectedUids)"
        >
          {{
            selectedUids.length > 0
              ? `Chốt phạt (${selectedUids.length})`
              : 'Xác nhận'
          }}
        </button>
      </div>
    </template>
  </UModal>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { Player } from '~~/shared/types/game'

const props = withDefaults(
  defineProps<{
    open: boolean
    players: readonly Player[]
    singleSelect?: boolean
    preselectedUids?: readonly string[]
    title?: string
    description?: string
  }>(),
  {
    singleSelect: false,
    preselectedUids: () => [],
    title: '',
    description: '',
  },
)

const emit = defineEmits<{
  confirm: [loserUids: string[]]
}>()

const selectedUids = ref<string[]>([])

const activePlayers = computed(() => props.players.filter((p) => p.status === 'active'))
const selectedSet = computed(() => new Set(selectedUids.value))

watch(
  () => props.open,
  (isOpen) => {
    if (!isOpen) return
    const activeIds = new Set(activePlayers.value.map((p) => p.id))
    selectedUids.value = props.preselectedUids.filter((uid) => activeIds.has(uid))
  },
)

function togglePlayer(uid: string) {
  if (props.singleSelect) {
    selectedUids.value = [uid]
    return
  }
  if (selectedSet.value.has(uid)) {
    selectedUids.value = selectedUids.value.filter((id) => id !== uid)
  } else {
    selectedUids.value = [...selectedUids.value, uid]
  }
}
</script>
