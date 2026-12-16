<script setup lang="ts">
import { computed } from "vue";
import { Magnet, Waypoints } from "lucide-vue-next";
import { useAppStore } from "../store/useAppStore";
import type { GraphRendererProps } from "./types";
import SvgRenderer from "./svg/SvgRenderer.vue";

const props = defineProps<GraphRendererProps & { arranging: boolean }>();
const store = useAppStore();
const hasResidual = computed(() => props.view.residual !== undefined);

const emit = defineEmits<{
  arrange: [];
  stopArrange: [];
}>();

const canArrange = computed(() => props.graph.nodes.length > 0);
</script>

<template>
  <div class="flex h-full min-h-0 flex-col">
    <div class="flex shrink-0 items-center gap-3 border-b border-[var(--app-line)] px-3 py-2">
      <button
        type="button"
        :aria-pressed="arranging"
        :disabled="!canArrange"
        class="inline-flex h-8 items-center gap-1.5 rounded-md border border-[var(--app-line)] px-2.5 text-xs disabled:opacity-40"
        :style="{ background: arranging ? 'var(--app-accent-soft)' : 'var(--app-surface)' }"
        @click="arranging ? emit('stopArrange') : emit('arrange')"
      >
        <Magnet aria-hidden="true" :size="14" />
        {{ arranging ? "Stop" : "Arrange" }}
      </button>
      <button
        v-if="hasResidual"
        type="button"
        :aria-pressed="store.showResidual"
        class="inline-flex h-8 items-center gap-1.5 rounded-md border border-[var(--app-line)] px-2.5 text-xs"
        :style="{ background: store.showResidual ? 'var(--app-accent-soft)' : 'var(--app-surface)' }"
        @click="store.toggleResidual"
      >
        <Waypoints aria-hidden="true" :size="14" />
        {{ store.showResidual ? "Residual network G_f" : "Flow" }}
      </button>
      <span v-if="hasResidual" class="text-xs text-[var(--app-muted)]">
        {{
          store.showResidual
            ? "Labels are residual capacities, or cost|capacity with costs. Dashed arcs are backward arcs, which undo flow."
            : "Labels are f/c, or cost|f|c when edges have costs."
        }}
      </span>
    </div>
    <div class="min-h-0 flex-1">
      <SvgRenderer
        :graph="graph"
        :view="view"
        :needs-source="needsSource"
        :fit-token="fitToken"
        :arranging="arranging"
      />
    </div>
  </div>
</template>
