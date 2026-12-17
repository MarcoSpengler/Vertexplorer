# Vertexplorer

Step through the algorithms from the graph algorithms lecture. You pick an algorithm and an example graph, then click through it (or hit play). Every step shows the graph, which pseudocode line is running and a short text on what just happened.

```
npm run dev     # start
npm run build   # typecheck + build
```

## How it works (the short version)

An algorithm never draws anything. It gets a graph, runs, and returns a list of **steps**. A step is basically a snapshot: which vertex has which color, which edge has which color, the numbers on the vertices, what's in the queue, plus a title and a sentence of text. The UI just plays those snapshots back.

So adding an algorithm = write a function that saves snapshots. No UI code.

## Where stuff is

- `src/algorithms/` one file per algorithm, plus:
  - `registry.ts` the dropdown (which algorithms, in which group)
  - `samples.ts` the example graphs
  - `trace.ts` helper for saving steps (searches, shortest paths, anything simple)
  - `flow.ts` the same but for flow networks (keeps track of flow, residual network, f/c labels, min cut)
- `src/core/types.ts` what a graph and a step look like
- `src/renderers/` the canvas and edit mode
- `src/ui/`, `src/panels/` top bar, player, pseudocode, explanation, queue panel, legend
- `src/store/` app state
- `src/hollow-heap/` the hollow heap. It's interactive (insert, extract, decrease key) instead of a fixed run, so it does its own thing.

## Adding an algorithm

Say we want a toy algorithm that walks through the vertices and writes each one's degree on it. Make `src/algorithms/degrees.ts`:

```ts
import { sixVertices, nineVertices } from "./samples";
import { trace } from "./trace";
import type { Algorithm } from "./types";

export const degrees: Algorithm = {
  id: "degrees",
  name: "Count degrees",
  description: "Writes deg(v) on every vertex.",
  needsSource: false, // true = user clicks a start vertex, you get it as 2nd arg of run
  pseudocode: [
    { id: "for", text: "for each vertex v" },
    { id: "count", text: "deg[v] ← number of edges at v", indent: 1 },
  ],
  examples: [sixVertices, nineVertices],
  run(graph) {
    // "set" = the bottom panel is a set. Could also be "queue" or "stack".
    // "deg" = the name of the numbers on the vertices (shows as deg[v])
    const t = trace(graph, "set", "deg");
    t.save("for", "Start", "Nothing counted yet.");

    for (const node of graph.nodes) {
      t.nodes[node.id] = "current";
      const touching = graph.edges.filter(
        (e) => e.source === node.id || e.target === node.id,
      );
      for (const e of touching) t.edges[e.id] = "tree";
      t.numbers[node.id] = touching.length;
      t.push(node.id);
      t.save(
        "count",
        `deg[${t.label(node.id)}] = ${touching.length}`,
        `${t.label(node.id)} touches ${touching.length} edges.`,
      );

      t.nodes[node.id] = "visited";
      for (const e of touching) t.edges[e.id] = "default";
    }

    t.save("for", "Done", "Every vertex has its degree.");
    return t.finish();
  },
};
```

Then add it to a group in `registry.ts`:

```ts
{ label: "Graph search", algorithms: [bfs, dfs, degrees] },
```

Done, it's in the dropdown.

Some notes:

- `t.nodes`, `t.edges`, `t.numbers` are just objects you change. `t.save(...)` copies the current state into a step. Change stuff, save, change stuff, save.
- first arg of `t.save` is the pseudocode line id that lights up. Several lines can share an id, and you can pass an array (`["for", "count"]`) to light up more than one.
- `t.push`, `t.pop`, `t.replace` change the bottom panel (queue/stack/set).
- if the graph doesn't work for the algorithm (no `t`, negative costs, ...) just `throw new Error("...")`. The message shows up as a banner in the app.
- real ones to copy from: `bfs.ts` (simplest), `dfs.ts` (stack), `yens-tuning.ts` (weights, distances)

### Flow algorithms

For anything on a flow network use `flowTrace` from `flow.ts` instead. It already does the bookkeeping (flow per edge, residual network, `f/c` labels, coloring source and sink, min cut at the end). Ford-Fulkerson is pretty much this:

```ts
run(graph) {
  const t = flowTrace(graph);
  t.save("init", "Initialization", "All flow is 0.");
  for (let path = t.findPath("dfs").path; path !== null; path = t.findPath("dfs").path) {
    t.augment(path, "Depth-first search finds");
  }
  return t.finish(); // last step shows the min cut
}
```

- `findPath("bfs" | "dfs")` looks for an s-t path in the residual network
- `augment(path, text)` pushes flow along it and saves the "here's the path" and "after augmenting" steps
- `save(line, title, text, highlight, extra)` for your own steps. `extra` lets you override any field of the step (badges, panel, levels, ...)
- for min-cost flow there's also `arcCost` and `totalCost`
- see `edmonds-karp.ts`, `push-relabel.ts`, `successive-shortest-paths.ts`

## What a step can show

Everything the canvas can do, so you know what's there:

- **vertex colors**: unvisited, frontier, current, visited, source, sink
- **edge colors**: default, tree, ranked, rejected, plus, minus, flow, augment (augmenting path), cancel (flow taken back), cut (min cut)
- **a number badge** on each vertex (`numbers`), e.g. BFS number, distance, height, potential. `valueName` is what it's called (B, L, h, ...)
- **the bottom panel** as queue, stack or set, with its own title if you want (`pileTitle`)
- **edge labels** instead of the weight (`labels`), e.g. `3/5` or `cost|f|c`
- **a residual network** (`residual`). If a step has one, a toggle shows up on the canvas to switch to it. Backward arcs are dashed.
- **levels** (`levels`): draws vertices at a height above a baseline, push-relabel uses that for h(v)
- **pseudocode highlight**, **title** and **text** on every step

Need a new color? Add the name to `NODE_STATES` / `EDGE_STATES` in `core/types.ts` and give it a color in `theme/semantics.ts` and `theme/semantics.css`. The legend picks it up by itself.

## Adding an example graph

Examples live in `samples.ts`. An example is a name, a short description, the graph and optionally a start vertex.

Easiest way: open the app, pick any algorithm, hit **Edit**, build your graph, hit **Copy as code**, paste into `samples.ts`. You get something like:

```ts
export const triangle: Example = {
  id: "triangle",
  name: "Triangle",
  description: "Three vertices, all connected.",
  source: "a",
  graph: {
    directed: false,
    nodes: [
      { id: "a", label: "a", x: 100, y: 100 },
      { id: "b", label: "b", x: 300, y: 100 },
      { id: "c", label: "c", x: 200, y: 260 },
    ],
    edges: [
      { id: "a-b", source: "a", target: "b", weight: 4 },
      { id: "b-c", source: "b", target: "c", weight: 1 },
      { id: "a-c", source: "a", target: "c", weight: 2 },
    ],
  },
};
```

Then put it in the `examples` list of whichever algorithms should offer it.

Shortcuts if you write one by hand:

- `makeGraph(directed, [["a", "b"], ["b", "c"]])` (from `core/graph.ts`) puts the vertices in a grid for you, no coordinates needed, but also no weights
- `network(...)` inside `samples.ts` for flow networks: `network([["s", "u", 10], ["u", "t", 5, 2]], { s: [100, 200], u: [300, 200], t: [500, 200] })`. Third number is the capacity, optional fourth is the cost.

Things to know about graphs:

- directed or undirected
- an edge can have a `weight` (also used as capacity in flow) and a `cost` (min-cost flow)
- flow algorithms find source and sink by the labels `s` and `t`

## Edit mode (in the app)

- **Edit** button turns it on
- double-click empty canvas: new vertex
- click a vertex, then another: new edge
- click an edge: change its number(s), the ✕ next to the field deletes it
- double-click a vertex: rename (also has the ✕)
- select something + Delete/Backspace: remove it
- **Reset** goes back to the example, **Clear** empties the canvas
- edits are gone after reload, use Copy as code to keep a graph

## What's in right now

- Graph search: BFS, DFS
- Shortest paths: SSSP-BFS, Yen's tuning (Bellman-Ford)
- Max flow: Ford-Fulkerson, Edmonds-Karp, capacity scaling, push-relabel
- Min-cost flow: successive shortest paths, cycle canceling
- Data structures: hollow heap

## Not there yet / ideas

- vertex demands b(v) for min-cost flow (only s and t right now)
- steps can't change the graph itself (merging vertices etc.), would be needed for Stoer-Wagner, Karger, blossoms
- undo in edit mode
- saving your own graphs in the app (only Copy as code)
- no tests for now
