<template>
  <div class="space-y-4">
    <!-- Hội nhóm quen (1 chạm nạp lại) -->
    <div
      v-if="userStore.savedGroups.length > 0"
      class="rounded-2xl border border-cyan-500/25 bg-cyan-500/5 p-3"
    >
      <p class="mb-2 text-[11px] font-extrabold uppercase tracking-wider text-cyan-300">
        ⚡ Hội nhóm quen (Chạm để nạp nhanh)
      </p>
      <div class="flex flex-wrap gap-2">
        <div
          v-for="group in userStore.savedGroups"
          :key="group.id"
          class="inline-flex items-center overflow-hidden rounded-xl border border-white/15 bg-zinc-900"
        >
          <button
            type="button"
            class="min-h-12 px-3 text-xs font-bold text-white hover:bg-white/10"
            @click="loadGroup(group.id)"
          >
            {{ group.name }} ({{ group.players.length }})
          </button>
          <button
            type="button"
            class="min-h-12 border-l border-white/10 px-2 text-xs text-zinc-400 hover:bg-rose-500/20 hover:text-rose-300"
            aria-label="Xóa nhóm"
            @click="userStore.deleteFriendGroup(group.id)"
          >
            ×
          </button>
        </div>
      </div>
    </div>

    <!-- Form thêm người chơi nhanh -->
    <div class="rounded-2xl border border-white/15 bg-zinc-900/80 p-3.5 space-y-3">
      <div class="flex items-center gap-2">
        <button
          type="button"
          class="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-black/40 text-2xl transition active:scale-95"
          title="Đổi Avatar"
          @click="cycleAvatar"
        >
          {{ draftAvatar }}
        </button>

        <input
          v-model="draftName"
          type="text"
          maxlength="24"
          placeholder="Nhập tên người chơi..."
          class="min-h-12 min-w-0 flex-1 rounded-xl border border-white/15 bg-black/40 px-3.5 text-sm font-semibold text-white outline-none focus:border-cyan-400"
          @keydown.enter.prevent="addDraftPlayer"
        />

        <button
          type="button"
          class="min-h-12 shrink-0 rounded-xl bg-cyan-500 px-4 text-sm font-extrabold text-zinc-950 transition active:translate-y-0.5 disabled:opacity-40"
          :disabled="!draftName.trim() || players.length >= 16"
          @click="addDraftPlayer"
        >
          + Thêm
        </button>
      </div>

      <!-- Chọn nhanh Avatar, Giới tính & Tầng 2 Không uống cồn -->
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex flex-wrap items-center gap-1.5">
          <span class="text-[11px] font-semibold text-zinc-400">Giới tính:</span>
          <button
            v-for="g in GENDER_OPTIONS"
            :key="g.label"
            type="button"
            class="min-h-12 rounded-lg border px-2.5 text-xs font-bold transition"
            :class="
              draftGender === g.value
                ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                : 'border-white/10 bg-black/30 text-zinc-400'
            "
            @click="draftGender = g.value"
          >
            {{ g.label }}
          </button>
        </div>

        <label class="flex min-h-12 cursor-pointer items-center gap-2 rounded-lg border border-emerald-400/30 bg-emerald-500/10 px-2.5 text-xs font-bold text-emerald-200">
          <input
            v-model="draftNonAlcohol"
            type="checkbox"
            class="h-4 w-4 accent-emerald-400"
          />
          🥤 Tôi không uống cồn
        </label>
      </div>

      <div v-if="draftNonAlcohol" class="space-y-2 rounded-xl border border-emerald-500/25 bg-black/30 p-2.5">
        <input
          v-model="draftCustomPenalty"
          type="text"
          maxlength="80"
          placeholder="Hình phạt thay thế (VD: Uống 1 ngụm trà đá / Squat 5 cái)..."
          class="min-h-12 w-full rounded-lg border border-white/15 bg-black/40 px-3 text-xs text-white outline-none focus:border-emerald-400"
        />
        <div class="flex flex-wrap gap-1.5">
          <button
            v-for="preset in QUICK_NON_ALCOHOL_OPTIONS.slice(0, 5)"
            :key="preset"
            type="button"
            class="min-h-12 rounded-lg border border-white/10 bg-white/5 px-2.5 text-[11px] text-zinc-300 hover:border-emerald-400/40"
            @click="draftCustomPenalty = preset"
          >
            {{ preset }}
          </button>
        </div>
      </div>
    </div>

    <!-- Danh sách người chơi đã thêm -->
    <div v-if="players.length === 0" class="rounded-2xl border border-dashed border-white/15 py-6 text-center text-xs text-zinc-400">
      Chưa có người chơi nào. Thêm ít nhất <strong>2 người</strong> để bắt đầu lật kèo!
    </div>

    <div v-else class="space-y-2">
      <div class="flex items-center justify-between">
        <p class="text-xs font-bold text-zinc-400">
          Danh sách bàn tiệc ({{ players.length }}/16)
        </p>
        <div class="flex items-center gap-2">
          <button
            type="button"
            class="min-h-12 px-2 text-xs font-bold text-cyan-300 hover:underline"
            @click="showSaveGroupInput = !showSaveGroupInput"
          >
            💾 Lưu hội nhóm này
          </button>
        </div>
      </div>

      <div v-if="showSaveGroupInput" class="flex gap-2 rounded-xl border border-cyan-500/30 bg-cyan-500/10 p-2">
        <input
          v-model="groupNameInput"
          type="text"
          maxlength="30"
          placeholder="Đặt tên hội (VD: Team Marketing)..."
          class="min-h-12 flex-1 rounded-lg border border-white/15 bg-black/50 px-3 text-xs text-white outline-none"
        />
        <button
          type="button"
          class="min-h-12 rounded-lg bg-cyan-500 px-3 text-xs font-extrabold text-zinc-950"
          @click="saveCurrentGroup"
        >
          Lưu
        </button>
      </div>

      <div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <div
          v-for="(player, idx) in players"
          :key="player.id"
          class="rounded-2xl border border-white/10 bg-zinc-900/75 px-3 py-2"
          :class="{ 'sm:col-span-2': editingId === player.id }"
        >
          <div class="flex items-center justify-between gap-2">
            <div class="flex min-w-0 items-center gap-2.5">
              <span class="text-xl">{{ player.avatar }}</span>
              <div class="min-w-0">
                <p class="truncate text-sm font-bold text-white">
                  {{ idx + 1 }}. {{ player.name }}
                </p>
                <p class="truncate text-[11px] text-zinc-400">
                  <span v-if="player.isNonAlcohol" class="font-semibold text-emerald-300">
                    🥤 {{ player.customPenaltyText || 'Không uống cồn' }}
                  </span>
                  <span v-else>🍻 Chơi theo luật bàn</span>
                </p>
              </div>
            </div>

            <div class="flex items-center gap-1">
              <button
                type="button"
                class="min-h-12 min-w-12 rounded-xl border text-base transition"
                :class="player.personaTags?.length || player.secretNote ? 'border-violet-400/60 bg-violet-500/20' : 'border-white/10 bg-white/5'"
                :aria-label="`Tâm trạng và drama của ${player.name}`"
                :aria-expanded="editingId === player.id"
                @click="editingId = editingId === player.id ? '' : player.id"
              >
                🎭
              </button>
              <button
                type="button"
                class="min-h-12 min-w-12 rounded-xl border border-white/10 bg-white/5 text-xs font-bold transition"
                :class="player.isNonAlcohol ? 'border-emerald-400/50 text-emerald-300' : 'text-zinc-300'"
                :title="'Bật/Tắt chế độ không uống cồn'"
                @click="patchPlayer(idx, { isNonAlcohol: !player.isNonAlcohol })"
              >
                {{ player.isNonAlcohol ? '🥤' : '🍻' }}
              </button>
              <button
                type="button"
                class="min-h-12 min-w-12 rounded-xl border border-white/10 bg-white/5 text-xs font-bold text-rose-300 hover:bg-rose-500/20"
                aria-label="Xóa người chơi"
                @click="removePlayer(idx)"
              >
                ✕
              </button>
            </div>
          </div>
          <PersonaFields
            v-if="editingId === player.id"
            class="mt-2 border-t border-white/10 pt-3 pb-1"
            :tags="player.personaTags ?? []"
            :note="player.secretNote ?? ''"
            :note-label="`🤫 Drama về ${player.name} cho AI Đạo Diễn (tùy chọn)`"
            note-placeholder="VD: Mới chia tay 3 ngày mà cứ giả vờ ổn..."
            note-hint="Chỉ dùng khi bấm AI Đạo Diễn. Đừng ghi chuyện thật sự riêng tư."
            @update:tags="(personaTags) => patchPlayer(idx, { personaTags })"
            @update:note="(secretNote) => patchPlayer(idx, { secretNote })"
          />
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import PersonaFields from '~/components/lobby/PersonaFields.vue'
import { createPlayerEntity } from '~/composables/useGameEngine'
import { QUICK_NON_ALCOHOL_OPTIONS } from '~/data/penalties'
import { useUserLocalStore } from '~/stores/userLocalStore'
import type { Player } from '~~/shared/types/game'

const props = defineProps<{
  modelValue: Player[]
}>()

const emit = defineEmits<{
  'update:modelValue': [players: Player[]]
}>()

const userStore = useUserLocalStore()

const AVATAR_POOL = ['🍻', '🦊', '🐯', '🐸', '🐼', '🦄', '🐙', '🔥', '⚡', '👑', '😎', '🥳']
const GENDER_OPTIONS: Array<{ label: string; value: Player['gender'] }> = [
  { label: 'Bí mật', value: undefined },
  { label: 'Nam', value: 'male' },
  { label: 'Nữ', value: 'female' },
]

const players = ref<Player[]>(props.modelValue)
const avatarIndex = ref(0)
const draftAvatar = ref(AVATAR_POOL[0]!)
const draftName = ref('')
const draftGender = ref<Player['gender']>(undefined)
const draftNonAlcohol = ref(false)
const draftCustomPenalty = ref('')
const showSaveGroupInput = ref(false)
const groupNameInput = ref('')
/** Player whose mood/drama editor is open. */
const editingId = ref('')

function syncEmit(next: Player[]) {
  players.value = next
  emit('update:modelValue', next)
}

function cycleAvatar() {
  avatarIndex.value = (avatarIndex.value + 1) % AVATAR_POOL.length
  draftAvatar.value = AVATAR_POOL[avatarIndex.value]!
}

function addDraftPlayer() {
  const clean = draftName.value.trim()
  if (!clean || players.value.length >= 16) return

  const newPlayer = createPlayerEntity({
    name: clean,
    avatar: draftAvatar.value,
    gender: draftGender.value,
    isNonAlcohol: draftNonAlcohol.value,
    customPenaltyText: draftNonAlcohol.value ? draftCustomPenalty.value : undefined,
  })

  syncEmit([...players.value, newPlayer])

  draftName.value = ''
  draftNonAlcohol.value = false
  draftCustomPenalty.value = ''
  cycleAvatar()
}

function removePlayer(idx: number) {
  const copy = [...players.value]
  copy.splice(idx, 1)
  syncEmit(copy)
}

function patchPlayer(idx: number, patch: Partial<Player>) {
  syncEmit(players.value.map((p, i) => (i === idx ? { ...p, ...patch } : p)))
}

function saveCurrentGroup() {
  if (players.value.length === 0) return
  userStore.saveFriendGroup(
    groupNameInput.value,
    players.value.map((p) => ({
      name: p.name,
      avatar: p.avatar,
      gender: p.gender,
      isNonAlcohol: p.isNonAlcohol,
      customPenaltyText: p.customPenaltyText,
      personaTags: p.personaTags,
    })),
  )
  groupNameInput.value = ''
  showSaveGroupInput.value = false
}

function loadGroup(groupId: string) {
  const group = userStore.savedGroups.find((g) => g.id === groupId)
  if (!group) return
  const rebuilt = group.players.map((p, idx) =>
    createPlayerEntity(
      {
        name: p.name,
        avatar: p.avatar,
        gender: p.gender,
        isNonAlcohol: p.isNonAlcohol,
        customPenaltyText: p.customPenaltyText,
        personaTags: p.personaTags,
      },
      Date.now() + idx,
    ),
  )
  syncEmit(rebuilt)
}
</script>
