import { flowTrace } from "./flow";
import { flowNetworks } from "./samples";
import type { Algorithm } from "./types";

export const capacityScaling: Algorithm = {
  id: "capacity-scaling",
  name: "Capacity scaling",
  description: "Ford-Fulkerson that only uses arcs with residual capacity at least Δ, and halves Δ when no path is left.",
  needsSource: false,
  pseudocode: [
    { id: "init", text: "f ≡ 0;  U ← largest capacity leaving s" },
    { id: "init", text: "Δ ← 2^⌊log₂ U⌋" },
    { id: "outer", text: "while Δ ≥ 1 do" },
    { id: "while", text: "while G_f(Δ) has an s-t path P do", indent: 1 },
    { id: "augment", text: "f ← augment f by bottleneck(P)", indent: 2 },
    { id: "update", text: "update G_f(Δ)", indent: 2 },
    { id: "halve", text: "Δ ← Δ / 2", indent: 1 },
    { id: "return", text: "return f" },
  ],
  examples: flowNetworks,
  run(graph) {
    const t = flowTrace(graph);
    const largest = Math.max(1, ...graph.edges.map((edge, index) => (edge.source === t.source ? (t.capacity[index] ?? 0) : 0)));
    let delta = 2 ** Math.floor(Math.log2(largest));
    t.save("init", "Initialization", `Every edge starts with f(e) = 0. The largest capacity leaving s is ${largest}, so Δ starts at ${delta}.`);

    for (; delta >= 1; delta /= 2) {
      t.save("outer", `Phase Δ = ${delta}`, `G_f(${delta}) only keeps residual arcs with capacity at least ${delta}. The residual view greys out the rest.`, { delta });
      for (let path = t.findPath("bfs", delta).path; path !== null; path = t.findPath("bfs", delta).path) {
        t.augment(path, `Breadth-first search in G_f(${delta}) finds`, delta);
      }
      t.save(["while", "halve"], `No path in G_f(${delta})`, `Every s-t path left has an arc below ${delta}, so Δ is halved.`, { delta });
    }
    return t.finish();
  },
};
