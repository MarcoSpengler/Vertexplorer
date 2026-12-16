import type { Algorithm } from "./types";
import { bfs } from "./bfs";
import { dfs } from "./dfs";
import { ssspBfs } from "./sssp-bfs";
import { yensTuning } from "./yens-tuning";
import { fordFulkerson } from "./ford-fulkerson";
import { edmondsKarp } from "./edmonds-karp";
import { capacityScaling } from "./capacity-scaling";
import { pushRelabel } from "./push-relabel";
import { successiveShortestPaths } from "./successive-shortest-paths";
import { cycleCanceling } from "./cycle-canceling";

export interface AlgorithmGroup {
  label: string;
  algorithms: readonly Algorithm[];
}

/** The algorithm menu, in the order of the course outline. Add a new algorithm to the group it belongs to. */
export const algorithmGroups: readonly AlgorithmGroup[] = [
  { label: "Graph search", algorithms: [bfs, dfs] },
  { label: "Shortest paths", algorithms: [ssspBfs, yensTuning] },
  { label: "Maximum flow", algorithms: [fordFulkerson, edmondsKarp, capacityScaling, pushRelabel] },
  { label: "Min-cost flow", algorithms: [successiveShortestPaths, cycleCanceling] },
];

export const algorithms: readonly Algorithm[] = algorithmGroups.flatMap((group) => group.algorithms);

export function getAlgorithm(id: string): Algorithm | undefined {
  return algorithms.find((algorithm) => algorithm.id === id);
}

export function groupOf(id: string): AlgorithmGroup | undefined {
  return algorithmGroups.find((group) => group.algorithms.some((algorithm) => algorithm.id === id));
}
