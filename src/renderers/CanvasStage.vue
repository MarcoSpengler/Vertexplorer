<script setup lang="ts">
import { computed, ref } from "vue";
import { ClipboardCopy, Eraser, Magnet, Pencil, RotateCcw, Waypoints } from "lucide-vue-next";
import type { Graph } from "../core/types";
import { useAppStore } from "../store/useAppStore";
import type { GraphRendererProps } from "./types";
import SvgRenderer from "./svg/SvgRenderer.vue";

const props = defineProps<GraphRendererProps & { arranging: boolean }>();
const store = useAppStore();
const hasResidual = computed(() => props.view.residual !== undefined && !store.editing);
const copied = ref(false);

const emit = defineEmits<{
  arrange: [];
  stopArrange: [];
}>();

const canArrange = computed(() => props.graph.nodes.length > 0);
const button =
  "inline-flex h-8 items-center gap-1.5 rounded-md border border-[var(--app-line)] bg-[var(--app-surface)] px-2.5 text-xs disabled:opacity-40";

/** The current graph as an example literal, ready to paste into samples.ts. */
function asCode(graph: Graph, source: string | undefined): string {
  const nodes = graph.nodes.map(
    (node) => `      { id: ${JSON.stringify(node.id)}, label: ${JSON.stringify(node.label)}, x: ${Math.round(node.x)}, y: ${Math.round(node.y)} },`,
  );
  const edges = graph.edges.map((edge) => {
    const numbers = `${edge.weight === undefined ? "" : `, weight: ${edge.weight}`}${edge.cost === undefined ? "" : `, cost: ${edge.cost}`}`;
    return `      { id: ${JSON.stringify(edge.id)}, source: ${JSON.stringify(edge.source)}, target: ${JSON.stringify(edge.target)}${numbers} },`;
  });
  return [
    "{",
    '  id: "my-example",',
    '  name: "My example",',
    '  description: "",',
    ...(source === undefined ? [] : [`  source: ${JSON.stringify(source)},`]),
    "  graph: {",
    `    directed: ${graph.directed},`,
    "    nodes: [",
    ...nodes,
    "    ],",
    "    edges: [",
    ...edges,
    "    ],",
    "  },",
    "},",
  ].join("\n");
}

async function copyCode() {
  await navigator.clipboard.writeText(asCode(props.graph, store.sourceId));
  copied.value = true;
  setTimeout(() => (copied.value = false), 1500);
}
</script>

<template>
  <div class="flex h-full min-h-0 flex-col">
    <div class="flex shrink-0 flex-wrap items-center gap-3 border-b border-[var(--app-line)] px-3 py-2">
      <button
        type="button"
        :aria-pressed="arranging"
        :disabled="!canArrange"
        :class="button"
        :style="{ background: arranging ? 'var(--app-accent-soft)' : undefined }"
        @click="arranging ? emit('stopArrange') : emit('arrange')"
      >
        <Magnet aria-hidden="true" :size="14" />
        {{ arranging ? "Stop" : "Arrange" }}
      </button>
      <button
        type="button"
        :aria-pressed="store.editing"
        :class="button"
        :style="{ background: store.editing ? 'var(--app-accent-soft)' : undefined }"
        @click="store.toggleEditing"
      >
        <Pencil aria-hidden="true" :size="14" />
        {{ store.editing ? "Done" : "Edit" }}
      </button>
      <template v-if="store.editing">
        <button type="button" :class="button" :disabled="graph.nodes.length === 0" @click="store.clearGraph">
          <Eraser aria-hidden="true" :size="14" />
          Clear
        </button>
      </template>
      <button v-if="store.edited" type="button" :class="button" @click="store.resetExample">
        <RotateCcw aria-hidden="true" :size="14" />
        Reset
      </button>
      <button v-if="store.editing || store.edited" type="button" :class="button" @click="copyCode">
        <ClipboardCopy aria-hidden="true" :size="14" />
        {{ copied ? "Copied" : "Copy as code" }}
      </button>
      <span v-if="store.editing" class="text-xs text-[var(--app-muted)]">
        Double-click to add a vertex · click two vertices to connect them · click an edge to set its numbers ·
        double-click a vertex to rename it · Delete removes the selection
      </span>
      <template v-if="hasResidual">
        <button
          type="button"
          :aria-pressed="store.showResidual"
          :class="button"
          :style="{ background: store.showResidual ? 'var(--app-accent-soft)' : undefined }"
          @click="store.toggleResidual"
        >
          <Waypoints aria-hidden="true" :size="14" />
          {{ store.showResidual ? "Residual network G_f" : "Flow" }}
        </button>
        <span class="text-xs text-[var(--app-muted)]">
          {{
            store.showResidual
              ? "Labels are residual capacities, or cost|capacity with costs. Dashed arcs are backward arcs, which undo flow."
              : "Labels are f/c, or cost|f|c when edges have costs."
          }}
        </span>
      </template>
    </div>
    <div class="min-h-0 flex-1">
      <SvgRenderer
        :graph="graph"
        :view="view"
        :needs-source="needsSource"
        :fit-token="fitToken"
        :arranging="arranging"
        :editing="store.editing"
      />
    </div>
  </div>
</template>
