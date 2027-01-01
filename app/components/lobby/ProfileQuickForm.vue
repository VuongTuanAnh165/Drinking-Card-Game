<template>
  <form class="space-y-3 rounded-2xl border border-white/15 bg-zinc-900/80 p-3.5" @submit.prevent="submit">
    <div class="flex items-center gap-2">
      <button
        type="button"
        class="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-black/40 text-2xl transition active:scale-95"
        aria-label="Đổi avatar"
        @click="cycleAvatar"
      >
        {{ avatar }}
      </button>
      <input
        v-model="name"
        type="text"
        maxlength="24"
        autocomplete="nickname"
        placeholder="Tên hiển thị của bạn..."
        class="min-h-12 flex-1 rounded-xl border border-white/15 bg-black/40 px-3.5 text-sm font-semibold text-white outline-none focus:border-cyan-400"
      />
    </div>

    <div class="flex flex-wrap items-center gap-1.5">
      <span class="text-[11px] font-semibold text-zinc-400">Giới tính:</span>
      <button
        v-for="g in GENDER_OPTIONS"
        :key="g.label"
        type="button"
        class="min-h-12 rounded-lg border px-3 text-xs font-bold transition"
        :class="gender === g.value ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200' : 'border-white/10 bg-black/30 text-zinc-400'"
        @click="gender = g.value"
      >
        {{ g.label }}
      </button>
    </div>

    <label
      class="flex min-h-12 cursor-pointer items-center gap-2 rounded-lg border border-emerald-400/30 bg-emerald-500/10 px-3 text-xs font-bold text-emerald-200"
    >
      <input v-model="isNonAlcohol" type="checkbox" class="h-5 w-5 accent-emerald-400" />
      🥤 Tôi không uống cồn
    </label>

    <div v-if="isNonAlcohol" class="space-y-2 rounded-xl border border-emerald-500/25 bg-black/30 p-2.5">
      <input
        v-model="customPenaltyText"
        type="text"
        maxlength="80"
        placeholder="Hình phạt riêng (VD: 1 ngụm trà đá / Squat 5 cái)..."
        class="min-h-12 w-full rounded-lg border border-white/15 bg-black/40 px-3 text-xs text-white outline-none focus:border-emerald-400"
      />
      <div class="flex flex-wrap gap-1.5">
        <button
          v-for="preset in QUICK_NON_ALCOHOL_OPTIONS.slice(0, 5)"
          :key="preset"
          type="button"
          class="min-h-12 rounded-lg border border-white/10 bg-white/5 px-2.5 text-[11px] text-zinc-300"
          @click="customPenaltyText = preset"
        >
          {{ preset }}
        </button>
      </div>
    </div>

    <PersonaFields
      v-if="showPersona"
      v-model:tags="personaTags"
      v-model:note="secretNote"
      tags-note=" · cả phòng sẽ thấy"
      note-label="🤫 Mật báo ẩn danh cho AI Đạo Diễn (tùy chọn)"
      note-placeholder="VD: Có người trong bàn vẫn giữ ảnh người yêu cũ..."
      note-hint="Cả phòng và AI chỉ biết có mật báo, không biết ai gửi. Đừng ghi chuyện thật sự riêng tư."
    />

    <button
      type="submit"
      class="min-h-14 w-full rounded-2xl bg-gradient-to-r from-cyan-400 to-pink-500 text-base font-black text-zinc-950 transition active:translate-y-0.5 disabled:opacity-40"
      :disabled="!name.trim() || busy || disabled"
    >
      {{ busy ? 'Đang xử lý...' : submitLabel }}
    </button>
  </form>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import PersonaFields from '~/components/lobby/PersonaFields.vue'
import { QUICK_NON_ALCOHOL_OPTIONS } from '~/data/penalties'
import { useUserLocalStore } from '~/stores/userLocalStore'
import type { JoinProfile } from '~/utils/roomSync'
import type { Player } from '~~/shared/types/game'

const props = withDefaults(
  defineProps<{ submitLabel: string; busy: boolean; disabled?: boolean; secretNote?: string; personaTags?: string[]; showPersona?: boolean }>(),
  { secretNote: '', personaTags: undefined, showPersona: true },
)

const emit = defineEmits<{
  submit: [profile: JoinProfile]
}>()

const AVATAR_POOL = ['🍻', '🦊', '🐯', '🐸', '🐼', '🦄', '🐙', '🔥', '⚡', '👑', '😎', '🥳']
const GENDER_OPTIONS: Array<{ label: string; value: Player['gender'] }> = [
  { label: 'Bí mật', value: undefined },
  { label: 'Nam', value: 'male' },
  { label: 'Nữ', value: 'female' },
]

// Remembered on this device so the next room takes one tap
const userStore = useUserLocalStore()
const saved = userStore.profile
const name = ref(saved.name)
const avatar = ref(saved.avatar || AVATAR_POOL[0]!)
const gender = ref<Player['gender']>(saved.gender)
const isNonAlcohol = ref(saved.isNonAlcohol)
const customPenaltyText = ref(saved.customPenaltyText ?? '')
const personaTags = ref<string[]>([...(props.personaTags ?? saved.personaTags ?? [])])
const secretNote = ref(props.secretNote)

const profile = computed<JoinProfile | null>(() => {
  const cleanName = name.value.trim()
  if (!cleanName) return null
  const penalty = customPenaltyText.value.trim()
  return {
    name: cleanName,
    avatar: avatar.value,
    ...(gender.value ? { gender: gender.value } : {}),
    isNonAlcohol: isNonAlcohol.value,
    ...(isNonAlcohol.value && penalty ? { customPenaltyText: penalty } : {}),
    // Sent even when empty, so clearing them in the lobby really clears them
    personaTags: props.showPersona ? personaTags.value : [],
    secretNote: props.showPersona ? secretNote.value.trim() : '',
  }
})

function cycleAvatar() {
  const idx = AVATAR_POOL.indexOf(avatar.value)
  avatar.value = AVATAR_POOL[(idx + 1) % AVATAR_POOL.length]!
}

function submit() {
  const value = profile.value
  if (!value || props.busy || props.disabled) return
  const { secretNote: _notSaved, ...saveable } = value
  userStore.updateProfile({ ...saveable, gender: value.gender, customPenaltyText: value.customPenaltyText ?? '' })
  emit('submit', value)
}
</script>
