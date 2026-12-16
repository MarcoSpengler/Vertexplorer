<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { select } from "d3-selection";
import { zoom, zoomIdentity, type D3ZoomEvent, type ZoomBehavior, type ZoomTransform } from "d3-zoom";
import { LocateFixed, Minus, Plus } from "lucide-vue-next";
import type { EdgeState, GraphEdge, GraphNode, NodeId } from "../../core/types";
import { useAppStore } from "../../store/useAppStore";
import type { GraphRendererProps } from "../types";
import { NODE_RADIUS } from "../shared/geometry";
import { edgeRank } from "../shared/visual";
import EdgeShape from "./EdgeShape.vue";
import NodeShape from "./NodeShape.vue";

const MIN_SCALE = 0.25;
const MAX_SCALE = 3.5;

interface NodeDrag {
  pointerId: number;
  id: NodeId;
  originX: number;
  originY: number;
  nodeX: number;
  nodeY: number;
  moved: boolean;
}

const props = defineProps<GraphRendererProps & { arranging: boolean; lockNodes?: boolean; pickNodes?: boolean }>();
const emit = defineEmits<{
  pickNode: [id: string, event: MouseEvent | KeyboardEvent];
}>();
const store = useAppStore();

const svgRef = ref<SVGSVGElement | null>(null);
let zoomBehavior: ZoomBehavior<SVGSVGElement, unknown> | null = null;
let resizeObserver: ResizeObserver | null = null;
let nodes = props.graph.nodes;
let transformState: ZoomTransform = zoomIdentity;
let fitted = false;
let wasArranging = false;
let drag: NodeDrag | null = null;
const transform = ref<ZoomTransform>(zoomIdentity);

/** How far one level lifts a vertex. */
const LEVEL_HEIGHT = 50;

/** The vertices where this step draws them: lifted by their level, when the step has levels. */
const shownNodes = computed(() => {
  const levels = props.view.levels;
  if (levels === undefined) {
    return props.graph.nodes;
  }
  return props.graph.nodes.map((node) => ({ ...node, y: node.y - (levels[node.id] ?? 0) * LEVEL_HEIGHT }));
});

interface ShownEdge {
  edge: GraphEdge;
  state: EdgeState | undefined;
  caption: string | undefined;
  dashed: boolean;
}

/** The graph's own edges, or the residual network's arcs when that view is on and the step has one. */
const shownEdges = computed<ShownEdge[]>(() => {
  const residual = props.view.residual;
  if (store.showResidual && residual !== undefined) {
    return residual.map((arc) => ({
      edge: { id: arc.id, source: arc.source, target: arc.target },
      state: arc.state,
      caption: arc.cost === undefined ? String(arc.capacity) : `${arc.cost}|${arc.capacity}`,
      dashed: arc.backward,
    }));
  }
  return props.graph.edges.map((edge) => ({
    edge,
    state: props.view.edges[edge.id],
    caption: props.view.labels?.[edge.id],
    dashed: false,
  }));
});

const routedEdges = computed(() => shownEdges.value.map((item) => item.edge));

const orderedEdges = computed(() =>
  [...shownEdges.value].sort((left, right) => edgeRank(left.state) - edgeRank(right.state)),
);

function fit() {
  const svg = svgRef.value;
  const behavior = zoomBehavior;
  const next = svg === null || behavior === null ? null : viewTransform(svg, nodes);
  if (svg === null || behavior === null || next === null) {
    return;
  }
  select(svg).call(behavior.transform, next);
  fitted = true;
}

function zoomBy(factor: number) {
  const svg = svgRef.value;
  const behavior = zoomBehavior;
  if (svg === null || behavior === null) {
    return;
  }
  select(svg).call(behavior.scaleBy, factor);
}

function onNodePointerDown(event: PointerEvent, node: GraphNode) {
  if (props.lockNodes === true || event.button !== 0) {
    return;
  }
  event.stopPropagation();
  node = props.graph.nodes.find((item) => item.id === node.id) ?? node;
  const target = event.currentTarget;
  if (target instanceof Element) {
    target.setPointerCapture(event.pointerId);
  }
  drag = {
    pointerId: event.pointerId,
    id: node.id,
    originX: event.clientX,
    originY: event.clientY,
    nodeX: node.x,
    nodeY: node.y,
    moved: false,
  };
}

function onPointerMove(event: PointerEvent) {
  if (drag === null || drag.pointerId !== event.pointerId) {
    return;
  }
  const dx = event.clientX - drag.originX;
  const dy = event.clientY - drag.originY;
  if (Math.hypot(dx, dy) > 3) {
    drag.moved = true;
  }
  const k = transformState.k;
  store.moveNode(drag.id, drag.nodeX + dx / k, drag.nodeY + dy / k);
}

function onPointerUp(event: PointerEvent) {
  if (drag === null || drag.pointerId !== event.pointerId) {
    return;
  }
  const finished = drag;
  drag = null;
  if (!finished.moved && props.needsSource) {
    store.setSource(finished.id);
  }
}

watch(
  shownNodes,
  (next) => {
    nodes = next;
  },
  { immediate: true },
);

watch(
  () => props.fitToken,
  () => {
    fitted = false;
    fit();
  },
  { flush: "post", immediate: true },
);

watch(
  () => props.arranging,
  (arranging) => {
    if (wasArranging && !arranging) {
      fit();
    }
    wasArranging = arranging;
  },
  { flush: "post", immediate: true },
);

onMounted(() => {
  const svg = svgRef.value;
  if (svg === null) {
    return;
  }
  const behavior = zoom<SVGSVGElement, unknown>()
    .scaleExtent([MIN_SCALE, MAX_SCALE])
    .extent(function () {
      const box = this.getBoundingClientRect();
      return [
        [0, 0],
        [box.width, box.height],
      ];
    })
    .filter((event: { type: string; ctrlKey?: boolean; button?: number; target: EventTarget | null }) => {
      const onVertex =
        event.type !== "wheel" &&
        event.target instanceof Element &&
        event.target.closest("[data-vertex]") !== null;
      return !onVertex && (!event.ctrlKey || event.type === "wheel") && !event.button;
    })
    .on("zoom", (event: D3ZoomEvent<SVGSVGElement, unknown>) => {
      transformState = event.transform;
      transform.value = event.transform;
    });
  const selection = select(svg);
  selection.call(behavior);
  selection.on("dblclick.zoom", null);
  zoomBehavior = behavior;
  fit();

  resizeObserver = new ResizeObserver(() => {
    if (!fitted) {
      fit();
    }
  });
  resizeObserver.observe(svg);
});

onBeforeUnmount(() => {
  resizeObserver?.disconnect();
  const svg = svgRef.value;
  if (svg !== null) {
    select(svg).on(".zoom", null);
  }
  zoomBehavior = null;
});

/** The transform that puts every vertex inside the svg, with a margin. */
function viewTransform(svg: SVGSVGElement, graphNodes: readonly GraphNode[]): ZoomTransform | null {
  const { width, height } = svg.getBoundingClientRect();
  if (width === 0 || height === 0 || graphNodes.length === 0) {
    return null;
  }
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const node of graphNodes) {
    minX = Math.min(minX, node.x - NODE_RADIUS);
    minY = Math.min(minY, node.y - NODE_RADIUS - 48);
    maxX = Math.max(maxX, node.x + NODE_RADIUS + 28);
    maxY = Math.max(maxY, node.y + NODE_RADIUS + 40);
  }
  const pad = 32;
  const graphWidth = Math.max(maxX - minX, 1);
  const graphHeight = Math.max(maxY - minY, 1);
  const k = Math.min(
    MAX_SCALE,
    Math.max(MIN_SCALE, Math.min((width - pad * 2) / graphWidth, (height - pad * 2) / graphHeight)),
  );
  return zoomIdentity
    .translate((width - graphWidth * k) / 2 - minX * k, (height - graphHeight * k) / 2 - minY * k)
    .scale(k);
}
</script>

<template>
  <div class="relative h-full min-h-0 overflow-hidden">
    <svg
      ref="svgRef"
      class="h-full w-full touch-none select-none"
      role="application"
      aria-label="Graph canvas"
      @pointermove="onPointerMove"
      @pointerup="onPointerUp"
    >
      <rect width="100%" height="100%" fill="var(--app-canvas)" />
      <g :transform="transform.toString()">
        <defs>
          <pattern id="graph-dots" width="28" height="28" patternUnits="userSpaceOnUse">
            <circle cx="1" cy="1" r="1" fill="var(--app-line)" />
          </pattern>
          <marker
            id="graph-arrow"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="7"
            markerHeight="7"
            orient="auto-start-reverse"
          >
            <path d="M0 0 L10 5 L0 10 z" fill="context-stroke" />
          </marker>
        </defs>
        <rect x="-2000" y="-2000" width="6000" height="6000" fill="url(#graph-dots)" pointer-events="none" />
        <EdgeShape
          v-for="item in orderedEdges"
          :key="item.edge.id"
          :edge="item.edge"
          :edges="routedEdges"
          :directed="graph.directed"
          :state="item.state"
          :caption="item.caption"
          :dashed="item.dashed"
          :nodes="shownNodes"
          :source="shownNodes.find((node) => node.id === item.edge.source)"
          :target="shownNodes.find((node) => node.id === item.edge.target)"
        />
        <NodeShape
          v-for="node in shownNodes"
          :key="node.id"
          :node="node"
          :state="view.nodes[node.id]"
          :layer="view.numbers[node.id]"
          :needs-source="needsSource"
          :locked="lockNodes === true"
          :pickable="pickNodes === true"
          @pointer-down="onNodePointerDown($event, node)"
          @select-source="store.setSource"
          @pick="emit('pickNode', node.id, $event)"
        />
      </g>
    </svg>
    <div class="absolute top-3 right-3 flex flex-col gap-1">
      <button
        type="button"
        aria-label="Zoom in"
        class="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[var(--app-line)] bg-[var(--app-surface)] text-[var(--app-ink)] shadow-sm"
        @click="zoomBy(1.15)"
      >
        <Plus aria-hidden="true" :size="16" />
      </button>
      <button
        type="button"
        aria-label="Zoom out"
        class="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[var(--app-line)] bg-[var(--app-surface)] text-[var(--app-ink)] shadow-sm"
        @click="zoomBy(1 / 1.15)"
      >
        <Minus aria-hidden="true" :size="16" />
      </button>
      <button
        type="button"
        aria-label="Fit view"
        class="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[var(--app-line)] bg-[var(--app-surface)] text-[var(--app-ink)] shadow-sm"
        @click="fit"
      >
        <LocateFixed aria-hidden="true" :size="16" />
      </button>
    </div>
  </div>
</template>
