<template>
  <div class="space-y-5">
    <!-- 1. Kiểu Bàn Chơi -->
    <section>
      <p class="mb-2 text-xs font-extrabold uppercase tracking-wider text-zinc-400">
        1. Chọn Kiểu Bàn Chơi
      </p>
      <div class="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          class="flex min-h-22 flex-col justify-between rounded-2xl border p-3.5 text-left transition active:translate-y-0.5"
          :class="
            modelValue.tableType === 'deck'
              ? 'border-cyan-400 bg-cyan-500/15 shadow-[0_0_20px_rgba(6,182,212,0.2)]'
              : 'border-white/10 bg-zinc-900/70 hover:border-white/25'
          "
          @click="update({ tableType: 'deck' })"
        >
          <span class="text-2xl">🃏</span>
          <div>
            <p class="text-sm font-extrabold text-white">Bàn Thẻ Tiệc</p>
            <p class="text-[11px] text-zinc-400">340+ lá Truth, Dare & Luật</p>
          </div>
        </button>

        <button
          type="button"
          class="flex min-h-22 flex-col justify-between rounded-2xl border p-3.5 text-left transition active:translate-y-0.5"
          :class="
            modelValue.tableType === 'kings_cup'
              ? 'border-amber-400 bg-amber-500/15 shadow-[0_0_20px_rgba(234,179,8,0.2)]'
              : 'border-white/10 bg-zinc-900/70 hover:border-white/25'
          "
          @click="update({ tableType: 'kings_cup' })"
        >
          <span class="text-2xl">🏆</span>
          <div>
            <p class="text-sm font-extrabold text-white">Cốc Vua (52 lá)</p>
            <p class="text-[11px] text-zinc-400">Bài Tây A→K & Nổ lá K thứ 4</p>
          </div>
        </button>
      </div>
    </section>

    <!-- Cấu hình riêng cho Bàn Thẻ Tiệc -->
    <template v-if="modelValue.tableType === 'deck'">
      <!-- 2. Vibe -->
      <section>
        <p class="mb-2 text-xs font-extrabold uppercase tracking-wider text-zinc-400">
          2. Cấp độ Kịch bản (Vibe)
        </p>
        <div class="grid grid-cols-2 gap-2.5">
          <button
            v-for="vibe in VIBE_OPTIONS"
            :key="vibe.id"
            type="button"
            class="flex min-h-16 items-center gap-2.5 rounded-2xl border px-3 py-2.5 text-left transition active:translate-y-0.5"
            :class="
              modelValue.vibe === vibe.id
                ? vibe.activeClass
                : 'border-white/10 bg-zinc-900/70 hover:border-white/25'
            "
            @click="handleSelectVibe(vibe.id)"
          >
            <span class="text-2xl">{{ vibe.emoji }}</span>
            <div>
              <p class="text-sm font-extrabold text-white">{{ vibe.label }}</p>
              <p class="text-[11px] text-zinc-400">{{ vibe.desc }}</p>
            </div>
          </button>
        </div>
      </section>

      <!-- 3. Lối chơi & Độ dài ván -->
      <section class="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <p class="mb-2 text-xs font-extrabold uppercase tracking-wider text-zinc-400">
            3. Bộ lọc Lối chơi
          </p>
          <div class="flex gap-1.5 rounded-2xl border border-white/10 bg-zinc-900/70 p-1">
            <button
              v-for="filter in FILTER_OPTIONS"
              :key="filter.id"
              type="button"
              class="min-h-12 flex-1 rounded-xl px-2 text-xs font-bold transition"
              :class="
                modelValue.deckFilter === filter.id
                  ? 'bg-cyan-500 text-zinc-950'
                  : 'text-zinc-300 hover:bg-white/5'
              "
              @click="update({ deckFilter: filter.id })"
            >
              {{ filter.label }}
            </button>
          </div>
        </div>

        <div>
          <p class="mb-2 text-xs font-extrabold uppercase tracking-wider text-zinc-400">
            4. Độ dài ván chơi
          </p>
          <div class="flex gap-1.5 rounded-2xl border border-white/10 bg-zinc-900/70 p-1">
            <button
              v-for="size in SIZE_OPTIONS"
              :key="size.value"
              type="button"
              class="min-h-12 flex-1 rounded-xl px-2 text-xs font-bold transition"
              :class="
                modelValue.deckSize === size.value
                  ? 'bg-pink-500 text-white'
                  : 'text-zinc-300 hover:bg-white/5'
              "
              @click="update({ deckSize: size.value })"
            >
              {{ size.label }}
            </button>
          </div>
        </div>
      </section>

      <!-- Nạp Custom Deck từ Studio (nếu có) -->
      <section v-if="userStore.customDecks.length > 0" class="rounded-2xl border border-fuchsia-500/30 bg-fuchsia-500/10 p-3.5">
        <p class="text-xs font-extrabold uppercase tracking-wider text-fuchsia-300">
          ✨ Bộ bài tự tạo của bạn
        </p>
        <p class="text-[11px] text-zinc-300">
          Chọn bộ bài tự tạo để trộn vào ván hoặc chơi riêng.
        </p>

        <div class="mt-2.5 flex flex-wrap gap-2">
          <button
            type="button"
            class="min-h-12 rounded-xl border px-3 text-xs font-bold transition"
            :class="
              !selectedCustomDeckId
                ? 'border-white/30 bg-white/15 text-white'
                : 'border-white/10 bg-black/30 text-zinc-400'
            "
            @click="emit('update:selectedCustomDeckId', null)"
          >
            Không dùng
          </button>
          <button
            v-for="deck in userStore.customDecks"
            :key="deck.id"
            type="button"
            class="min-h-12 rounded-xl border px-3 text-xs font-bold transition"
            :class="
              selectedCustomDeckId === deck.id
                ? 'border-fuchsia-400 bg-fuchsia-500/25 text-white'
                : 'border-white/10 bg-black/30 text-zinc-300'
            "
            @click="emit('update:selectedCustomDeckId', deck.id)"
          >
            {{ deckDisplayName(deck, userStore.ageVerified) }} ({{ deck.cards.length }} lá)
          </button>
        </div>

        <label
          v-if="selectedCustomDeckId"
          class="mt-2.5 flex cursor-pointer items-center gap-2 text-xs text-zinc-200"
        >
          <input
            type="checkbox"
            :checked="modelValue.useCustomDeckOnly"
            class="h-4 w-4 rounded accent-fuchsia-500"
            @change="update({ useCustomDeckOnly: ($event.target as HTMLInputElement).checked })"
          />
          Chỉ chơi riêng bộ bài tự tạo này (không trộn bài hệ thống)
        </label>
      </section>
    </template>

    <!-- Cấu hình riêng cho King's Cup -->
    <section
      v-else
      class="flex items-center justify-between gap-3 rounded-2xl border border-amber-400/35 bg-amber-500/10 p-3.5"
    >
      <div>
        <p class="text-sm font-extrabold text-amber-200">
          📜 Luật 13 Lá (A → K) Chuẩn VN
        </p>
        <p class="text-xs text-zinc-300">
          Lá 8 nối Cạ cứng · Lá J đặt Luật Vua · Lá K thứ 4 nổ Cốc Vua.
        </p>
      </div>
      <button
        type="button"
        class="min-h-12 shrink-0 rounded-xl border border-amber-400/50 bg-amber-500/20 px-3.5 text-xs font-extrabold text-amber-100 transition active:translate-y-0.5"
        @click="showKingsEditor = true"
      >
        ⚙️ Xem / Đổi luật 13 lá
      </button>
    </section>

    <!-- Tầng 1 Luật Phạt chung của Phòng -->
    <section>
      <p class="mb-2 text-xs font-extrabold uppercase tracking-wider text-zinc-400">
        {{ modelValue.tableType === 'deck' ? '5.' : '2.' }} Hình phạt mặc định cả bàn (Tầng 1)
      </p>
      <div class="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <button
          v-for="pen in PENALTY_MODE_OPTIONS"
          :key="pen.id"
          type="button"
          class="flex min-h-12 items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-bold transition active:translate-y-0.5"
          :class="
            modelValue.defaultPenalty === pen.id
              ? 'border-emerald-400 bg-emerald-500/15 text-white'
              : 'border-white/10 bg-zinc-900/70 text-zinc-300 hover:border-white/25'
          "
          @click="update({ defaultPenalty: pen.id })"
        >
          <span class="text-base">{{ pen.icon }}</span>
          <span>{{ pen.label }}</span>
        </button>
      </div>
    </section>

    <!-- Tùy chọn màn hình chuyền máy cho 1 máy -->
    <section v-if="showInterstitialToggle">
      <label class="flex min-h-12 cursor-pointer items-center justify-between rounded-2xl border border-white/10 bg-zinc-900/70 px-3.5 py-2">
        <div>
          <p class="text-xs font-bold text-white">📱 Màn hình chờ chuyền máy</p>
          <p class="text-[11px] text-zinc-400">Khóa bài cũ trước khi người tiếp theo lật</p>
        </div>
        <input
          type="checkbox"
          :checked="modelValue.turnInterstitialEnabled !== false"
          class="h-5 w-5 accent-cyan-400"
          @change="update({ turnInterstitialEnabled: ($event.target as HTMLInputElement).checked })"
        />
      </label>
    </section>

    <AgeGateModal
      :open="showAgeGate"
      @confirm="confirmAge18"
      @cancel="showAgeGate = false"
    />
    <KingsCupRulesEditor v-model:open="showKingsEditor" />
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import AgeGateModal from '~/components/lobby/AgeGateModal.vue'
import KingsCupRulesEditor from '~/components/lobby/KingsCupRulesEditor.vue'
import type { LocalGameConfig } from '~/composables/useGameEngine'
import { useUserLocalStore } from '~/stores/userLocalStore'
import type { DeckFilter, PenaltyType, VibeLevel } from '~~/shared/types/game'
import { deckDisplayName } from '~~/shared/utils/deckShare'

const props = withDefaults(
  defineProps<{
    modelValue: LocalGameConfig
    selectedCustomDeckId?: string | null
    showInterstitialToggle?: boolean
  }>(),
  {
    selectedCustomDeckId: null,
    showInterstitialToggle: true,
  },
)

const emit = defineEmits<{
  'update:modelValue': [value: LocalGameConfig]
  'update:selectedCustomDeckId': [value: string | null]
  'themePreview': [theme: VibeLevel | 'kings_cup']
}>()

const userStore = useUserLocalStore()
const showAgeGate = ref(false)
const showKingsEditor = ref(false)

const VIBE_OPTIONS: Array<{
  id: VibeLevel
  label: string
  desc: string
  emoji: string
  activeClass: string
}> = [
  {
    id: 'chill',
    label: 'Làm quen',
    desc: 'Phá băng, nhẹ nhàng',
    emoji: '🧊',
    activeClass: 'border-cyan-400 bg-cyan-500/15',
  },
  {
    id: 'party',
    label: 'Hội bạn thân',
    desc: 'Lầy lội, bóc phốt',
    emoji: '🔥',
    activeClass: 'border-pink-500 bg-pink-500/15',
  },
  {
    id: 'couple',
    label: 'Cặp đôi',
    desc: 'Ngọt ngào, sâu sắc',
    emoji: '💘',
    activeClass: 'border-rose-400 bg-rose-500/15',
  },
  {
    id: 'spicy_18',
    label: '18+ Tinh tế',
    desc: 'Táo bạo, đỏ mặt',
    emoji: '🌶️',
    activeClass: 'border-amber-400 bg-rose-600/20',
  },
]

const FILTER_OPTIONS: Array<{ id: DeckFilter; label: string }> = [
  { id: 'classic', label: 'Tổng hợp' },
  { id: 'truth_or_drink', label: 'Thật' },
  { id: 'do_or_drink', label: 'Thách' },
]

const SIZE_OPTIONS: Array<{ value: 25 | 40 | 60; label: string }> = [
  { value: 25, label: '25 lá' },
  { value: 40, label: '40 lá' },
  { value: 60, label: '60 lá' },
]

const PENALTY_MODE_OPTIONS: Array<{ id: PenaltyType; label: string; icon: string }> = [
  { id: 'alcohol_25', label: 'Nhấp môi 25%', icon: '🍻' },
  { id: 'alcohol_50', label: 'Nửa ly 50%', icon: '🍺' },
  { id: 'alcohol_100', label: 'Cạn ly 100%', icon: '🥃' },
  { id: 'non_alcohol', label: 'Không cồn', icon: '🧋' },
  { id: 'dare_penalty', label: 'Vận động / Troll', icon: '🏋️' },
]

function update(partial: Partial<LocalGameConfig>) {
  const next = { ...props.modelValue, ...partial }
  emit('update:modelValue', next)
  if (next.tableType === 'kings_cup') {
    emit('themePreview', 'kings_cup')
  } else {
    emit('themePreview', next.vibe)
  }
}

function handleSelectVibe(vibe: VibeLevel) {
  if (vibe === 'spicy_18' && !userStore.ageVerified) {
    showAgeGate.value = true
    return
  }
  update({ vibe })
}

function confirmAge18() {
  userStore.confirmAge18Plus()
  showAgeGate.value = false
  update({ vibe: 'spicy_18' })
}
</script>
