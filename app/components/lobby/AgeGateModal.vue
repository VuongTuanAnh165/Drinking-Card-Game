<template>
  <UModal
    :open="open"
    title="Xác nhận Độ tuổi 18+"
    description="Chế độ Táo Bạo Tinh Tế (Spicy 18+) dành riêng cho bàn tiệc người trưởng thành."
    :dismissible="false"
    @update:open="(val: boolean) => !val && emit('cancel')"
  >
    <template #body>
      <div class="space-y-3 text-sm text-zinc-200">
        <div class="rounded-2xl border border-rose-500/35 bg-rose-500/10 p-4">
          <p class="font-bold text-rose-200">
            🌶️ Nội dung Spicy 18+ có gì?
          </p>
          <p class="mt-1 leading-relaxed text-zinc-300">
            Khai thác chuyện tình trường, gu bí mật, những câu hỏi đỏ mặt và thử thách skinship lịch sự (nhìn mắt, hôn má/tay, thì thầm).
          </p>
          <p class="mt-2 text-xs font-semibold text-amber-300">
            * Cam kết văn minh: Tuyệt đối không thô tục, không nội dung tình dục.
          </p>
        </div>
        <p class="text-xs text-zinc-400">
          Bằng cách tiếp tục, bạn xác nhận toàn bộ thành viên trên bàn đều từ 18 tuổi trở lên và đồng thuận vui chơi.
        </p>
      </div>
    </template>

    <template #footer>
      <div class="flex w-full gap-2.5">
        <button
          type="button"
          class="min-h-12 flex-1 rounded-xl border border-white/15 bg-white/5 px-4 text-sm font-bold text-zinc-300 transition active:translate-y-0.5 hover:bg-white/10"
          @click="emit('cancel')"
        >
          Quay lại
        </button>
        <button
          type="button"
          class="min-h-12 flex-1 rounded-xl bg-rose-600 px-4 text-sm font-extrabold text-white transition active:translate-y-0.5 hover:bg-rose-500"
          @click="emit('confirm')"
        >
          Tôi đã đủ 18+
        </button>
      </div>
    </template>
  </UModal>
</template>

<script setup lang="ts">
defineProps<{
  open: boolean
}>()

const emit = defineEmits<{
  confirm: []
  cancel: []
}>()
</script>
