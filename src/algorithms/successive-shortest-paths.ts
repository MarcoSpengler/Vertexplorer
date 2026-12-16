import type { NodeId } from "../core/types";
import { flowTrace, type Arc } from "./flow";
import { costNetworks } from "./samples";
import type { Algorithm } from "./types";

type FlowTrace = ReturnType<typeof flowTrace>;

/**
 * Min-cost maximum flow: Ford-Fulkerson that always augments along a cheapest residual s-t path.
 * Dijkstra runs on reduced costs cost_f(u,v) + π(u) − π(v), which the potential π keeps nonnegative
 * even though backward arcs have negative cost. The badge on each vertex is π.
 */
export const successiveShortestPaths: Algorithm = {
  id: "successive-shortest-paths",
  name: "Successive shortest paths",
  description: "Augment along a cheapest residual path, found by Dijkstra on reduced costs. Badges are potentials π.",
  needsSource: false,
  pseudocode: [
    { id: "init", text: "f ← 0;  π(v) ← 0 for every v" },
    { id: "while", text: "while t is reachable from s in G_f do" },
    { id: "while", text: "d ← Dijkstra from s on reduced costs cost_f(u,v) + π(u) − π(v)", indent: 1 },
    { id: "while", text: "π(v) ← π(v) + min{d(v), d(t)} for every v", indent: 1 },
    { id: "augment", text: "augment f along the cheapest path P by bottleneck(P)", indent: 1 },
    { id: "update", text: "update G_f", indent: 1 },
    { id: "return", text: "return f" },
  ],
  examples: costNetworks,
  run(graph) {
    if (graph.edges.some((edge) => (edge.cost ?? 0) < 0)) {
      throw new Error("Successive shortest paths needs nonnegative edge costs.");
    }
    const t = flowTrace(graph);
    const potential: Record<NodeId, number> = Object.fromEntries(graph.nodes.map((node) => [node.id, 0]));
    const badges = () => ({ numbers: { ...potential } });
    t.save("init", "Initialization", "f = 0 and π(v) = 0. With nonnegative costs, the empty flow is the cheapest flow of value 0.", {}, badges());

    for (let found = cheapestPath(t, potential); found !== null; found = cheapestPath(t, potential)) {
      const { path, distance } = found;
      for (const node of graph.nodes) {
        potential[node.id] = (potential[node.id] ?? 0) + Math.min(distance.get(node.id) ?? Infinity, distance.get(t.sink) ?? 0);
      }
      const cost = path.reduce((sum, arc) => sum + t.arcCost(arc), 0);
      t.augment(
        path,
        `Dijkstra on reduced costs reaches t at distance ${distance.get(t.sink)}, and π grows by min{d(v), d(t)}. The cheapest path costs ${cost}:`,
        undefined,
        badges(),
      );
    }
    return t.finish(badges());
  },
};

/** Dijkstra from s over usable residual arcs, weighted by reduced cost. Null when t is unreachable. */
function cheapestPath(t: FlowTrace, potential: Record<NodeId, number>) {
  const distance = new Map<NodeId, number>([[t.source, 0]]);
  const via = new Map<NodeId, Arc>();
  const settled = new Set<NodeId>();
  for (;;) {
    let next: NodeId | undefined;
    for (const [id, d] of distance) {
      if (!settled.has(id) && (next === undefined || d < (distance.get(next) ?? Infinity))) {
        next = id;
      }
    }
    if (next === undefined) {
      break;
    }
    settled.add(next);
    for (const arc of t.arcs) {
      if (arc.from !== next || t.residual(arc) <= 0) {
        continue;
      }
      const reduced = t.arcCost(arc) + (potential[arc.from] ?? 0) - (potential[arc.to] ?? 0);
      const candidate = (distance.get(next) ?? 0) + reduced;
      if (candidate < (distance.get(arc.to) ?? Infinity)) {
        distance.set(arc.to, candidate);
        via.set(arc.to, arc);
      }
    }
  }
  if (!distance.has(t.sink)) {
    return null;
  }
  const path: Arc[] = [];
  for (let arc = via.get(t.sink); arc !== undefined; arc = via.get(arc.from)) {
    path.unshift(arc);
  }
  return { path, distance };
}
