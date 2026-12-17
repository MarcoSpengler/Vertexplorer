<script setup lang="ts">
import { computed } from "vue";
import type { EdgeState, GraphEdge, GraphNode } from "../../core/types";
import { edgeStyle } from "../../theme/semantics";
import { bendAround, drawEdge, routeForEdge } from "../shared/geometry";
import { edgeArrows, edgeCaption } from "../shared/visual";

const props = defineProps<{
  edge: GraphEdge;
  edges: readonly GraphEdge[];
  directed: boolean;
  state: EdgeState | undefined;
  source: GraphNode | undefined;
  target: GraphNode | undefined;
  /** Every vertex, so a straight edge can bend around one in its way. */
  nodes?: readonly GraphNode[];
  /** Text to draw instead of the weight. */
  caption?: string;
  /** Draw dashed whatever the state says. */
  dashed?: boolean;
  /** In edit mode the edge can be clicked. */
  editable?: boolean;
}>();

const emit = defineEmits<{
  /** Where the edge's label sits, so an editor can open there. */
  pick: [at: { x: number; y: number }];
}>();

const WIDTHS: Partial<Record<EdgeState, number>> = {
  tree: 2.75,
  ranked: 2.75,
  augment: 3.25,
  cancel: 3.25,
  cut: 3,
  flow: 2.4,
  plus: 2.1,
  minus: 2.1,
};

const drawn = computed(() => {
  if (props.source === undefined || props.target === undefined) {
    return null;
  }
  const route = routeForEdge(props.edge, props.edges);
  if (route.route === "straight") {
    const others = (props.nodes ?? []).filter((node) => node.id !== props.source?.id && node.id !== props.target?.id);
    const around = bendAround(props.source, props.target, others);
    if (around !== null) {
      return drawEdge(props.source, props.target, "curved", around.side, around.bend);
    }
  }
  return drawEdge(props.source, props.target, route.route, route.side);
});

const paint = computed(() => edgeStyle(props.state));
const caption = computed(() => props.caption ?? edgeCaption(props.edge));
const width = computed(() => (props.state === undefined ? 1.75 : (WIDTHS[props.state] ?? 1.75)));
const arrows = computed(() => edgeArrows(props.directed));
const captionWidth = computed(() => {
  const text = caption.value;
  return text === undefined ? 0 : Math.max(22, text.length * 8 + 12);
});
</script>

<template>
  <g v-if="drawn !== null && source !== undefined && target !== undefined" pointer-events="none">
    <path
      :d="drawn.d"
      fill="none"
      :stroke="paint.stroke"
      :stroke-width="width"
      :stroke-dasharray="dashed === true || paint.dashed ? '7 5' : undefined"
      :marker-end="arrows.end ? 'url(#graph-arrow)' : undefined"
      :style="{ transition: 'stroke 180ms ease' }"
    />
    <path
      v-if="editable"
      :d="drawn.d"
      fill="none"
      stroke="transparent"
      stroke-width="16"
      pointer-events="stroke"
      style="cursor: pointer"
      @click.stop="emit('pick', drawn.label)"
    />
    <g
      v-if="caption !== undefined"
      :pointer-events="editable ? 'all' : 'none'"
      :style="{ cursor: editable ? 'pointer' : undefined }"
      @click.stop="emit('pick', drawn.label)"
    >
      <rect
        :x="drawn.label.x - captionWidth / 2"
        :y="drawn.label.y - 9"
        :width="captionWidth"
        height="18"
        rx="4"
        fill="var(--app-surface)"
        stroke="var(--app-line)"
      />
      <text
        :x="drawn.label.x"
        :y="drawn.label.y"
        text-anchor="middle"
        dominant-baseline="middle"
        font-size="12"
        fill="var(--app-ink)"
      >
        {{ caption }}
      </text>
    </g>
  </g>
</template>
