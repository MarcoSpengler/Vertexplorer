import type { Algorithm } from "./types";
import { bfs } from "./bfs";
import { dfs } from "./dfs";
import { ssspBfs } from "./sssp-bfs";
import { yensTuning } from "./yens-tuning";

export const algorithms: readonly Algorithm[] = [bfs, dfs, ssspBfs, yensTuning];

export function getAlgorithm(id: string): Algorithm | undefined {
  return algorithms.find((algorithm) => algorithm.id === id);
}
