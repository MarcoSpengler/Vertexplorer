import { flowTrace } from "./flow";
import { flowNetworks } from "./samples";
import type { Algorithm } from "./types";

export const fordFulkerson: Algorithm = {
  id: "ford-fulkerson",
  name: "Ford-Fulkerson (DFS)",
  description: "Augment along any s-t path in the residual network, here the first one depth-first search finds.",
  needsSource: false,
  pseudocode: [
    { id: "init", text: "f(e) ← 0 for every e ∈ E" },
    { id: "while", text: "while DFS finds an s-t path P in G_f do" },
    { id: "augment", text: "f ← augment f by bottleneck(P)", indent: 1 },
    { id: "update", text: "update G_f", indent: 1 },
    { id: "return", text: "return f" },
  ],
  examples: flowNetworks,
  run(graph) {
    const t = flowTrace(graph);
    t.save("init", "Initialization", "Every edge starts with f(e) = 0, so G_f is G itself.");
    for (let path = t.findPath("dfs").path; path !== null; path = t.findPath("dfs").path) {
      t.augment(path, "Depth-first search finds");
    }
    return t.finish();
  },
};
