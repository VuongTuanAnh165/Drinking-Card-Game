<script setup lang="ts">
import type { AmbientTheme } from '~/components/ui/AmbientBackground.vue'
import { useGameStore } from '~/stores/gameStore'

useHead({
  title: 'LẬT KÈO — Lật bài là tới, Không lối thoát!',
})

const gameStore = useGameStore()
const theme = useState<AmbientTheme>('latkeo-theme', () => 'party')
theme.value = 'party'

const FEATURES = [
  { icon: '🃏', title: '340+ lá độc bản', text: '4 cấp độ từ Làm quen tới 18+ tinh tế.', tone: 'text-cyan-300' },
  { icon: '🏆', title: "King's Cup 52 lá", text: 'Luật 13 lá chuẩn VN, nổ Cốc Vua lá K thứ 4.', tone: 'text-amber-300' },
  { icon: '🥤', title: 'Không cồn vẫn vui', text: 'Mỗi người tự chọn hình phạt riêng.', tone: 'text-emerald-300' },
  { icon: '📴', title: 'Chơi offline', text: 'Chuyền máy, không cần mạng, không đăng ký.', tone: 'text-pink-300' },
]
</script>

<template>
  <section class="mx-auto flex w-full max-w-md flex-1 flex-col px-5 pt-10">
    <div class="flex flex-1 flex-col items-center justify-center text-center">
      <div
        class="mb-5 inline-flex items-center gap-2 rounded-full border border-pink-500/35 bg-pink-500/10 px-3.5 py-1 text-xs font-semibold uppercase tracking-wider text-pink-300"
      >
        Web game bàn tiệc tiếng Việt
      </div>

      <h1
        class="bg-gradient-to-r from-cyan-300 via-white to-pink-400 bg-clip-text text-6xl font-black tracking-tight text-transparent"
      >
        LẬT KÈO
      </h1>
      <p class="mt-3 text-lg font-semibold text-zinc-200">
        Lật bài là tới — Không lối thoát!
      </p>

      <div class="mt-8 grid w-full grid-cols-2 gap-3 text-left">
        <div
          v-for="f in FEATURES"
          :key="f.title"
          class="rounded-2xl border border-white/10 bg-zinc-950/70 p-3.5 backdrop-blur-sm"
        >
          <p class="text-xl">{{ f.icon }}</p>
          <p class="mt-1 text-sm font-extrabold" :class="f.tone">{{ f.title }}</p>
          <p class="mt-0.5 text-xs text-zinc-400">{{ f.text }}</p>
        </div>
      </div>

      <p class="mt-5 text-xs text-zinc-500">
        Chơi nhiều máy realtime & Studio tự tạo bộ bài: sắp ra mắt.
      </p>
    </div>

    <!-- Vùng thao tác 1/3 dưới -->
    <div class="space-y-2.5 pt-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      <ClientOnly>
        <NuxtLink
          v-if="gameStore.isPlaying"
          to="/play/local"
          class="flex min-h-14 w-full items-center justify-center rounded-2xl border border-cyan-400/50 bg-cyan-500/15 text-base font-extrabold text-cyan-100 transition active:translate-y-0.5"
        >
          ▶ Chơi tiếp ván đang dở
        </NuxtLink>
      </ClientOnly>
      <NuxtLink
        to="/setup"
        class="flex min-h-14 w-full items-center justify-center rounded-2xl bg-gradient-to-r from-cyan-400 to-pink-500 text-lg font-black text-zinc-950 shadow-lg shadow-pink-500/20 transition active:translate-y-0.5"
      >
        🃏 Chơi 1 máy
      </NuxtLink>
    </div>
  </section>
</template>
