import type { NodeId } from "../core/types";
import { flowTrace, type Arc } from "./flow";
import { costNetworks } from "./samples";
import type { Algorithm } from "./types";

type FlowTrace = ReturnType<typeof flowTrace>;

/**
 * Min-cost maximum flow by cycle canceling: start from any maximum flow, then keep pushing flow
 * around a negative-cost cycle of the residual network until none is left.
 */
export const cycleCanceling: Algorithm = {
  id: "cycle-canceling",
  name: "Cycle canceling",
  description: "Start from a maximum flow, then push flow around negative-cost cycles in G_f until none is left.",
  needsSource: false,
  pseudocode: [
    { id: "feasible", text: "f ← feasible flow in G (here a maximum s-t flow)" },
    { id: "feasible", text: "G_f ← residual network of G with respect to f" },
    { id: "while", text: "while G_f contains a cycle with negative cost do" },
    { id: "cycle", text: "C ← cycle with negative cost", indent: 1 },
    { id: "cancel", text: "f ← f + min c_f around C", indent: 1 },
    { id: "update", text: "G_f ← residual network of G with respect to f", indent: 1 },
    { id: "return", text: "return f" },
  ],
  examples: costNetworks,
  run(graph) {
    const t = flowTrace(graph);
    for (let path = t.findPath("bfs").path; path !== null; path = t.findPath("bfs").path) {
      push(t, path);
    }
    t.save("feasible", "Feasible flow", `Edmonds-Karp sends a maximum flow from s to t without looking at costs. cost(f) = ${t.totalCost()}.`);

    for (let cycle = negativeCycle(t, graph.nodes.map((node) => node.id)); cycle !== null; cycle = negativeCycle(t, graph.nodes.map((node) => node.id))) {
      const cost = cycle.reduce((sum, arc) => sum + t.arcCost(arc), 0);
      const names = [...cycle.map((arc) => t.label(arc.from)), t.label(cycle[0]?.from ?? "")].join("→");
      const amount = Math.min(...cycle.map(t.residual));
      t.save(["while", "cycle"], `Cycle of cost ${cost}`, `Bellman-Ford finds C = ${names} in G_f. Its costs add up to ${cost} < 0, and its smallest residual capacity is ${amount}.`, { path: cycle });
      push(t, cycle);
      t.save(["cancel", "update"], `Push ${amount} around C`, `Every vertex on C gains and loses ${amount}, so f stays a maximum flow. cost(f) drops by ${-cost * amount} to ${t.totalCost()}.`, { path: cycle });
    }
    t.save("while", "No negative cycle", `Bellman-Ford finds no cycle of negative cost in G_f, so f is the cheapest maximum flow: cost(f) = ${t.totalCost()}.`);
    return t.finish();
  },
};

function push(t: FlowTrace, arcs: readonly Arc[]) {
  const amount = Math.min(...arcs.map(t.residual));
  for (const arc of arcs) {
    t.flow[arc.edge] = (t.flow[arc.edge] ?? 0) + (arc.backward ? -amount : amount);
  }
}

/**
 * Bellman-Ford on the usable residual arcs, with every distance starting at 0.
 * If an arc still relaxes in round n, walking n arcs back from it lands on a negative cycle.
 */
function negativeCycle(t: FlowTrace, nodes: readonly NodeId[]): Arc[] | null {
  const distance = new Map(nodes.map((id) => [id, 0]));
  const via = new Map<NodeId, Arc>();
  let changed: NodeId | undefined;
  for (let round = 0; round < nodes.length; round += 1) {
    changed = undefined;
    for (const arc of t.arcs) {
      const candidate = (distance.get(arc.from) ?? 0) + t.arcCost(arc);
      if (t.residual(arc) > 0 && candidate < (distance.get(arc.to) ?? 0)) {
        distance.set(arc.to, candidate);
        via.set(arc.to, arc);
        changed = arc.to;
      }
    }
    if (changed === undefined) {
      return null;
    }
  }
  let start = changed;
  for (let i = 0; i < nodes.length && start !== undefined; i += 1) {
    start = via.get(start)?.from;
  }
  const cycle: Arc[] = [];
  for (let at = start; at !== undefined; ) {
    const arc = via.get(at);
    if (arc === undefined) {
      return null;
    }
    cycle.unshift(arc);
    at = arc.from === start ? undefined : arc.from;
  }
  return cycle;
}
