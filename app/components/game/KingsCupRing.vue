<template>
  <div
    class="rounded-2xl border px-3.5 py-2.5 transition"
    :class="
      drawnKings >= 4
        ? 'border-amber-400 bg-amber-500/20 animate-shake'
        : drawnKings === 3
          ? 'border-rose-400/70 bg-rose-500/15'
          : 'border-emerald-400/30 bg-emerald-950/60'
    "
  >
    <div class="flex items-center justify-between gap-3">
      <!-- Vòng tròn 52 lá bài Tây quanh Cốc Vua -->
      <div class="flex items-center gap-3">
        <div
          class="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-black/30"
          :class="{ 'animate-heartbeat': drawnKings >= 3 }"
        >
          <svg viewBox="0 0 64 64" class="absolute inset-0 h-full w-full -rotate-90">
            <rect
              v-for="idx in 52"
              :key="idx"
              x="31"
              y="2"
              width="2"
              height="6"
              rx="1"
              :transform="`rotate(${(idx - 1) * (360 / 52)} 32 32)`"
              :fill="idx > drawnCards ? (drawnKings >= 3 ? '#fb7185' : '#eab308') : 'rgba(255,255,255,0.12)'"
            />
          </svg>
          <span class="text-xl">🏆</span>
          <span
            class="absolute -bottom-1 -right-1 rounded-full bg-zinc-950 px-1.5 py-0.5 text-[10px] font-black text-amber-300 ring-1 ring-amber-400/50"
          >
            {{ drawnKings }}/4
          </span>
        </div>

        <div>
          <p class="text-xs font-extrabold uppercase tracking-wider text-amber-300">
            Cốc Vua (King's Cup)
          </p>
          <p class="text-xs text-zinc-200">
            <template v-if="drawnKings >= 4">
              💥 NỔ CỐC VUA! Lá K thứ 4 đã xuất hiện!
            </template>
            <template v-else-if="drawnKings === 3">
              ⚠️ Báo động đỏ! Còn đúng 1 lá K nữa là nổ!
            </template>
            <template v-else>
              Còn {{ remainingCards }}/52 lá · Đã rút {{ drawnKings }}/4 lá K
            </template>
          </p>
        </div>
      </div>

      <!-- 4 ô hiển thị lá K đã rút -->
      <div class="flex items-center gap-1">
        <div
          v-for="slot in 4"
          :key="slot"
          class="flex h-8 w-6 items-center justify-center rounded-md border text-xs font-black transition"
          :class="
            slot <= drawnKings
              ? 'border-amber-400 bg-amber-400 text-zinc-950 shadow-[0_0_12px_rgba(234,179,8,0.5)]'
              : 'border-white/15 bg-white/5 text-zinc-500'
          "
        >
          K
        </div>
      </div>
    </div>

    <!-- Thanh tiến độ 52 lá bài Tây -->
    <div class="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-black/40">
      <div
        class="h-full rounded-full bg-gradient-to-r from-emerald-400 via-amber-400 to-rose-500 transition-transform duration-300 origin-left"
        :style="{ transform: `scaleX(${Math.max(0.03, drawnCards / 52)})` }"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{
  drawnCards: number
  drawnKings: number
}>()

const remainingCards = computed(() => Math.max(0, 52 - props.drawnCards))
</script>
