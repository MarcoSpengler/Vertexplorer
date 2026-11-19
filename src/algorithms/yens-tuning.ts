import type { Graph, GraphEdge, NodeId, NodeState } from "../core/types";
import type { Example } from "./types";
import { trace } from "./trace";
import type { Algorithm } from "./types";

/**
 * Bellman-Ford with the lecture's Yen tuning.
 * ID(u) is the vertex's place in the node list, starting at 1.
 * E+ is every edge from a smaller ID to a larger one, and E- is every edge from a larger ID to a smaller one.
 * One round scans E+ in ascending ID order, then E- in descending ID order.
 * A vertex is scanned when it was in Q at the start of the round, or its distance changed earlier in that round.
 */

interface Arc {
  edgeId: string;
  source: NodeId;
  target: NodeId;
  weight: number;
  sign: "plus" | "minus" | "loop";
}

function directed(
  order: readonly string[],
  links: readonly (readonly [string, string, number])[],
  at: Record<string, readonly [number, number]>,
): Graph {
  return {
    directed: true,
    nodes: order.map((id) => {
      const point = at[id];
      return { id, label: id, x: point?.[0] ?? 0, y: point?.[1] ?? 0 };
    }),
    edges: links.map(([source, target, weight]) => ({
      id: `${source}-${target}`,
      source,
      target,
      weight,
    })),
  };
}

const negativeEdge: Example = {
  id: "negative-edge",
  name: "Negative edge",
  description:
    "A directed graph with one negative edge. The badge is dist. Click a vertex to choose the source. E+ is red and E- is blue.",
  source: "v1",
  graph: directed(
    ["v1", "v2", "v3", "v4", "v5"],
    [
      ["v1", "v2", 4],
      ["v1", "v3", 2],
      ["v2", "v4", 1],
      ["v2", "v5", 10],
      ["v3", "v2", -2],
      ["v4", "v5", 3],
      ["v5", "v3", -1],
    ],
    {
      v1: [120, 210],
      v2: [340, 90],
      v3: [340, 330],
      v4: [580, 90],
      v5: [580, 330],
    },
  ),
};

const alternating: Example = {
  id: "alternating",
  name: "Alternating path",
  description:
    "The only path switches between E+ and E-. Each round can settle one edge of each. The badge is dist. Click a vertex to choose the source.",
  source: "v1",
  graph: directed(
    ["v1", "v2", "v3", "v4", "v5"],
    [
      ["v1", "v3", 1],
      ["v3", "v2", 1],
      ["v2", "v5", 1],
      ["v5", "v4", 1],
    ],
    {
      v1: [110, 220],
      v2: [330, 90],
      v3: [330, 350],
      v4: [720, 350],
      v5: [540, 90],
    },
  ),
};

const negativeCycle: Example = {
  id: "negative-cycle",
  name: "Negative cycle",
  description:
    "A negative cycle is reachable from v1, so some distances can fall forever. Click a vertex to choose the source.",
  source: "v1",
  graph: directed(
    ["v1", "v2", "v3"],
    [
      ["v1", "v2", 1],
      ["v2", "v3", -1],
      ["v3", "v2", -1],
    ],
    {
      v1: [140, 210],
      v2: [400, 90],
      v3: [400, 330],
    },
  ),
};

function format(value: number): string {
  return Number.isFinite(value) ? String(value) : "∞";
}

function series(labels: readonly string[]): string {
  if (labels.length === 0) {
    return "none";
  }
  if (labels.length === 1) {
    return labels[0] ?? "none";
  }
  if (labels.length === 2) {
    return `${labels[0]} and ${labels[1]}`;
  }
  return `${labels.slice(0, -1).join(", ")}, and ${labels[labels.length - 1]}`;
}

function weightOf(edge: GraphEdge): number {
  return edge.weight ?? 1;
}

export const yensTuning: Algorithm = {
  id: "yens-tuning",
  name: "Yen's tuning",
  description:
    "Bellman-Ford with Yen's tuning. E+ points toward a higher ID and E- toward a lower ID. A round relaxes E+ in ascending order, then E- in descending order, and only from vertices whose distance changed.",
  needsSource: true,
  pseudocode: [
    { id: "enum", text: "enumerate all vertices, ID(u) is the number of u" },
    { id: "split", text: "create directed acyclic graphs G+ = (V, E+) and G- = (V, E-)" },
    { id: "init-dist", text: "dist(s) ← 0, pre(s) ← null, and for every other u: dist(u) ← ∞, pre(u) ← null" },
    { id: "init-q", text: "initialize queue Q containing only s" },
    { id: "while", text: "while Q is not empty do" },
    { id: "asc", text: "for each vertex u in ascending order of ID", indent: 1 },
    { id: "asc-if", text: "if u ∈ Q or dist(u) changed in this iteration", indent: 2 },
    { id: "asc-relax", text: "relax all outgoing edges of u in G+", indent: 3 },
    { id: "desc", text: "for each vertex u in descending order of ID", indent: 1 },
    { id: "desc-if", text: "if u ∈ Q or dist(u) changed in this iteration", indent: 2 },
    { id: "desc-relax", text: "relax all outgoing edges of u in G-", indent: 3 },
    { id: "update-q", text: "Q ← vertices whose dist changed in this iteration", indent: 1 },
  ],
  examples: [negativeEdge, alternating, negativeCycle],
  run(graph, sourceId) {
    const t = trace(graph, "set", "dist");
    if (!graph.directed) {
      throw new Error("Yen's tuning expects a directed graph.");
    }
    if (sourceId === undefined || graph.nodes.every((node) => node.id !== sourceId)) {
      throw new Error("Yen's tuning needs a source vertex that exists in the graph.");
    }

    const source = sourceId;
    const order = graph.nodes.map((node) => node.id);
    const idOf = new Map(order.map((id, index) => [id, index + 1]));
    const arcs: Arc[] = [];
    for (const edge of graph.edges) {
      const from = idOf.get(edge.source);
      const to = idOf.get(edge.target);
      if (from === undefined || to === undefined) {
        continue;
      }
      const weight = weightOf(edge);
      const sign = from === to ? "loop" : from < to ? "plus" : "minus";
      arcs.push({ edgeId: edge.id, source: edge.source, target: edge.target, weight, sign });
    }

    const dist = new Map<NodeId, number>(order.map((id) => [id, Number.POSITIVE_INFINITY]));
    const pred = new Map<NodeId, string>();
    const limit = order.length;

    function names(ids: Iterable<NodeId>): string[] {
      return order.filter((id) => {
        for (const item of ids) {
          if (item === id) {
            return true;
          }
        }
        return false;
      }).map((id) => t.label(id));
    }

    function paint(active: NodeId | undefined, waiting: ReadonlySet<NodeId>, colored: boolean) {
      for (const id of order) {
        let state: NodeState = "unvisited";
        const known = dist.get(id) !== Number.POSITIVE_INFINITY;
        if (id === active) {
          state = "current";
        } else if (id === source && known) {
          state = "source";
        } else if (waiting.has(id)) {
          state = "frontier";
        } else if (known) {
          state = "visited";
        }
        t.nodes[id] = state;
      }
      if (!colored) {
        return;
      }
      for (const arc of arcs) {
        t.edges[arc.edgeId] = arc.sign === "plus" ? "plus" : arc.sign === "minus" ? "minus" : "default";
      }
      for (const edgeId of pred.values()) {
        t.edges[edgeId] = "tree";
      }
    }

    const idList = order.map((id) => `ID(${t.label(id)}) = ${idOf.get(id)}`).join(", ");
    paint(undefined, new Set(), false);
    t.save("enum", "Number the vertices", `${idList}. E+ will point toward a higher ID, and E- toward a lower ID.`);

    const plusCount = arcs.filter((arc) => arc.sign === "plus").length;
    const minusCount = arcs.filter((arc) => arc.sign === "minus").length;
    paint(undefined, new Set(), true);
    t.save(
      "split",
      "Split into G+ and G-",
      `E+ has ${plusCount} ${plusCount === 1 ? "edge" : "edges"} from a smaller ID to a larger ID, drawn in red. E- has ${minusCount} ${minusCount === 1 ? "edge" : "edges"} from a larger ID to a smaller ID, drawn in blue. Both graphs are acyclic.`,
    );

    dist.set(source, 0);
    t.numbers[source] = 0;
    paint(undefined, new Set(), true);
    t.save(
      "init-dist",
      `dist(${t.label(source)}) ← 0`,
      `dist(${t.label(source)}) is 0 and pre(${t.label(source)}) is null. Every other distance is ∞, so those vertices have no badge yet.`,
    );

    let queued = new Set<NodeId>([source]);
    t.replace([source]);
    paint(undefined, queued, true);
    t.save("init-q", `Q ← {${t.label(source)}}`, `Q holds only ${t.label(source)}. A vertex with no badge still has distance ∞.`);

    let round = 0;
    while (queued.size > 0) {
      if (round === limit) {
        break;
      }
      round += 1;
      const changed = new Set<NodeId>();
      const queuedNow = queued;
      paint(undefined, queuedNow, true);
      t.save(
        "while",
        `Round ${round}`,
        `Q holds ${series(names(queuedNow))}. Scan E+ from the smallest ID upward, then E- from the largest ID downward.`,
      );

      relaxPass("plus", order, queuedNow, changed);
      relaxPass("minus", [...order].reverse(), queuedNow, changed);

      queued = changed;
      const next = order.filter((id) => changed.has(id));
      t.replace(next);
      paint(undefined, queued, true);
      t.save(
        "update-q",
        next.length === 0 ? "Q ← empty" : `Q ← {${names(next).join(", ")}}`,
        next.length === 0
          ? "No distance changed in this round, so Q becomes empty."
          : `Distances changed at ${series(names(next))}. Those vertices are the next Q.`,
      );
    }

    paint(undefined, queued, true);
    if (queued.size > 0) {
      t.replace(order.filter((id) => queued.has(id)));
      t.save(
        "while",
        "Negative cycle",
        `Q is still ${series(names(queued))} after ${limit} rounds. A simple path has at most ${limit - 1} edges, so a negative cycle is reachable from ${t.label(source)} and the distances would fall forever.`,
      );
    } else {
      t.replace([]);
      const reached = order
        .filter((id) => dist.get(id) !== Number.POSITIVE_INFINITY)
        .map((id) => `${t.label(id)} is ${format(dist.get(id) ?? Number.POSITIVE_INFINITY)}`);
      t.save(
        "while",
        "Queue empty",
        `Q is empty, so the loop ends. dist: ${series(reached)}. A missing badge is still ∞. Green edges are the predecessor tree.`,
      );
    }
    return t.finish();

    function relaxPass(sign: "plus" | "minus", scan: readonly NodeId[], queuedNow: ReadonlySet<NodeId>, changed: Set<NodeId>) {
      const phase = sign === "plus" ? "G+" : "G-";
      const lines = sign === "plus" ? (["asc", "asc-if", "asc-relax"] as const) : (["desc", "desc-if", "desc-relax"] as const);
      const done = new Set<NodeId>();
      for (const current of scan) {
        const inQueue = queuedNow.has(current);
        const updated = changed.has(current);
        if (!inQueue && !updated) {
          continue;
        }
        const outgoing = arcs.filter((arc) => arc.source === current && (arc.sign === sign || (sign === "plus" && arc.sign === "loop")));
        const why = inQueue
          ? `${t.label(current)} is in Q`
          : `dist(${t.label(current)}) changed earlier in this round`;
        paint(current, waiting(queuedNow, changed, done), true);
        if (outgoing.length === 0) {
          t.save(
            [lines[0], lines[1]],
            `${phase}: ${t.label(current)}`,
            `${why}, and ${t.label(current)} has no outgoing edge in ${phase}.`,
          );
          done.add(current);
          continue;
        }
        for (const arc of outgoing) {
          const outcome = relax(arc, changed);
          paint(current, waiting(queuedNow, changed, done), true);
          if (!outcome.improved && pred.get(arc.target) !== arc.edgeId) {
            t.edges[arc.edgeId] = "rejected";
          }
          t.save([lines[0], lines[1], lines[2]], `${phase}: ${t.label(arc.source)} → ${t.label(arc.target)}`, `${why}. ${outcome.text}`);
        }
        done.add(current);
      }
    }

    function waiting(queuedNow: ReadonlySet<NodeId>, changed: ReadonlySet<NodeId>, done: ReadonlySet<NodeId>): Set<NodeId> {
      const pending = new Set<NodeId>();
      for (const id of order) {
        if (!done.has(id) && (queuedNow.has(id) || changed.has(id))) {
          pending.add(id);
        }
      }
      return pending;
    }

    function relax(arc: Arc, changed: Set<NodeId>): { improved: boolean; text: string } {
      const through = (dist.get(arc.source) ?? Number.POSITIVE_INFINITY) + arc.weight;
      const previous = dist.get(arc.target) ?? Number.POSITIVE_INFINITY;
      const from = t.label(arc.source);
      const to = t.label(arc.target);
      if (through < previous) {
        dist.set(arc.target, through);
        t.numbers[arc.target] = through;
        pred.set(arc.target, arc.edgeId);
        changed.add(arc.target);
        return {
          improved: true,
          text: `dist(${to}) was ${format(previous)}. dist(${from}) + ℓ(${from}, ${to}) = ${format(through)}, so dist(${to}) ← ${format(through)} and pre(${to}) ← ${from}.`,
        };
      }
      return {
        improved: false,
        text: `dist(${to}) is ${format(previous)} and dist(${from}) + ℓ(${from}, ${to}) = ${format(through)}, so the edge is not taken.`,
      };
    }
  },
};
