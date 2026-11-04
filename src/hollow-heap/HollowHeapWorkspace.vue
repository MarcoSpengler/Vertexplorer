<script setup lang="ts">
import { computed, ref, watch } from "vue";
import type { PseudocodeLine } from "../algorithms/types";
import { EDGE_STYLES, NODE_STYLES } from "../theme/semantics";
import SvgRenderer from "../renderers/svg/SvgRenderer.vue";
import PseudocodePanel from "../ui/PseudocodePanel.vue";
import { formatKey } from "./heap";
import HollowHeapPlayer from "./HollowHeapPlayer.vue";
import { projectHeap } from "./project";
import { useHollowHeapStore } from "./useHollowHeapStore";

const lines: PseudocodeLine[] = [
  { id: "insert", text: "Insert(x)" },
  { id: "insert", text: "create a node of rank 0 holding x", indent: 1 },
  { id: "insert", text: "if H is empty then H ← that node", indent: 1 },
  { id: "insert", text: "else Link(H, that node)", indent: 1 },
  { id: "extract", text: "ExtractMin" },
  { id: "extract-hollow", text: "hollow the root and remember its key", indent: 1 },
  { id: "extract-destroy", text: "destroy hollow roots, beginning there", indent: 1 },
  { id: "extract-ranked", text: "RankedLink full roots that share a rank", indent: 1 },
  { id: "extract-link", text: "Link until one root remains", indent: 1 },
  { id: "decrease", text: "DecreaseKey(x, k)" },
  { id: "decrease-root", text: "if x is a root, set its key to k", indent: 1 },
  { id: "decrease-hollow", text: "else hollow x and make a node of the same rank holding k", indent: 1 },
  { id: "decrease-hollow", text: "link that node with the root", indent: 1 },
  { id: "decrease-hollow", text: "a dashed link points from it to the hollow node", indent: 1 },
  { id: "delete", text: "Delete(x)" },
  { id: "delete", text: "DecreaseKey(x, −∞)", indent: 1 },
  { id: "delete", text: "ExtractMin", indent: 1 },
];

/** Temporary debug sample. Remove with the button that inserts it. */
const DEBUG_KEYS = [26, 28, 21, 1, 47, 8, 25, 5, 10, 13, 16, 18];

const store = useHollowHeapStore();
const draft = ref("");
const error = ref("");
const inputRef = ref<HTMLInputElement | null>(null);
const canvasRef = ref<HTMLElement | null>(null);
const decreaseDraft = ref("");
const menuError = ref("");
const menu = ref<{ id: string; left: number; top: number } | null>(null);

const picked = computed(() => store.nodes.find((node) => node.id === menu.value?.id));
const shownFocus = computed(() => {
  if (store.playing || picked.value === undefined) {
    return store.focusIds;
  }
  return [picked.value.id];
});
const picture = computed(() =>
  projectHeap({ nodes: store.nodes, rootId: store.rootId, nextId: store.nextId }, shownFocus.value),
);
const layoutToken = computed(() =>
  store.nodes
    .map((node) => `${node.id}:${node.hollow ? 1 : 0}:${node.rank}:${node.parents.join(".")}`)
    .join("|"),
);
const fitToken = ref("");
const active = computed(() => {
  const line = store.line;
  if (line === null) {
    return undefined;
  }
  if (line.startsWith("extract-")) {
    return [line, "extract"];
  }
  if (line.startsWith("decrease-")) {
    return [line, "decrease"];
  }
  return line;
});
watch(
  layoutToken,
  (value) => {
    if (!store.playing) {
      fitToken.value = value;
    }
  },
  { immediate: true },
);
watch(
  () => store.playing,
  (playing) => {
    if (playing) {
      menu.value = null;
    } else {
      fitToken.value = layoutToken.value;
    }
  },
);
watch(
  () => store.frameIndex,
  () => {
    menu.value = null;
  },
);
watch(
  () => store.nodes,
  (nodes) => {
    if (menu.value !== null && nodes.every((node) => node.id !== menu.value?.id)) {
      menu.value = null;
    }
  },
);
const empty = computed(() => store.nodes.length === 0);
const shownNodes = computed(() => new Set(Object.values(picture.value.view.nodes)));
const shownEdges = computed(() => new Set(Object.values(picture.value.view.edges)));
const minimum = computed(() => (store.minimum === null ? "—" : formatKey(store.minimum)));
const extracted = computed(() => (store.extracted === null ? "—" : formatKey(store.extracted)));

function onInsert() {
  if (store.held) {
    return;
  }
  const text = String(draft.value ?? "").trim();
  if (text === "") {
    error.value = "Enter a number.";
    return;
  }
  const value = Number(text);
  if (!Number.isFinite(value)) {
    error.value = "Enter a number.";
    return;
  }
  error.value = "";
  store.insert(value);
  draft.value = "";
  inputRef.value?.focus();
}

function onExtract() {
  if (!store.canExtract) {
    return;
  }
  error.value = "";
  menu.value = null;
  store.extractMin();
}

function onClear() {
  error.value = "";
  menuError.value = "";
  draft.value = "";
  decreaseDraft.value = "";
  menu.value = null;
  store.clear();
  inputRef.value?.focus();
}

function onDebugSample() {
  if (store.held) {
    return;
  }
  onClear();
  for (const key of DEBUG_KEYS) {
    store.insert(key);
  }
}

function onPick(id: string, event: MouseEvent | KeyboardEvent) {
  if (store.held) {
    return;
  }
  if (menu.value?.id === id) {
    menu.value = null;
    return;
  }
  const host = canvasRef.value;
  if (host === null) {
    return;
  }
  const box = host.getBoundingClientRect();
  const width = 224;
  const height = 168;
  let left = 16;
  let top = 16;
  if (event instanceof MouseEvent) {
    left = event.clientX - box.left + 12;
    top = event.clientY - box.top + 12;
  } else if (event.target instanceof Element) {
    const at = event.target.getBoundingClientRect();
    left = at.right - box.left + 8;
    top = at.top - box.top;
  }
  menu.value = {
    id,
    left: Math.max(8, Math.min(left, box.width - width - 8)),
    top: Math.max(8, Math.min(top, box.height - height - 8)),
  };
  decreaseDraft.value = "";
  menuError.value = "";
}

function onCanvasClick(event: MouseEvent) {
  const target = event.target;
  if (!(target instanceof Element)) {
    return;
  }
  if (target.closest("[data-node-menu], [data-vertex]") !== null) {
    return;
  }
  menu.value = null;
}

function onDecrease() {
  const id = menu.value?.id;
  if (id === undefined || store.held) {
    return;
  }
  const text = String(decreaseDraft.value ?? "").trim();
  const value = Number(text);
  if (text === "" || !Number.isFinite(value)) {
    menuError.value = "Enter a smaller key.";
    return;
  }
  try {
    store.decreaseKey(id, value);
    menuError.value = "";
    decreaseDraft.value = "";
    menu.value = null;
  } catch (caught) {
    menuError.value = caught instanceof Error ? caught.message : "Decrease-key failed.";
  }
}

function onDelete() {
  const id = menu.value?.id;
  if (id === undefined || store.held) {
    return;
  }
  menuError.value = "";
  try {
    store.deleteNode(id);
    menu.value = null;
  } catch (caught) {
    menuError.value = caught instanceof Error ? caught.message : "Delete failed.";
  }
}
</script>

<template>
  <div class="flex min-h-0 flex-1 flex-col">
    <div class="grid min-h-0 flex-1 grid-cols-1 grid-rows-[minmax(0,1fr)_auto] lg:grid-cols-[minmax(0,1fr)_22rem] lg:grid-rows-1">
      <section class="flex min-h-0 flex-col overflow-hidden">
        <div ref="canvasRef" class="relative min-h-0 flex-1 overflow-hidden" @click="onCanvasClick">
          <SvgRenderer
            :graph="picture.graph"
            :view="picture.view"
            :needs-source="false"
            :fit-token="fitToken"
            :arranging="false"
            lock-nodes
            pick-nodes
            @pick-node="onPick"
          />
          <p
            v-if="empty"
            class="pointer-events-none absolute inset-0 flex items-center justify-center px-6 text-center text-sm text-[var(--app-muted)]"
          >
            The heap is empty. Insert a number and it becomes the root.
          </p>
          <div
            v-if="picked !== undefined && menu !== null"
            data-node-menu
            class="absolute z-20 w-56 rounded-md border border-[var(--app-line)] bg-[var(--app-surface)] p-3 shadow-md"
            :style="{ left: `${menu.left}px`, top: `${menu.top}px` }"
          >
            <p class="text-sm font-semibold">Key {{ formatKey(picked.key) }}</p>
            <p v-if="picked.hollow" class="mt-1 text-sm leading-5 text-[var(--app-muted)]">
              This node is hollow, so it holds no key.
            </p>
            <template v-else>
              <form class="mt-2 flex flex-col gap-2" @submit.prevent="onDecrease">
                <label class="flex flex-col gap-1 text-xs text-[var(--app-muted)]" for="hollow-heap-decrease">
                  New key
                  <input
                    id="hollow-heap-decrease"
                    v-model="decreaseDraft"
                    type="number"
                    step="any"
                    class="h-9 rounded-md border border-[var(--app-line)] bg-[var(--app-surface)] px-2 text-sm text-[var(--app-ink)]"
                  />
                </label>
                <button
                  type="submit"
                  class="inline-flex h-9 items-center justify-center rounded-md border border-[var(--app-line)] px-3 text-sm"
                  :style="{ background: 'var(--app-accent-soft)' }"
                >
                  Decrease key
                </button>
              </form>
              <button
                type="button"
                class="mt-2 inline-flex h-9 w-full items-center justify-center rounded-md border border-[var(--app-line)] bg-[var(--app-surface)] px-3 text-sm"
                @click="onDelete"
              >
                Delete
              </button>
              <p v-if="menuError !== ''" class="mt-2 text-sm" role="alert">{{ menuError }}</p>
            </template>
          </div>
        </div>
        <div class="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2 border-t border-[var(--app-line)] px-4 py-3">
          <ul class="flex flex-wrap gap-x-3 gap-y-2" aria-label="Legend">
            <li v-if="shownNodes.has('source')" class="flex items-center gap-2 text-sm">
              <span
                class="inline-block h-3.5 w-3.5 rounded-full border-2"
                :style="{ background: NODE_STYLES.source.fill, borderColor: NODE_STYLES.source.stroke }"
              />
              Minimum root
            </li>
            <li v-if="shownNodes.has('visited')" class="flex items-center gap-2 text-sm">
              <span
                class="inline-block h-3.5 w-3.5 rounded-full border-2"
                :style="{ background: NODE_STYLES.visited.fill, borderColor: NODE_STYLES.visited.stroke }"
              />
              Full node
            </li>
            <li v-if="shownNodes.has('current')" class="flex items-center gap-2 text-sm">
              <span
                class="inline-block h-3.5 w-3.5 rounded-full border-2"
                :style="{ background: NODE_STYLES.current.fill, borderColor: NODE_STYLES.current.stroke }"
              />
              Just touched
            </li>
            <li v-if="shownNodes.has('unvisited')" class="flex items-center gap-2 text-sm">
              <span
                class="inline-block h-3.5 w-3.5 rounded-full border-2"
                :style="{ background: NODE_STYLES.unvisited.fill, borderColor: NODE_STYLES.unvisited.stroke }"
              />
              Hollow
            </li>
            <li v-if="shownEdges.has('tree')" class="flex items-center gap-2 text-sm">
              <span class="inline-block w-6 border-t-2" :style="{ borderColor: EDGE_STYLES.tree.stroke }" />
              Parent
            </li>
            <li v-if="shownEdges.has('ranked')" class="flex items-center gap-2 text-sm">
              <span class="inline-block w-6 border-t-2" :style="{ borderColor: EDGE_STYLES.ranked.stroke }" />
              Ranked link
            </li>
            <li v-if="shownEdges.has('rejected')" class="flex items-center gap-2 text-sm">
              <span
                class="inline-block w-6 border-t-2 border-dashed"
                :style="{ borderColor: EDGE_STYLES.rejected.stroke }"
              />
              To hollow node
            </li>
          </ul>
          <p class="text-sm text-[var(--app-muted)]">The badge is the rank.</p>
        </div>
      </section>
      <aside class="flex min-h-0 flex-col overflow-hidden border-t border-[var(--app-line)] lg:border-t-0 lg:border-l">
        <PseudocodePanel :lines="lines" :active="active" />
        <section class="min-h-0 flex-1 overflow-auto border-t border-[var(--app-line)] px-4 py-3" aria-label="Explanation">
          <p
            v-if="store.frames.length > 1"
            class="text-xs font-semibold tracking-wide text-[var(--app-muted)] uppercase"
          >
            Step {{ store.frameIndex + 1 }} of {{ store.frames.length }}
          </p>
          <h2 class="text-lg font-semibold" :class="store.frames.length > 1 ? 'mt-1' : undefined">{{ store.title }}</h2>
          <p class="mt-2 text-sm leading-6">{{ store.text }}</p>
        </section>
      </aside>
    </div>
    <footer class="shrink-0 border-t border-[var(--app-line)] bg-[var(--app-surface)] px-4 py-3">
      <HollowHeapPlayer v-if="store.frames.length > 1" />
      <form class="flex flex-wrap items-center gap-2" @submit.prevent="onInsert">
        <label class="flex items-center gap-2 text-sm" for="hollow-heap-key">
          Key
          <input
            id="hollow-heap-key"
            ref="inputRef"
            v-model="draft"
            type="number"
            step="any"
            :disabled="store.held"
            class="h-9 w-28 rounded-md border border-[var(--app-line)] bg-[var(--app-surface)] px-2 text-sm text-[var(--app-ink)] disabled:opacity-40"
          />
        </label>
        <button
          type="submit"
          class="inline-flex h-9 items-center rounded-md border border-[var(--app-line)] px-3 text-sm disabled:opacity-40"
          :style="{ background: 'var(--app-accent-soft)' }"
          :disabled="store.held"
        >
          Insert
        </button>
        <button
          type="button"
          class="inline-flex h-9 items-center rounded-md border border-[var(--app-line)] bg-[var(--app-surface)] px-3 text-sm disabled:opacity-40"
          :disabled="store.held || !store.canExtract"
          @click="onExtract"
        >
          Extract min
        </button>
        <button
          type="button"
          class="inline-flex h-9 items-center rounded-md border border-[var(--app-line)] bg-[var(--app-surface)] px-3 text-sm disabled:opacity-40"
          :disabled="empty && store.extracted === null"
          @click="onClear"
        >
          Clear
        </button>
        <button
          type="button"
          class="inline-flex h-9 items-center rounded-md border border-dashed border-[var(--app-line)] bg-[var(--app-surface)] px-3 text-sm disabled:opacity-40"
          :disabled="store.held"
          title="Clears the heap, then inserts 26, 28, 21, 1, 47, 8, 25, 5, 10, 13, 16, 18"
          @click="onDebugSample"
        >
          Debug sample
        </button>
        <p class="text-sm tabular-nums text-[var(--app-muted)]">Minimum {{ minimum }}</p>
        <p class="text-sm tabular-nums text-[var(--app-muted)]">Last extracted {{ extracted }}</p>
        <p v-if="error !== ''" class="text-sm" role="alert">{{ error }}</p>
      </form>
    </footer>
  </div>
</template>
