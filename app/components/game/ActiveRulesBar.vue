<template>
  <div
    v-if="activeRules.length > 0 || linkedPairs.length > 0"
    class="flex flex-col gap-1.5"
  >
    <div class="flex flex-wrap items-center gap-1.5">
      <button
        v-for="rule in activeRules"
        :key="rule.id"
        type="button"
        class="inline-flex min-h-12 items-center gap-1.5 rounded-full border border-violet-400/45 bg-violet-500/15 px-3 py-1 text-xs font-bold text-violet-100 transition hover:bg-violet-500/25"
        @click="selectedRule = selectedRule?.id === rule.id ? null : rule"
      >
        <span>{{ ruleIcon(rule) }} {{ rule.title }}</span>
        <span class="rounded-full bg-black/40 px-1.5 py-0.5 text-[10px] text-violet-300">
          {{ rule.remainingTurns }} lượt
        </span>
      </button>

      <div
        v-for="pair in linkedPairs"
        :key="pair.id"
        class="inline-flex min-h-12 items-center gap-1.5 rounded-full border border-pink-400/45 bg-pink-500/15 px-3 py-1 text-xs font-bold text-pink-100"
      >
        <span>🔗 {{ playerName(pair.playerIds[0]) }} ↔ {{ playerName(pair.playerIds[1]) }}</span>
        <span class="rounded-full bg-black/40 px-1.5 py-0.5 text-[10px] text-pink-300">
          {{ pair.remainingTurns }} lượt
        </span>
      </div>
    </div>

    <div
      v-if="selectedRule"
      class="flex items-start justify-between gap-2 rounded-xl border border-violet-400/40 bg-zinc-900/95 p-2.5 text-xs text-zinc-200"
    >
      <div>
        <p class="font-extrabold text-violet-200">
          {{ ruleIcon(selectedRule) }} {{ selectedRule.title }}
          <span v-if="selectedRule.authorName" class="font-normal text-zinc-400">
            (bởi {{ selectedRule.authorName }})
          </span>
        </p>
        <p class="mt-0.5 leading-relaxed">{{ selectedRule.text }}</p>
      </div>
      <button
        type="button"
        class="min-h-12 shrink-0 rounded-lg px-3 text-xs text-zinc-400 hover:bg-white/10"
        @click="selectedRule = null"
      >
        Đóng
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import type { ActiveRule, LinkedPair, Player } from '~~/shared/types/game'

const props = defineProps<{
  activeRules: readonly ActiveRule[]
  linkedPairs: readonly LinkedPair[]
  playersMap: Record<string, Player>
}>()

const selectedRule = ref<ActiveRule | null>(null)

// King's Cup Q/J rules carry the card id prefix from buildKingsCupDeck
function ruleIcon(rule: ActiveRule) {
  if (rule.cardId.startsWith('kc-Q')) return '❓'
  if (rule.cardId.startsWith('kc-J')) return '👑'
  return '📜'
}

function playerName(uid: string) {
  return props.playersMap[uid]?.name ?? 'Người chơi'
}
</script>
