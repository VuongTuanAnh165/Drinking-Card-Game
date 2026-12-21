<script setup lang="ts">
import type { AmbientTheme } from '~/components/ui/AmbientBackground.vue'
import { useGameStore } from '~/stores/gameStore'
import { normalizeRoomCodeInput } from '~/utils/roomTurn'

usePageSeo({ title: 'LẬT KÈO — Lật bài là tới, Không lối thoát!', description: SITE_DESCRIPTION })

const gameStore = useGameStore()
const theme = useState<AmbientTheme>('latkeo-theme', () => 'party')
theme.value = 'party'

const router = useRouter()
const roomCode = ref('')
const isJoinOpen = ref(false)

function onCodeInput(event: Event) {
  const input = event.target as HTMLInputElement
  roomCode.value = normalizeRoomCodeInput(input.value)
  input.value = roomCode.value
}

function joinRoom() {
  if (roomCode.value.length === 6) void router.push(`/room/${roomCode.value}`)
}

const FEATURES = [
  { icon: '🃏', title: '340+ lá độc bản', text: '4 cấp độ từ Làm quen tới 18+ tinh tế.', tone: 'text-cyan-300' },
  { icon: '🏆', title: "King's Cup 52 lá", text: 'Luật 13 lá chuẩn VN, nổ Cốc Vua lá K thứ 4.', tone: 'text-amber-300' },
  { icon: '🥤', title: 'Không cồn vẫn vui', text: 'Mỗi người tự chọn hình phạt riêng.', tone: 'text-emerald-300' },
  { icon: '📴', title: 'Chơi offline', text: 'Chuyền máy, không cần mạng, không đăng ký.', tone: 'text-pink-300' },
]
</script>

<template>
  <section class="mx-auto flex w-full max-w-md flex-1 flex-col px-5 pt-[max(2.5rem,env(safe-area-inset-top))]">
    <div class="flex flex-1 flex-col items-center justify-center text-center">
      <img
        src="/icon.svg"
        alt=""
        aria-hidden="true"
        width="112"
        height="112"
        class="hero-logo mb-4 size-28 rounded-[1.75rem]"
      >

      <div
        class="mb-3 inline-flex items-center gap-2 rounded-full border border-pink-500/35 bg-pink-500/10 px-3.5 py-1 text-xs font-semibold uppercase tracking-wider text-pink-300"
      >
        Web game bàn tiệc tiếng Việt
      </div>

      <!-- py + leading rộng: bg-clip-text chỉ tô trong hộp chữ, dấu mũ/dấu nặng của "Ậ" nằm ngoài sẽ bị trong suốt -->
      <h1
        class="bg-gradient-to-r from-cyan-300 via-white to-pink-400 bg-clip-text py-[0.2em] text-6xl leading-[1.15] font-black tracking-normal text-transparent drop-shadow-[0_0_24px_rgba(236,72,153,0.35)]"
      >
        LẬT KÈO
      </h1>
      <p class="mt-1 text-lg font-semibold text-zinc-200">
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

      <NuxtLink
        to="/studio"
        class="mt-5 inline-flex min-h-12 items-center rounded-2xl border border-fuchsia-400/40 bg-fuchsia-500/10 px-4 text-sm font-extrabold text-fuchsia-100 transition active:translate-y-0.5"
      >
        🎨 Studio tự chế bộ bài
      </NuxtLink>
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
      <div class="grid grid-cols-2 gap-2.5">
        <NuxtLink
          to="/setup?mode=room"
          class="flex min-h-14 items-center justify-center rounded-2xl border border-pink-400/50 bg-pink-500/15 px-2 text-sm font-extrabold text-pink-100 transition active:translate-y-0.5"
        >
          📡 Tạo phòng nhiều máy
        </NuxtLink>
        <button
          type="button"
          class="min-h-14 rounded-2xl border border-white/15 bg-zinc-900/80 px-2 text-sm font-extrabold text-zinc-100 transition active:translate-y-0.5"
          :aria-expanded="isJoinOpen"
          @click="isJoinOpen = !isJoinOpen"
        >
          🔑 Vào phòng bằng mã
        </button>
      </div>
      <form v-if="isJoinOpen" class="flex gap-2" @submit.prevent="joinRoom">
        <input
          :value="roomCode"
          type="text"
          inputmode="text"
          autocapitalize="characters"
          autocomplete="off"
          spellcheck="false"
          maxlength="12"
          aria-label="Mã phòng 6 ký tự"
          placeholder="Mã 6 ký tự"
          class="min-h-14 min-w-0 flex-1 rounded-2xl border border-white/15 bg-black/50 px-4 text-center text-xl font-black tracking-[0.35em] text-white uppercase outline-none focus:border-cyan-400"
          @input="onCodeInput"
        />
        <button
          type="submit"
          class="min-h-14 shrink-0 rounded-2xl bg-cyan-500 px-5 text-sm font-black text-zinc-950 transition active:translate-y-0.5 disabled:opacity-40"
          :disabled="roomCode.length !== 6"
        >
          Vào
        </button>
      </form>
    </div>
  </section>
</template>

<style scoped>
.hero-logo {
  box-shadow: 0 0 48px rgba(236, 72, 153, 0.25), 0 0 32px rgba(34, 211, 238, 0.18);
  animation: hero-float 4.5s ease-in-out infinite;
}
@keyframes hero-float {
  0%, 100% { transform: translateY(0) rotate(-2deg); }
  50% { transform: translateY(-8px) rotate(2deg); }
}
@media (prefers-reduced-motion: reduce) {
  .hero-logo { animation: none; }
}
</style>
