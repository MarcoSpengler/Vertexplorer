import { makeGraph } from "../core/graph";
import type { Example } from "./types";

export const sixVertices: Example = {
  id: "sample",
  name: "Six vertices",
  description:
    "An undirected graph of six vertices. Click a vertex to choose the source.",
  source: "a",
  graph: makeGraph(false, [
    ["a", "b"],
    ["b", "c"],
    ["a", "d"],
    ["b", "e"],
    ["d", "e"],
    ["e", "f"],
  ]),
};

export const nineVertices: Example = {
  id: "nine",
  name: "Nine vertices",
  description:
    "An undirected graph of nine vertices. Click a vertex to choose the source.",
  source: "a",
  graph: makeGraph(false, [
    ["a", "b"],
    ["b", "c"],
    ["c", "d"],
    ["d", "e"],
    ["e", "f"],
    ["f", "g"],
    ["g", "h"],
    ["h", "i"],
    ["a", "d"],
    ["b", "e"],
    ["b", "i"],
    ["c", "f"],
    ["c", "h"],
    ["d", "g"],
    ["e", "h"],
    ["f", "i"],
    ["g", "b"],
    ["i", "d"],
  ]),
};

/** A directed network for the flow algorithms. Weights are capacities, an optional fourth number is the cost, and s and t are the source and the sink. */
function network(
  links: readonly (readonly [string, string, number, number?])[],
  at: Record<string, readonly [number, number]>,
) {
  return {
    directed: true,
    nodes: Object.entries(at).map(([id, [x, y]]) => ({ id, label: id, x, y })),
    edges: links.map(([source, target, weight, cost]) => ({
      id: `${source}-${target}`,
      source,
      target,
      weight,
      ...(cost === undefined ? {} : { cost }),
    })),
  };
}

const diamond = { s: [100, 220], u: [340, 90], v: [340, 350], t: [580, 220] } as const;

export const flowNetworks: Example[] = [
  {
    id: "greedy-trap",
    name: "Greedy trap (Lecture 11)",
    description:
      "Sending 20 along s→u→v→t blocks every other path. The backward arc v→u in G_f lets the algorithm reroute 10 units and reach 30.",
    graph: network(
      [["s", "u", 20], ["s", "v", 10], ["u", "v", 30], ["u", "t", 10], ["v", "t", 20]],
      diamond,
    ),
  },
  {
    id: "two-hundred",
    name: "2 or 200 augmentations (Lecture 12)",
    description:
      "Max flow 200. An adversary who keeps routing through the middle arc forces 200 augmentations. Here DFS needs 4, while shortest (BFS) or wide (scaling) paths need 2.",
    graph: network(
      [["s", "u", 100], ["s", "v", 100], ["u", "v", 1], ["u", "t", 100], ["v", "t", 100]],
      diamond,
    ),
  },
  {
    id: "layered",
    name: "Layered network (Lecture 12)",
    description: "The network from the Dinitz slides. Shortest paths have three arcs at first and four later.",
    graph: network(
      [
        ["s", "u", 10], ["s", "v", 10], ["u", "w", 5], ["u", "v", 1], ["u", "x", 3],
        ["v", "x", 8], ["x", "w", 4], ["w", "t", 10], ["x", "t", 10],
      ],
      { s: [80, 230], u: [270, 110], v: [270, 350], w: [470, 110], x: [470, 350], t: [660, 230] },
    ),
  },
];

/** Push-relabel lifts every vertex by its height, so these networks start with all vertices on one level. */
export const pushRelabelNetworks: Example[] = [
  {
    id: "ping-pong",
    name: "Excess ping-pong",
    description:
      "Max flow 2, but s pushes 3 into a. In push-relabel the extra unit bounces between a and b while both climb, until it flows back to s.",
    graph: network(
      [["s", "a", 3], ["a", "t", 1], ["a", "b", 3], ["b", "t", 1]],
      { s: [100, 400], a: [260, 400], b: [420, 400], t: [580, 400] },
    ),
  },
  {
    id: "greedy-trap-flat",
    name: "Greedy trap (Lecture 11)",
    description:
      "The Lecture 11 network with every vertex on one level. Max flow 30, so everything s sends reaches t. Watch u and v rise just high enough to pass their excess on.",
    graph: network(
      [["s", "u", 20], ["s", "v", 10], ["u", "v", 30], ["u", "t", 10], ["v", "t", 20]],
      { s: [100, 400], u: [260, 400], v: [420, 400], t: [580, 400] },
    ),
  },
];

/** Networks with a cost on every edge, for the min-cost flow algorithms. */
export const costNetworks: Example[] = [
  {
    id: "reroute",
    name: "Reroute the first unit (Lecture 14)",
    description:
      "All capacities are 1 and labels are cost|f|c. The cheapest first unit takes s→a→x→t, but the cheapest pair of units cancels a→x again: total cost 4 instead of 101.",
    graph: network(
      [
        ["s", "a", 1, 0], ["s", "b", 1, 0], ["a", "x", 1, 1], ["a", "y", 1, 2],
        ["b", "x", 1, 2], ["b", "y", 1, 100], ["x", "t", 1, 0], ["y", "t", 1, 0],
      ],
      { s: [100, 230], a: [300, 110], b: [300, 350], x: [560, 110], y: [560, 350], t: [760, 230] },
    ),
  },
];
