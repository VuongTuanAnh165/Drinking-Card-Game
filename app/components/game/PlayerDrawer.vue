<template>
  <UDrawer
    :open="open"
    title="Quản lý Bàn tiệc"
    :description="allowAddLate ? 'Thêm người đến muộn, tạm nghỉ, đổi chế độ không cồn hoặc rút lui.' : 'Tạm nghỉ, đổi chế độ không cồn hoặc rút lui.'"
    @update:open="(val: boolean) => emit('update:open', val)"
  >
    <template #body>
      <div class="max-h-[70dvh] space-y-4 overflow-y-auto pb-4">
        <!-- Danh sách người chơi hiện tại -->
        <div class="space-y-2">
          <p v-if="!canPause && players.length > 1" class="rounded-xl bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
            Bàn chỉ còn 2 người đang chơi nên không thể tạm nghỉ thêm — muốn dừng thì Đầu hàng hoặc Kết thúc ván.
          </p>
          <div
            v-for="player in players"
            :key="player.id"
            class="space-y-2 rounded-2xl border border-white/10 bg-zinc-900 p-3"
          >
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex min-w-0 items-center gap-2.5">
                <span class="text-2xl">{{ player.avatar }}</span>
                <div class="min-w-0">
                  <p class="truncate text-sm font-bold text-white">
                    {{ player.name }}
                    <span v-if="player.id === currentTurnUid" class="text-xs text-cyan-300">(Đang tới lượt)</span>
                    <span v-if="player.shields > 0" class="ml-1 text-xs text-amber-300">🛡️×{{ player.shields }}</span>
                  </p>
                  <p class="text-[11px] text-zinc-400">
                    Phạt: {{ player.stats.penaltiesTaken }} · Xong: {{ player.stats.tasksCompleted }}
                    <span v-if="player.status === 'paused'" class="ml-1 font-bold text-amber-300">· Đang nghỉ</span>
                    <span v-if="player.status === 'quit'" class="ml-1 font-bold text-rose-400">· Đã rút lui</span>
                  </p>
                </div>
              </div>

              <div v-if="player.status !== 'quit' && canManage(player.id)" class="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  class="min-h-12 rounded-xl border bg-white/5 px-2.5 text-xs font-bold"
                  :class="player.isNonAlcohol ? 'border-emerald-400/50 text-emerald-300' : 'border-white/15 text-zinc-200'"
                  @click="emit('setDrinkMode', player.id, !player.isNonAlcohol, player.customPenaltyText)"
                >
                  {{ player.isNonAlcohol ? '🥤 Không cồn' : '🍻 Có cồn' }}
                </button>
                <button
                  type="button"
                  class="min-h-12 rounded-xl border border-white/15 bg-white/5 px-2.5 text-xs font-bold text-amber-200 disabled:opacity-40"
                  :disabled="player.status === 'active' && !canPause"
                  :title="player.status === 'active' && !canPause ? 'Bàn cần ít nhất 2 người đang chơi' : undefined"
                  @click="emit('togglePause', player.id)"
                >
                  {{ player.status === 'paused' ? '▶ Quay lại' : '⏸ Tạm nghỉ' }}
                </button>
                <button
                  type="button"
                  class="min-h-12 rounded-xl border px-2.5 text-xs font-bold"
                  :class="
                    confirmQuitUid === player.id
                      ? 'border-rose-400 bg-rose-600 text-white'
                      : 'border-rose-500/35 bg-rose-500/15 text-rose-200'
                  "
                  @click="handleQuit(player.id)"
                >
                  {{ confirmQuitUid === player.id ? 'Chạm lần nữa để rút' : '🏳️ Đầu hàng' }}
                </button>
              </div>
            </div>

            <input
              v-if="player.status !== 'quit' && player.isNonAlcohol && canManage(player.id)"
              :value="player.customPenaltyText ?? ''"
              type="text"
              maxlength="80"
              placeholder="Hình phạt riêng (VD: Squat 5 cái / 1 ngụm nước lọc)..."
              class="min-h-12 w-full rounded-xl border border-emerald-500/30 bg-black/40 px-3 text-xs text-white outline-none focus:border-emerald-400"
              @change="emit('setDrinkMode', player.id, true, ($event.target as HTMLInputElement).value)"
            />
          </div>
        </div>

        <!-- Thêm người đến muộn -->
        <div v-if="allowAddLate" class="space-y-2 rounded-2xl border border-cyan-500/30 bg-cyan-500/10 p-3">
          <p class="text-xs font-extrabold uppercase tracking-wider text-cyan-200">
            + Thêm người đến muộn
          </p>
          <div class="flex gap-2">
            <input
              v-model="lateName"
              type="text"
              maxlength="24"
              placeholder="Tên người mới..."
              class="min-h-12 flex-1 rounded-xl border border-white/15 bg-black/50 px-3 text-sm text-white outline-none focus:border-cyan-400"
              @keydown.enter.prevent="submitLatePlayer"
            />
            <button
              type="button"
              class="min-h-12 rounded-xl bg-cyan-500 px-4 text-xs font-extrabold text-zinc-950 disabled:opacity-40"
              :disabled="!lateName.trim()"
              @click="submitLatePlayer"
            >
              Vào bàn
            </button>
          </div>
          <div class="flex flex-wrap items-center gap-1.5">
            <button
              v-for="g in GENDER_OPTIONS"
              :key="g.label"
              type="button"
              class="min-h-12 rounded-xl border px-3 text-xs font-bold"
              :class="lateGender === g.value ? 'border-cyan-400 bg-cyan-500/20 text-cyan-100' : 'border-white/10 bg-black/30 text-zinc-400'"
              @click="lateGender = g.value"
            >
              {{ g.label }}
            </button>
            <label class="flex min-h-12 cursor-pointer items-center gap-2 px-2 text-xs text-emerald-200">
              <input v-model="lateNonAlcohol" type="checkbox" class="h-5 w-5 accent-emerald-400" />
              🥤 Không uống cồn
            </label>
          </div>
        </div>

        <!-- Kết thúc sớm để xem Bảng Phong Thần -->
        <button
          v-if="canEndGame"
          type="button"
          class="min-h-12 w-full rounded-xl border border-amber-400/40 bg-amber-500/15 text-sm font-extrabold text-amber-200 transition active:translate-y-0.5"
          @click="emit('endGame')"
        >
          🏁 Chốt bàn & Xem Bảng Phong Thần
        </button>
      </div>
    </template>
  </UDrawer>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { Player } from '~~/shared/types/game'

const props = withDefaults(
  defineProps<{
    open: boolean
    players: readonly Player[]
    currentTurnUid: string
    /** Multiplayer: seats join from their own phone, so the late-comer form is hidden. */
    allowAddLate?: boolean
    /** Multiplayer: who this device may pause/quit/edit (self, or everyone for the host). Omitted = everyone. */
    manageableUids?: readonly string[]
    canEndGame?: boolean
  }>(),
  { allowAddLate: true, manageableUids: undefined, canEndGame: true },
)

// Mirrors canPausePlayer in the engine (min 2 active players at a multi-player table)
const canPause = computed(() => props.players.filter((p) => p.status === 'active').length > 2)

function canManage(uid: string): boolean {
  return !props.manageableUids || props.manageableUids.includes(uid)
}

const emit = defineEmits<{
  'update:open': [value: boolean]
  addLate: [payload: Pick<Player, 'name' | 'avatar' | 'gender' | 'isNonAlcohol'>]
  togglePause: [uid: string]
  quitPlayer: [uid: string]
  setDrinkMode: [uid: string, isNonAlcohol: boolean, customPenaltyText?: string]
  endGame: []
}>()

const GENDER_OPTIONS: Array<{ label: string; value: Player['gender'] }> = [
  { label: 'Bí mật', value: undefined },
  { label: 'Nam', value: 'male' },
  { label: 'Nữ', value: 'female' },
]
const LATE_AVATARS = ['🥳', '🔥', '😎', '🦊', '🍻', '🐯', '🐸', '🦄']
const lateName = ref('')
const lateGender = ref<Player['gender']>(undefined)
const lateNonAlcohol = ref(false)
const confirmQuitUid = ref('')

watch(
  () => props.open,
  () => {
    confirmQuitUid.value = ''
  },
)

function handleQuit(uid: string) {
  if (confirmQuitUid.value !== uid) {
    confirmQuitUid.value = uid
    return
  }
  confirmQuitUid.value = ''
  emit('quitPlayer', uid)
}

function submitLatePlayer() {
  const clean = lateName.value.trim()
  if (!clean) return
  emit('addLate', {
    name: clean,
    avatar: LATE_AVATARS[props.players.length % LATE_AVATARS.length]!,
    gender: lateGender.value,
    isNonAlcohol: lateNonAlcohol.value,
  })
  lateName.value = ''
  lateGender.value = undefined
  lateNonAlcohol.value = false
}
</script>
