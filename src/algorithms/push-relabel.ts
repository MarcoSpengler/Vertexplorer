import type { NodeId, Step } from "../core/types";
import { flowTrace } from "./flow";
import { pushRelabelNetworks } from "./samples";
import type { Algorithm } from "./types";

/**
 * Generic push-relabel with a FIFO queue of active vertices.
 * It keeps a preflow: vertices other than s may hold more flow than they pass on, their excess e(v).
 * Excess only moves downhill, along residual arcs u→v with h(u) = h(v) + 1. A vertex that has
 * excess but no such arc is lifted just above its lowest residual neighbour.
 * Each vertex is drawn h levels above a shared baseline, and its badge shows h.
 */
export const pushRelabel: Algorithm = {
  id: "push-relabel",
  name: "Push-relabel",
  description:
    "Flood the network from s, then push excess downhill and lift stuck vertices until no vertex holds excess. Badges are heights h.",
  needsSource: false,
  pseudocode: [
    { id: "init", text: "h(s) ← n;  h(v) ← 0 for every other v" },
    { id: "init", text: "saturate every edge leaving s" },
    { id: "while", text: "while some u ∉ {s, t} has excess e(u) > 0 do" },
    { id: "if", text: "if G_f has an arc u→v with h(u) = h(v) + 1 then", indent: 1 },
    { id: "push", text: "push min(e(u), c_f(u→v)) along u→v", indent: 2 },
    { id: "else", text: "else", indent: 1 },
    { id: "relabel", text: "h(u) ← 1 + min{ h(v) : u→v in G_f }", indent: 2 },
    { id: "return", text: "return f" },
  ],
  examples: pushRelabelNetworks,
  run(graph) {
    const t = flowTrace(graph);
    const height: Record<NodeId, number> = Object.fromEntries(
      graph.nodes.map((node) => [node.id, node.id === t.source ? graph.nodes.length : 0]),
    );
    const excess = (id: NodeId) =>
      graph.edges.reduce(
        (sum, edge, index) =>
          sum + (edge.target === id ? (t.flow[index] ?? 0) : 0) - (edge.source === id ? (t.flow[index] ?? 0) : 0),
        0,
      );
    const queue: NodeId[] = [];
    const name = t.label;

    /** Badges show h, and the bottom panel lists the active vertices with their excess. */
    const view = (): Partial<Step> => ({
      numbers: { ...height },
      levels: { ...height },
      valueName: "e",
      pile: "queue",
      pileTitle: "Active vertices",
      items: queue.map((id) => ({ label: name(id), value: excess(id) })),
    });
    const activate = (id: NodeId) => {
      if (id !== t.source && id !== t.sink && !queue.includes(id) && excess(id) > 0) {
        queue.push(id);
      }
    };

    const fromSource = t.arcs.filter((arc) => arc.from === t.source && !arc.backward);
    for (const arc of fromSource) {
      t.flow[arc.edge] = t.capacity[arc.edge] ?? 0;
      activate(arc.to);
    }
    t.save(
      "init",
      "Initialization",
      `h(s) = n = ${graph.nodes.length} and every other vertex starts at 0. s saturates all its edges, so ${queue.map((id) => `${name(id)} holds ${excess(id)}`).join(" and ") || "no vertex holds anything"}.`,
      { path: fromSource, active: new Set(queue) },
      view(),
    );

    for (let u = queue[0]; u !== undefined; u = queue[0]) {
      const here = u;
      const open = t.arcs.filter((arc) => arc.from === here && t.residual(arc) > 0);
      const downhill = open.find((arc) => height[here] === (height[arc.to] ?? 0) + 1);

      if (downhill === undefined) {
        const lowest = Math.min(...open.map((arc) => height[arc.to] ?? 0));
        height[here] = lowest + 1;
        t.save(
          ["while", "if", "else", "relabel"],
          `relabel(${name(here)})`,
          `${name(here)} holds ${excess(here)} but no residual arc goes one level down. Its lowest residual neighbour is at height ${lowest}, so h(${name(here)}) becomes ${lowest + 1}.`,
          { current: here, active: new Set(queue) },
          view(),
        );
        continue;
      }

      const room = t.residual(downhill);
      const before = excess(here);
      const amount = Math.min(before, room);
      t.flow[downhill.edge] = (t.flow[downhill.edge] ?? 0) + (downhill.backward ? -amount : amount);
      if (excess(here) === 0) {
        queue.shift();
      }
      activate(downhill.to);
      const kind = amount === room ? "saturating: the arc is now full" : `non-saturating: ${name(here)} is now empty`;
      const back = downhill.backward ? " The arc runs against an edge, so this cancels flow sent earlier." : "";
      t.save(
        ["while", "if", "push"],
        `push(${name(here)}, ${name(downhill.to)})`,
        `h(${name(here)}) = h(${name(downhill.to)}) + 1, so min(e = ${before}, c_f = ${room}) = ${amount} moves downhill. The push is ${kind}.${back}`,
        { path: [downhill], current: here, active: new Set(queue) },
        view(),
      );
    }

    return t.finish(view());
  },
};
