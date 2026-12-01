<script setup lang="ts">
import { computed } from 'vue';
import { useSeedrStore } from '@/stores/seedr';
import type { SeedrEvent } from '@/types';
import { formatTime } from '@/utils/format';
import { SEVERITY_STYLE, eventDetail, eventMeta, eventSubject, eventTracker } from './event-meta';

const props = defineProps<{ event: SeedrEvent }>();

const store = useSeedrStore();

const meta = computed(() => eventMeta(props.event.type));
const style = computed(() => SEVERITY_STYLE[meta.value.severity]);
const subject = computed(() => eventSubject(props.event));
const detail = computed(() => eventDetail(props.event));
const tracker = computed(() => eventTracker(props.event));
</script>

<template>
  <div class="group px-4 py-2.5 flex items-start gap-3 border-b border-line-subtle/50 last:border-0 hover:bg-surface-input/40 transition-colors">
    <span
      class="mt-1.5 h-1.5 w-1.5 rounded-full shrink-0"
      :class="style.dot"
    />

    <div class="min-w-0 flex-1">
      <div class="flex items-baseline gap-2 flex-wrap">
        <span class="text-sm font-medium" :class="style.text">
          {{ meta.label }}
        </span>
        <span v-if="subject" class="text-sm text-content-strong truncate max-w-full">
          {{ subject }}
        </span>
      </div>

      <p v-if="detail" class="mt-0.5 text-xs text-content-secondary break-words">
        {{ detail }}
      </p>
      <p
        v-if="tracker"
        class="mt-0.5 text-xs text-content-faint font-mono break-all"
      >{{ tracker }}</p>
    </div>

    <span class="text-xs text-content-faint font-mono shrink-0 mt-0.5 tabular-nums">
      {{ formatTime(event.time) }}
    </span>

    <button
      @click="store.dismissEvent(event.id)"
      class="shrink-0 mt-0.5 w-5 h-5 flex items-center justify-center rounded text-content-faint opacity-40 group-hover:opacity-100 focus:opacity-100 hover:text-danger-accent hover:bg-danger-strong/10 transition-all"
      title="Dismiss"
    >
      <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round">
        <path d="M18 6 6 18M6 6l12 12" />
      </svg>
    </button>
  </div>
</template>
