<template>
  <div class="space-y-3">
    <fieldset>
      <legend class="text-xs font-bold text-zinc-300">🎭 Tâm trạng tối nay (tùy chọn, tối đa {{ MAX_TAGS }}){{ tagsNote }}</legend>
      <div class="mt-1.5 flex flex-wrap gap-2">
        <button
          v-for="tag in PERSONA_PRESETS"
          :key="tag"
          type="button"
          class="min-h-12 rounded-full border px-3 text-xs font-bold transition active:translate-y-0.5 disabled:opacity-40"
          :class="tags.includes(tag) ? 'border-violet-400 bg-violet-500/25 text-violet-100' : 'border-white/15 bg-white/5 text-zinc-300'"
          :aria-pressed="tags.includes(tag)"
          :disabled="!tags.includes(tag) && tags.length >= MAX_TAGS"
          @click="toggle(tag)"
        >
          {{ tag }}
        </button>
      </div>
    </fieldset>

    <div>
      <label :for="noteId" class="text-xs font-bold text-zinc-300">{{ noteLabel }}</label>
      <textarea
        :id="noteId"
        v-model="note"
        rows="2"
        maxlength="160"
        :aria-describedby="`${noteId}-hint`"
        :placeholder="notePlaceholder"
        class="mt-1.5 w-full rounded-xl border border-white/15 bg-black/40 p-3 text-base text-white placeholder:text-zinc-500 outline-none focus:border-violet-400"
      />
      <p :id="`${noteId}-hint`" class="mt-1 text-xs leading-relaxed text-zinc-400">{{ noteHint }}</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useId } from 'vue'
import { PERSONA_PRESETS } from '~~/shared/types/game'

defineProps<{ noteLabel: string; notePlaceholder: string; noteHint: string; tagsNote?: string }>()
const tags = defineModel<string[]>('tags', { required: true })
const note = defineModel<string>('note', { required: true })

const MAX_TAGS = 3
const noteId = useId()

function toggle(tag: string) {
  tags.value = tags.value.includes(tag) ? tags.value.filter((t) => t !== tag) : [...tags.value, tag]
}
</script>
