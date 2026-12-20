<template>
  <div>
    <!-- Mưa reaction: chỉ animate transform/opacity theo đường cong Bézier bậc 2 -->
    <div class="pointer-events-none fixed inset-0 z-40 overflow-hidden" aria-hidden="true">
      <TransitionGroup :css="false" @enter="onFlyEnter">
        <span
          v-for="item in flying"
          :key="item.id"
          class="absolute bottom-24 flex flex-col items-center opacity-0 will-change-transform"
          :style="{ left: `${item.startX}%` }"
          :data-id="item.id"
          :data-drift="item.drift"
          :data-bend="item.bend"
        >
          <span class="text-4xl drop-shadow-lg">{{ item.emoji }}</span>
          <span class="max-w-24 truncate rounded-full bg-black/60 px-2 text-[10px] font-bold text-white">
            {{ item.senderName }}
          </span>
        </span>
      </TransitionGroup>
    </div>

    <div v-if="!displayOnly" class="flex items-center justify-between gap-1 rounded-2xl border border-white/10 bg-zinc-900/80 p-1">
      <button
        v-for="emoji in EMOJIS"
        :key="emoji"
        type="button"
        class="relative flex min-h-12 min-w-12 flex-1 items-center justify-center rounded-xl text-2xl transition active:scale-90 disabled:opacity-40"
        :disabled="disabled || isCoolingDown"
        :aria-label="`Thả ${emoji}`"
        @click="onTap(emoji)"
      >
        {{ emoji }}
        <!-- Vòng đếm 1.5s: co lại bằng transform scale -->
        <span
          v-if="isCoolingDown"
          :key="cooldownKey"
          class="reaction-cooldown pointer-events-none absolute inset-1 rounded-xl border-2 border-cyan-300/70"
        />
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue'
import { REACTION_THROTTLE_MS, reactionCooldownLeft } from '~/utils/roomTurn'
import type { GameRoom } from '~~/shared/types/game'

const props = defineProps<{
  lastReaction: GameRoom['lastReaction']
  disabled: boolean
  /** TV screen: only the Bézier rain, no emoji buttons. */
  displayOnly?: boolean
}>()

const emit = defineEmits<{ send: [emoji: string] }>()

const EMOJIS = ['😂', '🔥', '👏', '😱', '🍻', '💀'] as const
const FLIGHT_MS = 2200
const MAX_FLYING = 12

interface FlyingReaction {
  id: string
  emoji: string
  senderName: string
  startX: number
  drift: number
  bend: number
}

const flying = ref<FlyingReaction[]>([])
const isCoolingDown = ref(false)
const cooldownKey = ref(0)
let lastSentAt = 0
let cooldownTimer: ReturnType<typeof setTimeout> | null = null

function onTap(emoji: string) {
  const now = Date.now()
  if (props.disabled || reactionCooldownLeft(lastSentAt, now) > 0) return
  lastSentAt = now
  isCoolingDown.value = true
  cooldownKey.value += 1
  cooldownTimer = setTimeout(() => {
    isCoolingDown.value = false
  }, REACTION_THROTTLE_MS)
  emit('send', emoji)
}

// Only reactions that arrive after mount fly: reopening the room must not replay the last one
watch(
  () => props.lastReaction?.id,
  (id) => {
    const reaction = props.lastReaction
    if (!id || !reaction) return
    flying.value = [
      ...flying.value.slice(-(MAX_FLYING - 1)),
      {
        ...reaction,
        startX: 10 + Math.random() * 70,
        drift: (Math.random() - 0.5) * 120,
        bend: (Math.random() - 0.5) * 220,
      },
    ]
  },
)

/** Samples a quadratic Bézier (start → bent control point → drifted top) into transform keyframes. */
function onFlyEnter(el: Element, done: () => void) {
  if (!(el instanceof HTMLElement)) return done()
  const drift = Number(el.dataset.drift ?? 0)
  const bend = Number(el.dataset.bend ?? 0)
  const height = window.innerHeight * 0.6
  const frames: Keyframe[] = []
  for (let i = 0; i <= 10; i++) {
    const t = i / 10
    const x = 2 * (1 - t) * t * bend + t * t * drift
    const y = -(2 * (1 - t) * t * (height / 2) + t * t * height)
    frames.push({
      transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${(0.6 + 0.6 * Math.sin(Math.PI * Math.min(t * 1.5, 1) * 0.5)).toFixed(2)})`,
      opacity: t < 0.1 ? t * 10 : t > 0.75 ? (1 - t) * 4 : 1,
    })
  }
  const animation = el.animate(frames, { duration: FLIGHT_MS, easing: 'ease-out', fill: 'forwards' })
  animation.onfinish = () => {
    done()
    flying.value = flying.value.filter((item) => item.id !== el.getAttribute('data-id'))
  }
}

onBeforeUnmount(() => {
  if (cooldownTimer) clearTimeout(cooldownTimer)
})
</script>

<style scoped>
.reaction-cooldown {
  animation: reaction-cooldown 1.5s linear forwards;
}

@keyframes reaction-cooldown {
  from {
    transform: scale(1);
    opacity: 1;
  }
  to {
    transform: scale(0.2);
    opacity: 0;
  }
}
</style>
