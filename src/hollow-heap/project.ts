import type { Graph, GraphEdge, NodeState } from "../core/types";
import type { GraphView } from "../renderers/types";
import type { HeapNode, HeapState } from "./heap";
import { formatKey } from "./heap";

const SLOT = 84;
const ROW = 112;

/**
 * Parents sit above children. Children are stored left to right, newest on the left.
 * Roots of a forest keep that same left-to-right order. A second parent, when
 * decrease-key has added one, is a dashed edge from the new node to the hollow
 * node. The first parent still owns placement.
 */
export function projectHeap(state: HeapState, focusIds: readonly string[]): { graph: Graph; view: GraphView } {
  const byId = new Map(state.nodes.map((node) => [node.id, node]));
  const focus = new Set(focusIds);
  const positions = place(state.nodes, byId);
  const edges: GraphEdge[] = [];
  const edgeState: GraphView["edges"] = {};
  const nodeState: GraphView["nodes"] = {};
  const numbers: GraphView["numbers"] = {};

  for (const node of state.nodes) {
    numbers[node.id] = node.rank;
    nodeState[node.id] = paintNode(node, state.rootId, focus);
    node.parents.forEach((parentId, index) => {
      const id = index === 0 ? `parent:${node.id}` : `second:${node.id}:${parentId}`;
      edges.push({ id, source: parentId, target: node.id });
      edgeState[id] = index === 0 ? (node.rankedParent ? "ranked" : "tree") : "rejected";
    });
  }

  return {
    graph: {
      directed: true,
      nodes: state.nodes.map((node) => {
        const at = positions.get(node.id) ?? { x: 0, y: 0 };
        return { id: node.id, label: formatKey(node.key), x: at.x, y: at.y };
      }),
      edges,
    },
    view: { nodes: nodeState, edges: edgeState, numbers },
  };
}

function paintNode(node: HeapNode, rootId: string | null, focus: ReadonlySet<string>): NodeState {
  if (node.hollow) {
    return "unvisited";
  }
  if (focus.has(node.id)) {
    return "current";
  }
  if (node.id === rootId) {
    return "source";
  }
  return "visited";
}

function place(nodes: readonly HeapNode[], byId: ReadonlyMap<string, HeapNode>): Map<string, { x: number; y: number }> {
  const positions = new Map<string, { x: number; y: number }>();
  const roots = nodes.filter((node) => node.parents.length === 0);

  function treeKids(id: string): string[] {
    const node = byId.get(id);
    if (node === undefined) {
      return [];
    }
    return node.children.filter((childId) => byId.get(childId)?.parents[0] === id);
  }

  function width(id: string): number {
    const kids = treeKids(id);
    if (kids.length === 0) {
      return 1;
    }
    return kids.reduce((sum, childId) => sum + width(childId), 0);
  }

  function walk(id: string, left: number, depth: number) {
    const kids = treeKids(id);
    if (kids.length === 0) {
      positions.set(id, { x: (left + 0.5) * SLOT, y: depth * ROW });
      return;
    }
    let cursor = left;
    for (const childId of kids) {
      const childWidth = width(childId);
      walk(childId, cursor, depth + 1);
      cursor += childWidth;
    }
    const first = positions.get(kids[0] ?? "");
    const last = positions.get(kids[kids.length - 1] ?? "");
    const x = first === undefined || last === undefined ? (left + 0.5) * SLOT : (first.x + last.x) / 2;
    positions.set(id, { x, y: depth * ROW });
  }

  let forest = 0;
  for (const root of roots) {
    walk(root.id, forest, 0);
    forest += width(root.id);
  }

  let spare = 0;
  for (const node of nodes) {
    if (!positions.has(node.id)) {
      positions.set(node.id, { x: (spare + 0.5) * SLOT, y: ROW });
      spare += 1;
    }
  }
  return positions;
}
