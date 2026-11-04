<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import { ChevronLeft, ChevronRight, Pause, Play, SkipBack, SkipForward } from "lucide-vue-next";
import { PLAYBACK_SPEEDS, type SpeedId } from "../store/useAppStore";
import { useHollowHeapStore } from "./useHollowHeapStore";

const store = useHollowHeapStore();
const speedId = ref<SpeedId>("normal");
const total = computed(() => store.frames.length);
const atStart = computed(() => store.frameIndex <= 0);
const atEnd = computed(() => total.value === 0 || store.frameIndex >= total.value - 1);
const label = computed(() => (total.value === 0 ? "Step 0 / 0" : `Step ${store.frameIndex + 1} / ${total.value}`));

watch(
  () => [store.playing, speedId.value] as const,
  ([playing, speed], _previous, onCleanup) => {
    if (!playing) {
      return;
    }
    const chosen = PLAYBACK_SPEEDS.find((item) => item.id === speed) ?? PLAYBACK_SPEEDS[1];
    const intervalMs = chosen?.intervalMs ?? 800;
    const timer = window.setInterval(() => {
      if (store.frameIndex >= store.frames.length - 1) {
        store.pause();
        return;
      }
      store.showFrame(store.frameIndex + 1);
    }, intervalMs);
    onCleanup(() => window.clearInterval(timer));
  },
  { immediate: true },
);

function onKey(event: KeyboardEvent) {
  const target = event.target;
  if (target instanceof HTMLElement && target.closest("input, select, textarea, button, a") !== null) {
    return;
  }
  if (event.key === "ArrowLeft") {
    event.preventDefault();
    store.setFrame(store.frameIndex - 1);
  } else if (event.key === "ArrowRight") {
    event.preventDefault();
    store.setFrame(store.frameIndex + 1);
  } else if (event.key === "Home") {
    event.preventDefault();
    store.setFrame(0);
  } else if (event.key === "End") {
    event.preventDefault();
    store.setFrame(store.frames.length - 1);
  } else if (event.key === " ") {
    event.preventDefault();
    store.togglePlay();
  }
}

function onScrub(event: Event) {
  const target = event.target;
  if (target instanceof HTMLInputElement) {
    store.setFrame(Number(target.value));
  }
}

onMounted(() => window.addEventListener("keydown", onKey));
onUnmounted(() => window.removeEventListener("keydown", onKey));
</script>

<template>
  <div class="mb-3 flex flex-wrap items-center gap-2 border-b border-[var(--app-line)] pb-3">
    <button
      type="button"
      aria-label="First step"
      :disabled="atStart"
      class="inline-flex h-9 w-9 items-center justify-center rounded-md border border-[var(--app-line)] bg-[var(--app-surface)] disabled:opacity-40"
      @click="store.setFrame(0)"
    >
      <SkipBack aria-hidden="true" :size="16" />
    </button>
    <button
      type="button"
      aria-label="Previous step"
      :disabled="atStart"
      class="inline-flex h-9 w-9 items-center justify-center rounded-md border border-[var(--app-line)] bg-[var(--app-surface)] disabled:opacity-40"
      @click="store.setFrame(store.frameIndex - 1)"
    >
      <ChevronLeft aria-hidden="true" :size="18" />
    </button>
    <button
      type="button"
      :aria-label="store.playing ? 'Pause' : 'Play'"
      class="inline-flex h-9 w-9 items-center justify-center rounded-md border border-[var(--app-line)] bg-[var(--app-surface)] disabled:opacity-40"
      @click="store.togglePlay"
    >
      <Pause v-if="store.playing" aria-hidden="true" :size="16" />
      <Play v-else aria-hidden="true" :size="16" />
    </button>
    <button
      type="button"
      aria-label="Next step"
      :disabled="atEnd"
      class="inline-flex h-9 w-9 items-center justify-center rounded-md border border-[var(--app-line)] bg-[var(--app-surface)] disabled:opacity-40"
      @click="store.setFrame(store.frameIndex + 1)"
    >
      <ChevronRight aria-hidden="true" :size="18" />
    </button>
    <button
      type="button"
      aria-label="Last step"
      :disabled="atEnd"
      class="inline-flex h-9 w-9 items-center justify-center rounded-md border border-[var(--app-line)] bg-[var(--app-surface)] disabled:opacity-40"
      @click="store.setFrame(total - 1)"
    >
      <SkipForward aria-hidden="true" :size="16" />
    </button>
    <p class="w-24 text-center text-sm tabular-nums" aria-live="polite">{{ label }}</p>
    <input
      class="scrubber min-w-32 flex-1"
      type="range"
      :min="0"
      :max="Math.max(total - 1, 0)"
      :value="store.frameIndex"
      aria-label="Current step"
      :aria-valuemin="1"
      :aria-valuemax="Math.max(total, 1)"
      :aria-valuenow="store.frameIndex + 1"
      :aria-valuetext="label"
      @input="onScrub"
    />
    <div class="flex items-center gap-1" role="group" aria-label="Playback speed">
      <button
        v-for="speed in PLAYBACK_SPEEDS"
        :key="speed.id"
        type="button"
        :aria-pressed="speed.id === speedId"
        class="h-8 rounded-md border border-[var(--app-line)] px-2 text-xs"
        :style="{
          background: speed.id === speedId ? 'var(--app-accent-soft)' : 'var(--app-surface)',
        }"
        @click="speedId = speed.id"
      >
        {{ speed.label }}
      </button>
    </div>
  </div>
</template>
