import { flowTrace } from "./flow";
import { flowNetworks } from "./samples";
import type { Algorithm } from "./types";

export const edmondsKarp: Algorithm = {
  id: "edmonds-karp",
  name: "Edmonds-Karp (BFS)",
  description: "Ford-Fulkerson that always augments along a shortest s-t path, found by breadth-first search.",
  needsSource: false,
  pseudocode: [
    { id: "init", text: "f(e) ← 0 for every e ∈ E" },
    { id: "while", text: "while BFS finds a shortest s-t path P in G_f do" },
    { id: "augment", text: "f ← augment f by bottleneck(P)", indent: 1 },
    { id: "update", text: "update G_f", indent: 1 },
    { id: "return", text: "return f" },
  ],
  examples: flowNetworks,
  run(graph) {
    const t = flowTrace(graph);
    t.save("init", "Initialization", "Every edge starts with f(e) = 0, so G_f is G itself.");
    for (let path = t.findPath("bfs").path; path !== null; path = t.findPath("bfs").path) {
      t.augment(path, `Breadth-first search finds a shortest path with ${path.length} arcs:`);
    }
    return t.finish();
  },
};
