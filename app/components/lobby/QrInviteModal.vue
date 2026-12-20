<template>
  <UModal
    :open="open"
    title="📲 Mời bạn vào phòng"
    description="Quét QR hoặc nhập mã 6 ký tự ở trang chủ LẬT KÈO."
    @update:open="(val: boolean) => emit('update:open', val)"
  >
    <template #body>
      <div class="flex flex-col items-center gap-4 text-center">
        <p class="font-mono text-5xl font-black tracking-[0.25em] text-white tabular-nums" aria-label="Mã phòng">
          {{ code }}
        </p>

        <div class="flex h-56 w-56 items-center justify-center rounded-2xl bg-white p-3">
          <img v-if="qrDataUrl" :src="qrDataUrl" :alt="`QR vào phòng ${code}`" class="h-full w-full" />
          <span v-else class="text-xs font-semibold text-zinc-500">{{ qrError || 'Đang vẽ QR...' }}</span>
        </div>

        <p class="w-full truncate rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-xs text-zinc-300">
          {{ roomUrl }}
        </p>

        <div class="grid w-full grid-cols-2 gap-2">
          <button
            type="button"
            class="min-h-12 rounded-xl border border-white/15 bg-white/5 text-sm font-extrabold text-zinc-100 transition active:translate-y-0.5"
            @click="copyLink"
          >
            {{ copied ? '✓ Đã chép' : '📋 Sao chép link' }}
          </button>
          <button
            type="button"
            class="min-h-12 rounded-xl bg-gradient-to-r from-cyan-400 to-pink-500 text-sm font-black text-zinc-950 transition active:translate-y-0.5"
            @click="shareLink"
          >
            📤 Gửi qua Zalo...
          </button>
        </div>

        <div class="w-full rounded-2xl border border-violet-400/30 bg-violet-500/10 p-3 text-left">
          <p class="text-xs font-extrabold text-violet-200">📺 Chiếu lên TV / Livestream</p>
          <p class="mt-0.5 truncate font-mono text-[11px] text-zinc-300">{{ screenUrl }}</p>
          <div class="mt-2 grid grid-cols-2 gap-2">
            <button
              type="button"
              class="min-h-12 rounded-xl border border-white/15 bg-white/5 text-xs font-extrabold text-zinc-100 transition active:translate-y-0.5"
              @click="copyScreenLink"
            >
              {{ screenCopied ? '✓ Đã chép' : '📋 Chép link TV' }}
            </button>
            <a
              :href="screenUrl"
              target="_blank"
              rel="noopener"
              class="flex min-h-12 items-center justify-center rounded-xl bg-violet-500 text-xs font-black text-white transition active:translate-y-0.5"
            >
              ↗ Mở màn chiếu
            </a>
          </div>
        </div>
      </div>
    </template>
  </UModal>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'

const props = defineProps<{ open: boolean; code: string }>()
const emit = defineEmits<{ 'update:open': [value: boolean] }>()

const toast = useToast()
const siteUrl = useRuntimeConfig().public.siteUrl
const qrDataUrl = ref('')
const qrError = ref('')
const copied = ref(false)

// The origin the guests actually reached (LAN IP, preview deploy...) beats a possibly stale NUXT_PUBLIC_SITE_URL
const origin = computed(() => (import.meta.client ? window.location.origin : siteUrl))
const roomUrl = computed(() => `${origin.value}/room/${props.code}`)
const screenUrl = computed(() => `${origin.value}/screen/${props.code}`)
const screenCopied = ref(false)

watch(
  () => [props.open, roomUrl.value] as const,
  async ([isOpen, url]) => {
    if (!isOpen || qrDataUrl.value) return
    try {
      // Drawn on-device by the bundled `qrcode` package: no CDN, works offline on the LAN
      const { toDataURL } = await import('qrcode')
      qrDataUrl.value = await toDataURL(url, { margin: 1, width: 448, errorCorrectionLevel: 'M' })
    } catch {
      qrError.value = 'Không vẽ được QR, gửi mã hoặc link giúp mình nhé.'
    }
  },
  { immediate: true },
)

async function copyText(text: string, flag: typeof copied) {
  try {
    await navigator.clipboard.writeText(text)
    flag.value = true
    setTimeout(() => {
      flag.value = false
    }, 1800)
  } catch {
    toast.add({ title: 'Không sao chép được, đọc mã phòng cho bạn bè nhé.', color: 'warning' })
  }
}

const copyLink = () => copyText(roomUrl.value, copied)
const copyScreenLink = () => copyText(screenUrl.value, screenCopied)

async function shareLink() {
  if (typeof navigator.share !== 'function') {
    await copyLink()
    return
  }
  try {
    await navigator.share({ title: 'LẬT KÈO', text: `Vào bàn LẬT KÈO với mình! Mã phòng ${props.code}`, url: roomUrl.value })
  } catch (err) {
    // User closing the share sheet is not an error worth a fallback
    if (!(err instanceof DOMException && err.name === 'AbortError')) await copyLink()
  }
}
</script>
