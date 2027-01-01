<template>
  <section class="space-y-2">
    <p class="text-xs font-extrabold uppercase tracking-wider text-zinc-400">Hồ sơ chủ phòng</p>
    <p class="text-xs text-zinc-400">
      Mỗi người cầm máy riêng và tự vào phòng bằng mã/QR. Bạn chỉ cần nhập hồ sơ của mình.
    </p>

    <label class="flex min-h-14 cursor-pointer items-center justify-between gap-3 rounded-2xl border border-white/15 bg-zinc-900/80 px-3.5 py-2.5">
      <div>
        <p class="text-xs font-extrabold text-white">📹 Phòng Online (Camera & Mic)</p>
        <p class="text-[11px] text-zinc-400">
          Bật khi chơi từ xa để theo dõi nhau làm thử thách. Không nên bật nếu ngồi chung 1 bàn (dễ hú mic).
        </p>
      </div>
      <input
        v-model="enableVideoCall"
        type="checkbox"
        class="h-5 w-5 shrink-0 accent-cyan-400"
      />
    </label>

    <div v-if="config.tableType === 'deck'" class="rounded-2xl border border-violet-400/30 bg-violet-500/10 p-3.5">
      <label for="room-scenario" class="text-xs font-extrabold text-white">🎬 Bối cảnh / Kịch bản bàn chơi (tùy chọn)</label>
      <textarea
        id="room-scenario"
        v-model="scenarioBrief"
        rows="2"
        maxlength="400"
        aria-describedby="room-scenario-hint"
        placeholder="VD: Hội cấp 3 gặp lại sau 5 năm, Tuấn mới chia tay..."
        class="mt-1.5 w-full rounded-xl border border-white/15 bg-black/40 p-3 text-base text-white placeholder:text-zinc-500 outline-none focus:border-violet-400"
      />
      <p id="room-scenario-hint" class="mt-1 text-xs text-zinc-400">
        Vào phòng chờ, đợi mọi người thả mật báo rồi bấm AI Đạo Diễn.
      </p>
    </div>

    <ProfileQuickForm
      :show-persona="config.tableType === 'deck'"
      submit-label="📡 Tạo phòng nhiều máy"
      :busy="isCreating"
      :disabled="Boolean(blockReason)"
      @submit="onCreate"
    />
    <p v-if="blockReason || errorMessage" class="text-center text-xs font-semibold text-amber-300" role="alert">
      {{ errorMessage || blockReason }}
    </p>
  </section>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import ProfileQuickForm from '~/components/lobby/ProfileQuickForm.vue'
import { useFirebaseRoom } from '~/composables/useFirebaseRoom'
import type { LocalGameConfig } from '~/composables/useGameEngine'
import { useUserLocalStore } from '~/stores/userLocalStore'
import { type JoinProfile, ROOM_ERROR_MESSAGES } from '~/utils/roomSync'
import type { Card } from '~~/shared/types/game'

/** Loaded as an async chunk from setup.vue so 1-device play never downloads Firebase. */
const props = defineProps<{
  config: LocalGameConfig
  customCards?: readonly Card[]
  blockReason: string
}>()

const router = useRouter()
const userStore = useUserLocalStore()
const firebaseRoom = useFirebaseRoom()
const isCreating = ref(false)
const errorMessage = ref('')
const enableVideoCall = ref(false)
const scenarioBrief = ref('')

async function onCreate(hostProfile: JoinProfile) {
  if (isCreating.value || props.blockReason) return
  isCreating.value = true
  errorMessage.value = ''
  try {
    try {
      await firebaseRoom.ensureSilentAuth()
    } catch (err) {
      const unconfigured = err instanceof Error && err.message === ROOM_ERROR_MESSAGES.unconfigured
      errorMessage.value = unconfigured ? ROOM_ERROR_MESSAGES.unconfigured : ROOM_ERROR_MESSAGES.auth_failed
      return
    }
    const { tableType, deckFilter, vibe, deckSize, defaultPenalty } = props.config
    const isKingsCup = tableType === 'kings_cup'
    const code = await firebaseRoom.createRoom({
      hostProfile,
      config: {
        tableType,
        deckFilter,
        vibe,
        deckSize,
        defaultPenalty,
        ...(props.customCards?.length && !isKingsCup && props.config.useCustomDeckOnly ? { useCustomDeckOnly: true } : {}),
        ...(isKingsCup ? { kingsCupCustomRules: { ...userStore.kingsCupCustomRules } } : {}),
        ...(!isKingsCup && scenarioBrief.value.trim() ? { scenarioBrief: scenarioBrief.value.trim() } : {}),
        ...(enableVideoCall.value ? { enableVideoCall: true } : {}),
      },
      ...(props.customCards?.length && !isKingsCup ? { customCards: [...props.customCards] } : {}),
      excludedCardIds: userStore.playedCardIds.slice(0, 240),
    })
    useTrackEvent('room_create', { table_type: props.config.tableType })
    await router.push(`/room/${code}`)
  } catch (err) {
    errorMessage.value = err instanceof Error ? err.message : ROOM_ERROR_MESSAGES.network
  } finally {
    isCreating.value = false
  }
}
</script>
