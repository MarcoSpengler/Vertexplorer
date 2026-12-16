import type { EdgeState, Graph, NodeId, NodeState, PileItem, Step } from "../core/types";

/** A residual arc: forward it can add c(e) − f(e) to its edge, backward it can take f(e) away. */
export interface Arc {
  edge: number;
  from: NodeId;
  to: NodeId;
  backward: boolean;
}

interface Highlight {
  path?: readonly Arc[];
  /** Capacity scaling's threshold. Residual arcs below it are greyed out. */
  delta?: number;
  /** The source side of the final cut. */
  side?: ReadonlySet<NodeId>;
  /** The vertex being worked on, and the vertices still waiting (push-relabel's active vertices). */
  current?: NodeId;
  active?: ReadonlySet<NodeId>;
}

/**
 * The max-flow version of `trace`: it holds the flow and saves snapshots of it.
 * Edge weights are capacities, and the vertices labelled s and t are the source and the sink.
 * Each snapshot shows the graph with f/c labels and, for the residual view, the residual network.
 * When edges have costs, labels read cost|f|c as in the lecture, and backward arcs cost −cost(e).
 */
export function flowTrace(graph: Graph) {
  if (!graph.directed) {
    throw new Error("Max flow needs a directed graph.");
  }
  const named = (name: string) => {
    const node = graph.nodes.find((item) => item.label === name);
    if (node === undefined) {
      throw new Error(`Max flow needs a vertex labelled "${name}".`);
    }
    return node.id;
  };
  const source = named("s");
  const sink = named("t");
  const capacity = graph.edges.map((edge) => edge.weight ?? 1);
  const cost = graph.edges.map((edge) => edge.cost ?? 0);
  const costed = graph.edges.some((edge) => edge.cost !== undefined);
  const flow = graph.edges.map(() => 0);
  const arcs: Arc[] = graph.edges.flatMap((edge, index) => [
    { edge: index, from: edge.source, to: edge.target, backward: false },
    { edge: index, from: edge.target, to: edge.source, backward: true },
  ]);
  const steps: Step[] = [];
  const history: PileItem[] = [];

  const label = (id: NodeId) => graph.nodes.find((node) => node.id === id)?.label ?? id;
  const residual = (arc: Arc) => {
    const used = flow[arc.edge] ?? 0;
    return arc.backward ? used : (capacity[arc.edge] ?? 0) - used;
  };
  const value = () => arcs.reduce((sum, arc) => (arc.from === source && !arc.backward ? sum + (flow[arc.edge] ?? 0) : sum), 0);
  const arcCost = (arc: Arc) => (arc.backward ? -1 : 1) * (cost[arc.edge] ?? 0);
  const totalCost = () => flow.reduce((sum, used, index) => sum + used * (cost[index] ?? 0), 0);
  const costNote = () => (costed ? ` cost(f) is now ${totalCost()}.` : "");

  /** An s-t path in G_f over arcs with residual capacity at least `minimum`: a shortest one by BFS, or the first one DFS meets. */
  function findPath(search: "bfs" | "dfs", minimum = 1) {
    const via = new Map<NodeId, Arc | null>([[source, null]]);
    const usable = (arc: Arc, from: NodeId) => arc.from === from && !via.has(arc.to) && residual(arc) >= minimum;

    if (search === "bfs") {
      const queue = [source];
      for (let current = queue.shift(); current !== undefined; current = queue.shift()) {
        for (const arc of arcs) {
          if (usable(arc, current)) {
            via.set(arc.to, arc);
            queue.push(arc.to);
          }
        }
      }
    } else {
      const visit = (vertex: NodeId): boolean => {
        if (vertex === sink) {
          return true;
        }
        for (const arc of arcs) {
          if (usable(arc, vertex)) {
            via.set(arc.to, arc);
            if (visit(arc.to)) {
              return true;
            }
          }
        }
        return false;
      };
      visit(source);
    }

    const path: Arc[] = [];
    for (let arc = via.get(sink); arc !== undefined && arc !== null; arc = via.get(arc.from)) {
      path.unshift(arc);
    }
    return { path: path.length > 0 ? path : null, reached: new Set(via.keys()) };
  }

  /** `extra` replaces parts of the step, such as the vertex badges or the bottom panel. */
  function save(line: string | readonly string[], title: string, text: string, show: Highlight = {}, extra: Partial<Step> = {}) {
    const nodeState = (id: NodeId): NodeState => {
      if (id === source) return "source";
      if (id === sink) return "sink";
      if (id === show.current || show.path?.some((arc) => arc.to === id)) return "current";
      if (show.active?.has(id)) return "frontier";
      return show.side?.has(id) ? "visited" : "unvisited";
    };
    const edgeState = (index: number): EdgeState => {
      const arc = show.path?.find((item) => item.edge === index);
      const edge = graph.edges[index];
      if (arc !== undefined) return arc.backward ? "cancel" : "augment";
      if (edge && show.side?.has(edge.source) && !show.side.has(edge.target)) return "cut";
      return (flow[index] ?? 0) > 0 ? "flow" : "default";
    };
    const arcState = (arc: Arc): EdgeState => {
      if (show.path?.includes(arc)) return "augment";
      return show.delta !== undefined && residual(arc) < show.delta ? "rejected" : "default";
    };

    steps.push({
      line,
      title,
      text,
      nodes: Object.fromEntries(graph.nodes.map((node) => [node.id, nodeState(node.id)])),
      edges: Object.fromEntries(graph.edges.map((edge, index) => [edge.id, edgeState(index)])),
      labels: Object.fromEntries(
        graph.edges.map((edge, index) => [
          edge.id,
          costed ? `${cost[index]}|${flow[index]}|${capacity[index]}` : `${flow[index]}/${capacity[index]}`,
        ]),
      ),
      residual: arcs
        .filter((arc) => residual(arc) > 0)
        .map((arc) => ({
          id: `${arc.edge}${arc.backward ? "-back" : ""}`,
          source: arc.from,
          target: arc.to,
          capacity: residual(arc),
          ...(costed ? { cost: arcCost(arc) } : {}),
          backward: arc.backward,
          state: arcState(arc),
        })),
      numbers: {},
      valueName: "δ",
      pile: "set",
      pileTitle: "Augmentations",
      items: [...history],
      ...extra,
    });
  }

  return {
    source,
    sink,
    capacity,
    flow,
    arcs,
    label,
    residual,
    arcCost,
    totalCost,
    findPath,
    save,

    /** Saves two steps: the path with its bottleneck, then the flow after pushing the bottleneck along it. */
    augment(path: readonly Arc[], found: string, delta?: number, extra: Partial<Step> = {}) {
      const name = [label(source), ...path.map((arc) => label(arc.to))].join("→");
      const amounts = path.map(residual);
      const bottleneck = Math.min(...amounts);
      const undo = path.some((arc) => arc.backward) ? " P uses a backward arc, which cancels flow sent earlier." : "";
      save("while", `Path ${name}`, `${found} P = ${name}. Residual capacities ${amounts.join(", ")}, so bottleneck(P) = ${bottleneck}.${undo}`, { path, delta }, extra);

      for (const arc of path) {
        flow[arc.edge] = (flow[arc.edge] ?? 0) + (arc.backward ? -bottleneck : bottleneck);
      }
      history.push({ label: name, value: bottleneck });
      save(["augment", "update"], `Augment by ${bottleneck}`, `Every edge on P changes by ${bottleneck}. value(f) is now ${value()}.${costNote()}`, { path, delta }, extra);
    },

    /** Saves the last step: what s still reaches in G_f is the source side of a minimum cut. */
    finish(extra: Partial<Step> = {}) {
      const { reached } = findPath("bfs");
      const cut = graph.edges.filter((edge) => reached.has(edge.source) && !reached.has(edge.target));
      const names = cut.map((edge) => `${label(edge.source)}→${label(edge.target)}`).join(", ");
      const count = history.length > 0 ? `, after ${history.length} augmentations` : "";
      save(
        "return",
        "Maximum flow",
        `No s-t path is left in G_f, so value(f) = ${value()} is maximal${count}. The cut edges leaving everything s still reaches (${names}) are saturated, so their capacities also add up to ${value()}.${costNote()}`,
        { side: reached },
        extra,
      );
      return steps;
    },
  };
}
