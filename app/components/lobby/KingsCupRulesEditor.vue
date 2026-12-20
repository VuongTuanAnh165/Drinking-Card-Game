<template>
  <UModal
    :open="open"
    title="Luật 13 Lá King's Cup (A → K)"
    description="Mặc định dùng bộ luật chuẩn bàn tiệc Việt Nam. Chạm vào từng lá nếu muốn chỉnh theo luật làng của nhóm."
    @update:open="(val: boolean) => emit('update:open', val)"
  >
    <template #body>
      <div class="max-h-[60dvh] space-y-2.5 overflow-y-auto pr-1">
        <div
          v-for="rule in DEFAULT_KINGS_CUP_RULES"
          :key="rule.rank"
          class="rounded-2xl border border-white/10 bg-zinc-900/90 p-3"
        >
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-2.5">
              <span
                class="flex h-8 w-8 items-center justify-center rounded-lg border border-amber-400/40 bg-amber-500/15 text-sm font-black text-amber-300"
              >
                {{ rule.rank }}
              </span>
              <span class="text-sm font-bold text-white">
                {{ getRuleTitle(rule.rank, rule.title) }}
              </span>
              <span
                v-if="userStore.kingsCupCustomRules[rule.rank]"
                class="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300"
              >
                Đã tùy chỉnh
              </span>
            </div>

            <button
              type="button"
              class="min-h-12 rounded-lg border border-white/15 bg-white/5 px-2.5 text-xs font-semibold text-zinc-200 hover:bg-white/10"
              @click="toggleEdit(rule.rank, getRuleTitle(rule.rank, rule.title), getRuleContent(rule.rank, rule.content))"
            >
              {{ editingRank === rule.rank ? 'Đóng' : 'Sửa' }}
            </button>
          </div>

          <p v-if="editingRank !== rule.rank" class="mt-2 text-xs leading-relaxed text-zinc-300">
            {{ getRuleContent(rule.rank, rule.content) }}
          </p>

          <div v-else class="mt-2.5 space-y-2">
            <input
              v-model="draftTitle"
              type="text"
              maxlength="50"
              placeholder="Tên luật..."
              class="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-xs text-white outline-none focus:border-amber-400"
            />
            <textarea
              v-model="draftContent"
              rows="2"
              maxlength="240"
              placeholder="Nội dung luật..."
              class="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-xs text-white outline-none focus:border-amber-400"
            />
            <div class="flex justify-end gap-2">
              <button
                type="button"
                class="min-h-12 rounded-lg bg-amber-500 px-3 text-xs font-extrabold text-zinc-950"
                @click="saveRule(rule.rank)"
              >
                Lưu lá {{ rule.rank }}
              </button>
            </div>
          </div>
        </div>
      </div>
    </template>

    <template #footer>
      <div class="flex w-full items-center justify-between gap-2">
        <button
          type="button"
          class="min-h-12 rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 text-xs font-bold text-rose-200 transition active:translate-y-0.5"
          @click="resetAll"
        >
          Khôi phục mặc định
        </button>
        <button
          type="button"
          class="min-h-12 rounded-xl bg-emerald-500 px-5 text-sm font-extrabold text-zinc-950 transition active:translate-y-0.5"
          @click="emit('update:open', false)"
        >
          Xong
        </button>
      </div>
    </template>
  </UModal>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { DEFAULT_KINGS_CUP_RULES } from '~/data/decks/kings-cup'
import { useUserLocalStore } from '~/stores/userLocalStore'
import type { CardRank } from '~~/shared/types/game'

defineProps<{
  open: boolean
}>()

const emit = defineEmits<{
  'update:open': [value: boolean]
}>()

const userStore = useUserLocalStore()
const editingRank = ref<CardRank | null>(null)
const draftTitle = ref('')
const draftContent = ref('')

function getRuleTitle(rank: CardRank, fallback: string) {
  return userStore.kingsCupCustomRules[rank]?.title || fallback
}

function getRuleContent(rank: CardRank, fallback: string) {
  return userStore.kingsCupCustomRules[rank]?.content || fallback
}

function toggleEdit(rank: CardRank, currentTitle: string, currentContent: string) {
  if (editingRank.value === rank) {
    editingRank.value = null
    return
  }
  editingRank.value = rank
  draftTitle.value = currentTitle
  draftContent.value = currentContent
}

function saveRule(rank: CardRank) {
  if (!draftTitle.value.trim() || !draftContent.value.trim()) return
  userStore.updateKingsCupRule(rank, draftTitle.value, draftContent.value)
  editingRank.value = null
}

function resetAll() {
  userStore.resetKingsCupRules()
  editingRank.value = null
}
</script>
