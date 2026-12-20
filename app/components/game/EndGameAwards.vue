<template>
  <div class="mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 py-6 pb-10">
    <div class="text-center">
      <span class="inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-500/15 px-3.5 py-1 text-xs font-extrabold uppercase tracking-widest text-amber-300">
        🏆 BẢNG PHONG THẦN · LẬT KÈO
      </span>
      <h1 class="mt-3 text-3xl font-black tracking-tight text-white sm:text-4xl">
        Tổng Kết Bàn Tiệc
      </h1>
      <p class="mt-1 text-sm text-zinc-400">
        Xuất ngay ảnh dọc 9:16 để flex nhẹ lên Story cùng hội bạn!
      </p>
    </div>

    <!-- Lượt cuối kết thúc ván nên không qua màn chuyền máy: hiện lại hình phạt chốt sau cùng -->
    <div
      v-if="finalNotice && finalNotice.lines.length > 0"
      class="space-y-1 rounded-2xl border border-amber-400/35 bg-amber-500/10 p-3 text-xs text-amber-100"
    >
      <p class="font-extrabold uppercase tracking-wider text-amber-300">Phạt chốt hạ cuối ván</p>
      <p v-for="line in finalNotice.lines" :key="`${line.uid}-${line.isLinked}`">
        <span class="font-bold">{{ line.avatar }} {{ line.name }}</span>
        <span v-if="line.isLinked" class="font-bold text-pink-200"> (🔗 Cạ cứng kéo theo)</span>:
        {{ line.icon }} {{ line.text }}
      </p>
    </div>

    <!-- Danh hiệu nổi bật -->
    <div v-if="awards.length > 0" class="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <div
        v-for="award in awards"
        :key="`${award.id}-${award.player.id}`"
        class="rounded-2xl border border-white/15 bg-zinc-900/90 p-4 shadow-lg"
      >
        <div class="flex items-start justify-between gap-2">
          <span class="text-2xl">{{ award.emoji }}</span>
          <span class="rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 text-[11px] font-bold text-cyan-300">
            {{ award.metricLabel }}
          </span>
        </div>
        <p class="mt-2 text-xs font-extrabold uppercase tracking-wider text-amber-300">
          {{ award.title }}
        </p>
        <p class="mt-1 text-lg font-black text-white">
          {{ award.player.avatar }} {{ award.player.name }}
        </p>
        <p class="mt-0.5 text-xs text-zinc-400">
          {{ award.subtitle }}
        </p>
      </div>
    </div>

    <p
      v-else
      class="rounded-2xl border border-dashed border-white/15 p-5 text-center text-sm text-zinc-400"
    >
      Ván này kết thúc quá nhanh nên chưa đủ dữ kiện phong thần. Làm ván nữa cho nóng nào!
    </p>

    <!-- Bảng điểm tất cả người chơi -->
    <div class="rounded-2xl border border-white/10 bg-zinc-900/75 p-4">
      <p class="mb-3 text-xs font-extrabold uppercase tracking-wider text-zinc-400">
        Thống kê chi tiết cả bàn
      </p>
      <div class="space-y-2">
        <div
          v-for="player in players"
          :key="player.id"
          class="flex items-center justify-between rounded-xl border border-white/5 bg-black/30 px-3 py-2 text-sm"
        >
          <div class="flex items-center gap-2">
            <span class="text-xl">{{ player.avatar }}</span>
            <span class="font-bold text-white">{{ player.name }}</span>
            <span v-if="player.status === 'quit'" class="text-[11px] text-rose-400">(Đã rút)</span>
          </div>
          <div class="flex items-center gap-3 text-xs font-bold">
            <span class="text-amber-300">🍻 {{ player.stats.penaltiesTaken }}</span>
            <span class="text-emerald-300">✓ {{ player.stats.tasksCompleted }}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- Trạng thái lỗi export -->
    <p v-if="exportError" class="rounded-xl border border-rose-500/40 bg-rose-500/15 p-3 text-center text-xs font-semibold text-rose-200">
      {{ exportError }}
    </p>

    <!-- Zalo/Messenger in-app browsers ignore downloads: show the image to long-press save instead -->
    <div
      v-if="storyPreviewUrl"
      class="fixed inset-0 z-50 flex flex-col items-center justify-center gap-3 bg-black/90 p-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))]"
      role="dialog"
      aria-label="Ảnh Story Bảng Phong Thần"
    >
      <p class="text-center text-sm font-bold text-white">📲 Nhấn giữ ảnh để lưu hoặc chia sẻ</p>
      <img :src="storyPreviewUrl" alt="Ảnh Story Bảng Phong Thần" class="max-h-[75dvh] w-auto rounded-2xl shadow-2xl" />
      <button
        type="button"
        class="min-h-12 rounded-2xl border border-white/20 bg-white/10 px-6 text-sm font-extrabold text-white"
        @click="storyPreviewUrl = ''"
      >
        Đóng
      </button>
    </div>

    <!-- Cụm nút hành động -->
    <div v-if="!viewOnly" class="safe-bottom grid grid-cols-1 gap-2.5 sm:grid-cols-3">
      <button
        type="button"
        class="min-h-13 rounded-2xl bg-gradient-to-r from-cyan-400 to-pink-500 px-4 text-sm font-black text-zinc-950 shadow-lg transition active:translate-y-0.5 disabled:opacity-50"
        :disabled="isExporting"
        @click="exportStoryImage"
      >
        {{ isExporting ? 'Đang tạo ảnh...' : '📸 Lưu / Share Story 9:16' }}
      </button>

      <button
        type="button"
        class="min-h-13 rounded-2xl border border-white/20 bg-white/10 px-4 text-sm font-extrabold text-white transition active:translate-y-0.5 hover:bg-white/15"
        @click="emit('playAgain')"
      >
        🔄 Chơi lại ván mới
      </button>

      <button
        type="button"
        class="min-h-13 rounded-2xl border border-white/15 bg-zinc-900 px-4 text-sm font-bold text-zinc-300 transition active:translate-y-0.5 hover:text-white"
        @click="emit('goHome')"
      >
        🏠 Về trang chủ
      </button>
    </div>

    <!-- Thẻ ẩn chuẩn tỷ lệ 9:16 (540x960 @2x = 1080x1920) để modern-screenshot render sắc nét -->
    <div class="pointer-events-none fixed -left-[9999px] top-0 overflow-hidden">
      <div
        ref="storyCardRef"
        class="flex h-[960px] w-[540px] flex-col justify-between p-10 text-white"
        style="
          background:
            radial-gradient(circle at 20% 15%, rgba(6, 182, 212, 0.35), transparent 50%),
            radial-gradient(circle at 85% 85%, rgba(236, 72, 153, 0.35), transparent 50%),
            #09090b;
        "
      >
        <div>
          <div class="flex items-center justify-between">
            <span class="rounded-full border border-cyan-400/40 bg-cyan-500/15 px-4 py-1.5 text-sm font-black tracking-widest text-cyan-300">
              LẬT KÈO
            </span>
            <span class="text-sm font-bold text-zinc-400">
              {{ players.length }} người chơi
            </span>
          </div>
          <h2 class="mt-6 text-5xl font-black leading-tight tracking-tight">
            BẢNG PHONG THẦN
          </h2>
          <p class="mt-2 text-lg font-semibold text-pink-300">
            Lật bài là tới — Không lối thoát!
          </p>
        </div>

        <div class="space-y-3">
          <div
            v-for="award in storyAwards"
            :key="`story-${award.id}-${award.player.id}`"
            class="rounded-3xl border border-white/15 bg-white/5 px-5 py-3.5"
          >
            <div class="flex items-center justify-between">
              <span class="text-sm font-extrabold uppercase tracking-wider text-amber-300">
                {{ award.emoji }} {{ award.title }}
              </span>
              <span class="text-sm font-bold text-cyan-300">{{ award.metricLabel }}</span>
            </div>
            <p class="mt-2 text-2xl font-black">
              {{ award.player.avatar }} {{ award.player.name }}
            </p>
          </div>
        </div>

        <div class="rounded-2xl border border-white/10 bg-black/40 px-5 py-4 text-center">
          <p class="text-sm font-bold text-zinc-300">
            Chơi miễn phí không cần đăng nhập tại LẬT KÈO
          </p>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { domToPng } from 'modern-screenshot'
import { computed, ref } from 'vue'
import type { EndGameAward } from '~/composables/useGameEngine'
import type { PendingPenaltyNotice } from '~/stores/gameStore'
import type { Player } from '~~/shared/types/game'

const props = defineProps<{
  awards: readonly EndGameAward[]
  players: readonly Player[]
  finalNotice?: PendingPenaltyNotice | null
  /** TV / livestream screen: nobody taps it, so the action buttons are hidden. */
  viewOnly?: boolean
}>()

// 960px-tall story fits 5 award rows; extra quitters stay in the on-screen list
const storyAwards = computed(() => props.awards.slice(0, 5))

const emit = defineEmits<{
  playAgain: []
  goHome: []
}>()

const storyCardRef = ref<HTMLElement | null>(null)
const isExporting = ref(false)
const exportError = ref('')
const storyPreviewUrl = ref('')

async function exportStoryImage() {
  if (!storyCardRef.value || isExporting.value) return
  isExporting.value = true
  exportError.value = ''

  try {
    const dataUrl = await domToPng(storyCardRef.value, {
      scale: 2,
      width: 540,
      height: 960,
    })

    const blob = await (await fetch(dataUrl)).blob()
    const fileName = `lat-keo-story-${Date.now()}.png`
    const file = new File([blob], fileName, { type: 'image/png' })

    if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({
          title: 'Bảng Phong Thần LẬT KÈO',
          text: 'Tổng kết ván LẬT KÈO cực cháy cùng hội bạn!',
          files: [file],
        })
        return
      } catch (shareErr) {
        if (shareErr instanceof Error && shareErr.name === 'AbortError') return
        // Share sheet refused (e.g. gesture expired while rendering): fall back to download
      }
    }

    if (isInAppBrowser()) {
      storyPreviewUrl.value = dataUrl
      return
    }

    const link = document.createElement('a')
    link.href = dataUrl
    link.download = fileName
    document.body.appendChild(link)
    link.click()
    link.remove()
  } catch {
    exportError.value = 'Không thể xuất ảnh trên trình duyệt này. Bạn hãy chụp màn hình trực tiếp nhé!'
  } finally {
    isExporting.value = false
  }
}
</script>
