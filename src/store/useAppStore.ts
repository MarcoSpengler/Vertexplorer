import { defineStore } from "pinia";
import { algorithms, getAlgorithm } from "../algorithms/registry";
import type { Algorithm } from "../algorithms/types";
import { cloneGraph } from "../core/graph";
import type { Graph, NodeId, Step } from "../core/types";

export const PLAYBACK_SPEEDS = [
  { id: "slow", label: "0.5×", intervalMs: 1400 },
  { id: "normal", label: "1×", intervalMs: 800 },
  { id: "fast", label: "2×", intervalMs: 400 },
  { id: "faster", label: "4×", intervalMs: 200 },
] as const;

export type SpeedId = (typeof PLAYBACK_SPEEDS)[number]["id"];
export type ThemeMode = "light" | "dark";
export type AppMode = "algorithms" | "hollow-heap";

interface LoadedExample {
  exampleId: string;
  graph: Graph;
  sourceId?: NodeId;
  steps: Step[];
  validationErrors: string[];
}

interface AppState extends LoadedExample {
  algorithmId: string;
  stepIndex: number;
  playing: boolean;
  speedId: SpeedId;
  theme: ThemeMode;
  mode: AppMode;
  /** Draw the step's residual network instead of the graph's edges, when the step has one. */
  showResidual: boolean;
  /** The canvas takes clicks as edits: add, connect, rename and delete. */
  editing: boolean;
  /** The loaded example was changed by hand. Reset loads it again. */
  edited: boolean;
}

/** Which numbers an edge carries, read from the algorithm's own examples. */
export function edgeFields(algorithm: Algorithm | undefined) {
  const example = algorithm?.examples[0]?.graph;
  const edges = example?.edges ?? [];
  return {
    weight: edges.some((edge) => edge.weight !== undefined),
    cost: edges.some((edge) => edge.cost !== undefined),
    terminals: example?.nodes.some((node) => node.label === "s") === true,
  };
}

/** The next free name: s and t first when the algorithm needs them, then a, b, c and so on. */
function nextLabel(graph: Graph, terminals: boolean): string {
  const used = new Set(graph.nodes.map((node) => node.label));
  const names = [...(terminals ? ["s", "t"] : []), ..."abcdefghijklmnopqruvwxyz"];
  return names.find((name) => !used.has(name)) ?? `v${graph.nodes.length + 1}`;
}

function freeId(taken: readonly { id: string }[], wanted: string): string {
  let id = wanted;
  for (let n = 2; taken.some((item) => item.id === id); n += 1) {
    id = `${wanted}${n}`;
  }
  return id;
}

function pageTheme(): ThemeMode {
  if (typeof document === "undefined") {
    return "light";
  }
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

function execute(algorithm: Algorithm, graph: Graph, sourceId: NodeId | undefined) {
  if (algorithm.needsSource && (sourceId === undefined || graph.nodes.every((node) => node.id !== sourceId))) {
    return { steps: [] as Step[], validationErrors: ["Choose a source vertex."] };
  }
  try {
    return { steps: algorithm.run(graph, sourceId), validationErrors: [] as string[] };
  } catch (error) {
    const message = error instanceof Error ? error.message : "The algorithm failed.";
    return { steps: [] as Step[], validationErrors: [message] };
  }
}

function loadExample(algorithm: Algorithm, exampleId: string | undefined): LoadedExample {
  const example = algorithm.examples.find((item) => item.id === exampleId) ?? algorithm.examples[0];
  if (example === undefined) {
    return {
      exampleId: "",
      graph: { directed: false, nodes: [], edges: [] },
      steps: [],
      validationErrors: ["This algorithm has no example graph."],
    };
  }
  const graph = cloneGraph(example.graph);
  return {
    exampleId: example.id,
    graph,
    sourceId: example.source,
    ...execute(algorithm, graph, example.source),
  };
}

function createInitial(): LoadedExample & { algorithmId: string } {
  const algorithm = algorithms[0];
  if (algorithm === undefined) {
    return {
      algorithmId: "",
      exampleId: "",
      graph: { directed: false, nodes: [], edges: [] },
      steps: [],
      validationErrors: [],
    };
  }
  return { algorithmId: algorithm.id, ...loadExample(algorithm, undefined) };
}

export const useAppStore = defineStore("app", {
  state: (): AppState => {
    const initial = createInitial();
    return {
      algorithmId: initial.algorithmId,
      exampleId: initial.exampleId,
      graph: initial.graph,
      sourceId: initial.sourceId,
      steps: initial.steps,
      validationErrors: initial.validationErrors,
      stepIndex: 0,
      playing: false,
      speedId: "normal",
      theme: pageTheme(),
      mode: "algorithms",
      showResidual: false,
      editing: false,
      edited: false,
    };
  },
  actions: {
    showHollowHeap() {
      this.$patch({ mode: "hollow-heap", playing: false });
    },
    setAlgorithm(id: string) {
      const algorithm = getAlgorithm(id);
      if (algorithm === undefined) {
        return;
      }
      if (this.mode === "hollow-heap" && this.algorithmId === id) {
        this.$patch({ mode: "algorithms", playing: false });
        return;
      }
      this.$patch({
        mode: "algorithms",
        algorithmId: id,
        stepIndex: 0,
        playing: false,
        edited: false,
        ...loadExample(algorithm, undefined),
      });
    },
    setExample(id: string) {
      const algorithm = getAlgorithm(this.algorithmId);
      if (algorithm === undefined) {
        return;
      }
      this.$patch({ stepIndex: 0, playing: false, edited: false, ...loadExample(algorithm, id) });
    },
    /** Replaces the graph after an edit and runs the algorithm on it again. */
    applyEdit(graph: Graph) {
      const algorithm = getAlgorithm(this.algorithmId);
      if (algorithm === undefined) {
        return;
      }
      const sourceId = graph.nodes.some((node) => node.id === this.sourceId) ? this.sourceId : undefined;
      this.$patch({ graph, sourceId, edited: true, stepIndex: 0, playing: false, ...execute(algorithm, graph, sourceId) });
    },
    addNode(x: number, y: number) {
      const label = nextLabel(this.graph, edgeFields(getAlgorithm(this.algorithmId)).terminals);
      const node = { id: freeId(this.graph.nodes, label), label, x, y };
      this.applyEdit({ ...this.graph, nodes: [...this.graph.nodes, node] });
    },
    addEdge(source: NodeId, target: NodeId) {
      const graph = this.graph;
      const exists = graph.edges.some(
        (edge) =>
          (edge.source === source && edge.target === target) ||
          (!graph.directed && edge.source === target && edge.target === source),
      );
      if (source === target || exists) {
        return;
      }
      const fields = edgeFields(getAlgorithm(this.algorithmId));
      const edge = {
        id: freeId(graph.edges, `${source}-${target}`),
        source,
        target,
        ...(fields.weight ? { weight: 1 } : {}),
        ...(fields.cost ? { cost: 0 } : {}),
      };
      this.applyEdit({ ...graph, edges: [...graph.edges, edge] });
    },
    removeNode(id: NodeId) {
      const graph = this.graph;
      this.applyEdit({
        ...graph,
        nodes: graph.nodes.filter((node) => node.id !== id),
        edges: graph.edges.filter((edge) => edge.source !== id && edge.target !== id),
      });
    },
    removeEdge(id: string) {
      this.applyEdit({ ...this.graph, edges: this.graph.edges.filter((edge) => edge.id !== id) });
    },
    renameNode(id: NodeId, label: string) {
      const name = label.trim();
      if (name !== "") {
        this.applyEdit({ ...this.graph, nodes: this.graph.nodes.map((node) => (node.id === id ? { ...node, label: name } : node)) });
      }
    },
    setEdgeNumbers(id: string, numbers: { weight?: number; cost?: number }) {
      this.applyEdit({ ...this.graph, edges: this.graph.edges.map((edge) => (edge.id === id ? { ...edge, ...numbers } : edge)) });
    },
    clearGraph() {
      this.applyEdit({ directed: this.graph.directed, nodes: [], edges: [] });
    },
    resetExample() {
      this.setExample(this.exampleId);
    },
    toggleEditing() {
      this.editing = !this.editing;
    },
    setSource(id: NodeId) {
      if (this.sourceId === id) {
        return;
      }
      const algorithm = getAlgorithm(this.algorithmId);
      if (algorithm === undefined) {
        return;
      }
      const run = execute(algorithm, this.graph, id);
      this.$patch({
        sourceId: id,
        steps: run.steps,
        validationErrors: run.validationErrors,
        stepIndex: 0,
        playing: false,
      });
    },
    moveNode(id: NodeId, x: number, y: number) {
      const graph = this.graph;
      this.graph = {
        ...graph,
        nodes: graph.nodes.map((node) => (node.id === id ? { ...node, x, y } : node)),
      };
    },
    placeNodes(positions: readonly { id: NodeId; x: number; y: number }[]) {
      if (positions.length === 0) {
        return;
      }
      const byId = new Map(positions.map((position) => [position.id, position]));
      const graph = this.graph;
      this.graph = {
        ...graph,
        nodes: graph.nodes.map((node) => {
          const next = byId.get(node.id);
          return next === undefined ? node : { ...node, x: next.x, y: next.y };
        }),
      };
    },
    setStep(index: number) {
      const last = Math.max(this.steps.length - 1, 0);
      this.$patch({ stepIndex: Math.min(Math.max(index, 0), last), playing: false });
    },
    togglePlay() {
      if (this.playing) {
        this.playing = false;
        return;
      }
      if (this.steps.length === 0) {
        return;
      }
      if (this.stepIndex >= this.steps.length - 1) {
        this.$patch({ stepIndex: 0, playing: true });
        return;
      }
      this.playing = true;
    },
    pause() {
      this.playing = false;
    },
    setSpeed(speedId: SpeedId) {
      this.speedId = speedId;
    },
    toggleResidual() {
      this.showResidual = !this.showResidual;
    },
    toggleTheme() {
      this.theme = this.theme === "dark" ? "light" : "dark";
    },
  },
});
