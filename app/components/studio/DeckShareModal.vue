<template>
  <UModal
    :open="open"
    title="🔗 Chia sẻ bộ bài"
    description="Gửi mã, link hoặc QR vào nhóm Zalo: bạn bè bấm là bộ bài tự về máy họ."
    :dismissible="!isProcessing"
    @update:open="(val: boolean) => emit('update:open', val)"
  >
    <template #body>
      <div class="space-y-4">
        <!-- Đã có mã còn hạn -->
        <div v-if="activeCode && !wantsNewCode" class="flex flex-col items-center gap-3 text-center">
          <p class="font-mono text-5xl font-black tracking-[0.25em] text-white tabular-nums" aria-label="Mã chia sẻ">
            {{ activeCode }}
          </p>
          <p class="text-[11px] text-zinc-400">Mã còn hạn tới {{ expiryLabel }}</p>
          <p v-if="isChangedSinceShare" class="w-full rounded-xl border border-amber-400/40 bg-amber-500/10 p-2.5 text-xs font-semibold text-amber-200" role="status">
            ⚠️ Bộ đã thay đổi từ lần chia sẻ trước. Mã này vẫn tải về bản cũ — bấm "Tạo mã mới" bên dưới để bạn bè nhận bản mới nhất.
          </p>

          <div class="flex h-52 w-52 items-center justify-center rounded-2xl bg-white p-3">
            <img v-if="qrDataUrl" :src="qrDataUrl" :alt="`QR tải bộ bài ${activeCode}`" class="h-full w-full" />
            <span v-else class="text-xs font-semibold text-zinc-500">{{ qrError || 'Đang vẽ QR...' }}</span>
          </div>

          <p class="w-full truncate rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-xs text-zinc-300">
            {{ shareUrl }}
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

          <button
            type="button"
            class="min-h-12 w-full rounded-xl border text-xs font-bold transition active:translate-y-0.5"
            :class="isChangedSinceShare ? 'border-amber-400/60 bg-amber-500/15 text-amber-100' : 'border-white/10 text-zinc-300'"
            @click="wantsNewCode = true"
          >
            ✏️ Vừa sửa bộ bài? Tạo mã mới cho bản mới nhất
          </button>
        </div>

        <!-- Tạo mã -->
        <div v-else class="space-y-3">
          <div>
            <label for="share-author" class="text-xs font-extrabold uppercase tracking-wider text-zinc-400">Tên tác giả</label>
            <input
              id="share-author"
              v-model="authorName"
              type="text"
              maxlength="24"
              :disabled="isProcessing"
              class="mt-1.5 min-h-12 w-full rounded-2xl border border-white/15 bg-zinc-900/80 px-3 text-base text-white placeholder:text-zinc-500 focus:border-cyan-400 focus:outline-none"
              placeholder="VD: Tuấn Bàn Nhậu"
            />
          </div>

          <div>
            <div class="flex justify-between text-[11px] font-semibold">
              <span class="text-zinc-400">Dung lượng gửi lên</span>
              <span class="tabular-nums" :class="isTooBig ? 'text-rose-300' : 'text-zinc-300'">
                {{ (payloadBytes / 1024).toFixed(1) }} / 20 KB
              </span>
            </div>
            <div class="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10">
              <div
                class="h-full w-full origin-left rounded-full transition-transform"
                :class="isTooBig ? 'bg-rose-400' : 'bg-cyan-400'"
                :style="{ transform: `scaleX(${Math.min(1, payloadBytes / MAX_SHARE_BYTES)})` }"
              />
            </div>
            <p v-if="isTooBig" class="mt-1 text-[11px] font-semibold text-rose-300">
              Bộ bài quá dài để tạo mã. Rút gọn nội dung vài lá, hoặc gửi file .json bên dưới nhé.
            </p>
          </div>

          <div ref="turnstileEl" class="flex min-h-[65px] justify-center" />

          <p v-if="!online" class="text-center text-xs font-semibold text-amber-300" role="alert">
            📴 Đang mất mạng — tạm thời gửi file .json cho bạn bè nhé.
          </p>
          <p v-else-if="errorMessage" class="text-center text-xs font-semibold text-amber-300" role="alert">
            {{ errorMessage }}
          </p>

          <button
            type="button"
            class="min-h-14 w-full rounded-2xl bg-gradient-to-r from-cyan-400 to-pink-500 text-base font-black text-zinc-950 shadow-lg transition active:translate-y-0.5 disabled:opacity-40"
            :disabled="!canShare"
            @click="createShare"
          >
            {{ isProcessing ? 'Đang tạo mã...' : '🔗 Tạo Mã & Link Chia Sẻ (1 Chạm)' }}
          </button>
          <button
            v-if="activeCode"
            type="button"
            class="min-h-12 w-full rounded-xl border border-white/10 text-xs font-bold text-zinc-300"
            :disabled="isProcessing"
            @click="wantsNewCode = false"
          >
            ← Dùng lại mã cũ {{ activeCode }}
          </button>
        </div>

        <div class="rounded-2xl border border-white/10 bg-white/5 p-3">
          <p class="text-xs font-extrabold text-zinc-200">💾 Sao lưu offline</p>
          <p class="mt-0.5 text-[11px] text-zinc-400">Tải file .json về máy, gửi qua Zalo/Messenger rồi bạn bè bấm "Nhập file" trong Studio.</p>
          <button
            type="button"
            class="mt-2 min-h-12 w-full rounded-xl border border-white/15 bg-black/30 text-sm font-extrabold text-zinc-100 transition active:translate-y-0.5"
            @click="exportJson"
          >
            ⬇️ Xuất file .json
          </button>
        </div>
      </div>
    </template>
  </UModal>
</template>

<script setup lang="ts">
import { useOnline } from '@vueuse/core'
import { computed, ref, watch } from 'vue'
import { useTurnstile } from '~/composables/useTurnstile'
import { useUserLocalStore } from '~/stores/userLocalStore'
import type { CustomDeck } from '~~/shared/types/game'
import { MAX_SHARE_BYTES, SHARE_TTL_MS, buildSharedDeckDoc, deckContentHash, deckToExportJson, isShareActive, jsonByteSize } from '~~/shared/utils/deckShare'

const props = defineProps<{ open: boolean; deck: CustomDeck }>()
const emit = defineEmits<{ 'update:open': [value: boolean]; shared: [code: string, sharedAt: number, sharedHash: string] }>()

const toast = useToast()
const userStore = useUserLocalStore()
const online = useOnline()

const authorName = ref(userStore.profile.name || '')
const wantsNewCode = ref(false)
const isProcessing = ref(false)
const errorMessage = ref('')
const copied = ref(false)
const qrDataUrl = ref('')
const qrError = ref('')
const turnstileEl = ref<HTMLElement | null>(null)
const { token, reset: resetTurnstile } = useTurnstile(turnstileEl, {
  missingKeyMessage: 'Máy chủ chưa bật chia sẻ bằng mã. Gửi file .json cho bạn bè nhé!',
  onError: (message) => {
    errorMessage.value = message
  },
})

const activeCode = computed(() => (isShareActive(props.deck, Date.now()) ? props.deck.shareCode ?? '' : ''))
// Decks shared before hashes existed have no sharedHash: no warning rather than a false one
const isChangedSinceShare = computed(() => Boolean(props.deck.sharedHash) && props.deck.sharedHash !== deckContentHash(props.deck))
const expiryLabel = computed(() => new Date((props.deck.sharedAt ?? 0) + SHARE_TTL_MS).toLocaleDateString('vi-VN'))
const shareUrl = computed(() => `${import.meta.client ? window.location.origin : ''}/studio?import=${activeCode.value}`)
// Same size check as the server (the server rejects >= 20KB with 413)
const payloadBytes = computed(() =>
  jsonByteSize(
    buildSharedDeckDoc({
      code: 'AAAAAA',
      input: { ...props.deck, authorName: authorName.value.trim() || 'Ẩn danh', turnstileToken: '' },
      now: 0,
    }),
  ),
)
const isTooBig = computed(() => payloadBytes.value >= MAX_SHARE_BYTES)
const canShare = computed(
  () => online.value && !isProcessing.value && !isTooBig.value && Boolean(token.value) && authorName.value.trim().length > 0,
)

watch(
  () => props.open,
  (isOpen) => {
    if (!isOpen) return
    wantsNewCode.value = false
    errorMessage.value = ''
  },
)

watch(
  () => [props.open, activeCode.value, wantsNewCode.value] as const,
  async ([isOpen, code, wantsNew]) => {
    qrDataUrl.value = ''
    qrError.value = ''
    if (!isOpen || !code || wantsNew) return
    try {
      // Drawn on-device by the bundled `qrcode` package: no CDN
      const { toDataURL } = await import('qrcode')
      qrDataUrl.value = await toDataURL(shareUrl.value, { margin: 1, width: 416, errorCorrectionLevel: 'M' })
    } catch {
      qrError.value = 'Không vẽ được QR, gửi mã hoặc link giúp mình nhé.'
    }
  },
  { immediate: true },
)

function readServerMessage(err: unknown): string | undefined {
  if (typeof err !== 'object' || err === null || !('data' in err)) return undefined
  const body = err.data
  return typeof body === 'object' && body !== null && 'message' in body && typeof body.message === 'string' ? body.message : undefined
}

async function createShare() {
  if (!canShare.value) return
  isProcessing.value = true
  errorMessage.value = ''
  try {
    const { shareCode } = await $fetch<{ shareCode: string; shareUrl: string }>('/api/decks/share', {
      method: 'POST',
      body: {
        name: props.deck.name,
        description: props.deck.description,
        vibe: props.deck.vibe,
        authorName: authorName.value.trim(),
        cards: props.deck.cards,
        turnstileToken: token.value,
      },
    })
    if (!userStore.profile.name) userStore.updateProfile({ name: authorName.value.trim() })
    emit('shared', shareCode, Date.now(), deckContentHash(props.deck))
    useTrackEvent('share', { method: 'deck_code', content_type: 'deck', cards: props.deck.cards.length })
    wantsNewCode.value = false
    toast.add({ title: `Đã tạo mã ${shareCode}! Gửi cho bạn bè thôi.`, color: 'success' })
  } catch (err) {
    errorMessage.value = readServerMessage(err) ?? 'Mạng chập chờn, chưa tạo được mã. Thử lại hoặc gửi file .json nhé!'
  } finally {
    isProcessing.value = false
    resetTurnstile()
  }
}

async function copyLink() {
  try {
    await navigator.clipboard.writeText(shareUrl.value)
    copied.value = true
    setTimeout(() => {
      copied.value = false
    }, 1800)
  } catch {
    toast.add({ title: `Không sao chép được, đọc mã ${activeCode.value} cho bạn bè nhé.`, color: 'warning' })
  }
}

async function shareLink() {
  if (typeof navigator.share !== 'function') {
    await copyLink()
    return
  }
  try {
    await navigator.share({
      title: `Bộ bài "${props.deck.name}" — LẬT KÈO`,
      text: `Bấm link để tải bộ bài "${props.deck.name}" (${props.deck.cards.length} lá) về máy, mã ${activeCode.value}`,
      url: shareUrl.value,
    })
  } catch (err) {
    // User closing the share sheet is not an error worth a fallback
    if (!(err instanceof DOMException && err.name === 'AbortError')) await copyLink()
  }
}

function exportJson() {
  const blob = new Blob([deckToExportJson(props.deck)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const safeName = props.deck.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase()
  const a = Object.assign(document.createElement('a'), { href: url, download: `latkeo-${safeName || 'bo-bai'}.json` })
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  toast.add(
    isInAppBrowser()
      ? { title: 'Trình duyệt trong Zalo/Messenger có thể chặn tải file', description: 'Nếu không thấy file, bấm ⋯ → Mở bằng Chrome/Safari rồi xuất lại nhé.', color: 'warning' }
      : { title: 'Đã xuất file .json, xem trong mục Tải về nhé.', color: 'success' },
  )
}
</script>
