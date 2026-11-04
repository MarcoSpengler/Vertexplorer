import { describe, expect, it } from "vitest";
import { decreaseKeySteps, deleteSteps, emptyHeap, extractMin, extractSteps, insert, type HeapState } from "./heap";
import { projectHeap } from "./project";

function keys(state: HeapState, key: number): number[] {
  const node = state.nodes.find((item) => item.key === key);
  if (node === undefined) {
    return [];
  }
  return node.children.map((id) => state.nodes.find((item) => item.id === id)?.key ?? Number.NaN);
}

function heapOrder(state: HeapState) {
  const byId = new Map(state.nodes.map((node) => [node.id, node]));
  for (const node of state.nodes) {
    for (const parentId of node.parents) {
      const parent = byId.get(parentId);
      expect(parent).toBeDefined();
      expect(parent?.key).toBeLessThanOrEqual(node.key);
    }
  }
}

describe("hollow heap", () => {
  it("links each insert onto one root and keeps the minimum on top", () => {
    let state = emptyHeap();
    for (const key of [14, 11, 5, 9, 0, 8, 10]) {
      state = insert(state, key).state;
      heapOrder(state);
    }

    expect(state.nodes.map((node) => node.key).sort((a, b) => a - b)).toEqual([0, 5, 8, 9, 10, 11, 14]);
    expect(state.nodes.find((node) => node.id === state.rootId)?.key).toBe(0);
    expect(keys(state, 0)).toEqual([10, 8, 5]);
    expect(keys(state, 5)).toEqual([9, 11]);
    expect(keys(state, 11)).toEqual([14]);
    expect(state.nodes.every((node) => node.rank === 0 && !node.hollow)).toBe(true);
  });

  it("extracts keys in sorted order and ranked-links equal ranks first", () => {
    let state = emptyHeap();
    for (const key of [14, 11, 5, 9, 0, 8, 10]) {
      state = insert(state, key).state;
    }

    const first = extractMin(state);
    expect(first.extracted).toBe(0);
    expect(first.state.nodes.find((node) => node.id === first.state.rootId)?.key).toBe(5);
    expect(first.state.nodes.find((node) => node.key === 5)?.rank).toBe(0);
    expect(keys(first.state, 5)).toEqual([8, 9, 11]);
    expect(keys(first.state, 8)).toEqual([10]);
    expect(first.state.nodes.find((node) => node.key === 10)?.rankedParent).toBe(true);
    expect(first.state.nodes.find((node) => node.key === 8)?.rankedParent).toBe(false);
    expect(first.state.nodes.some((node) => node.hollow)).toBe(false);
    const linked = projectHeap(first.state, []);
    const rankedEdge = linked.graph.edges.find((edge) => linked.view.edges[edge.id] === "ranked");
    expect(rankedEdge?.source).toBe(first.state.nodes.find((node) => node.key === 8)?.id);
    expect(rankedEdge?.target).toBe(first.state.nodes.find((node) => node.key === 10)?.id);

    const second = extractMin(first.state);
    expect(second.extracted).toBe(5);
    expect(second.state.nodes.find((node) => node.id === second.state.rootId)?.key).toBe(8);
    expect(second.state.nodes.find((node) => node.key === 8)?.rank).toBe(2);
    expect(keys(second.state, 8)).toEqual([9, 10]);
    expect(keys(second.state, 9)).toEqual([11]);

    const taken: number[] = [0, 5];
    state = second.state;
    while (state.rootId !== null) {
      const next = extractMin(state);
      taken.push(next.extracted ?? Number.NaN);
      state = next.state;
      heapOrder(state);
    }
    expect(taken).toEqual([0, 5, 8, 9, 10, 11, 14]);
    expect(state.nodes).toEqual([]);
  });

  it("keeps the existing root when the new key is equal", () => {
    const once = insert(emptyHeap(), 3).state;
    const twice = insert(once, 3);
    expect(twice.state.rootId).toBe(once.rootId);
    expect(twice.state.nodes).toHaveLength(2);
  });

  it("draws the root above its child and badges each node with its rank", () => {
    const inserted = insert(insert(emptyHeap(), 1).state, 4);
    const picture = projectHeap(inserted.state, inserted.focusId === null ? [] : [inserted.focusId]);
    const root = picture.graph.nodes.find((node) => node.id === inserted.state.rootId);
    const child = picture.graph.nodes.find((node) => node.id !== inserted.state.rootId);
    expect(root).toBeDefined();
    expect(child).toBeDefined();
    expect(root?.y).toBeLessThan(child?.y ?? 0);
    expect(picture.view.nodes[inserted.state.rootId ?? ""]).toBe("source");
    expect(picture.view.nodes[inserted.focusId ?? ""]).toBe("current");
    expect(picture.view.numbers[root?.id ?? ""]).toBe(0);
    expect(picture.graph.edges[0]?.source).toBe(root?.id);
    expect(picture.graph.edges[0]?.target).toBe(child?.id);
  });

  it("draws each new child to the left of the older children", () => {
    const state = insert(insert(insert(emptyHeap(), 1).state, 4).state, 6).state;
    expect(keys(state, 1)).toEqual([6, 4]);
    const picture = projectHeap(state, []);
    const newer = picture.graph.nodes.find((node) => node.label === "6");
    const older = picture.graph.nodes.find((node) => node.label === "4");
    expect(newer?.x).toBeLessThan(older?.x ?? 0);
  });

  it("plays extract-min as hollow, destroy, then one link at a time", () => {
    let state = emptyHeap();
    for (const key of [14, 11, 5, 9, 0, 8, 10]) {
      state = insert(state, key).state;
    }

    const steps = extractSteps(state);
    expect(steps.map((step) => step.line)).toEqual([
      "extract-hollow",
      "extract-destroy",
      "extract-ranked",
      "extract-link",
    ]);
    const hollow = steps[0]?.state.nodes.find((node) => node.key === 0);
    expect(hollow?.hollow).toBe(true);
    expect(hollow?.children).toHaveLength(3);
    expect(steps[0]?.state.nodes).toHaveLength(7);
    expect(steps[1]?.state.nodes.some((node) => node.key === 0)).toBe(false);
    expect(steps[2]?.text).toContain("10");
    expect(steps[2]?.text).toContain("8");
    expect(steps[2]?.state.nodes.find((node) => node.key === 8)?.rank).toBe(1);
    expect(steps[3]?.state.nodes.find((node) => node.id === steps[3]?.state.rootId)?.key).toBe(5);
    expect(extractMin(state).state).toEqual(steps[3]?.state);

    const again = extractSteps(extractMin(state).state);
    expect(again.map((step) => step.line)).toEqual([
      "extract-hollow",
      "extract-destroy",
      "extract-ranked",
      "extract-ranked",
    ]);
    expect(again[again.length - 1]?.state.nodes.find((node) => node.key === 8)?.rank).toBe(2);
  });

  it("hollows a non-root on decrease-key and points a dashed link at that node", () => {
    let state = emptyHeap();
    for (const key of [6, 8, 1]) {
      state = insert(state, key).state;
    }
    const target = state.nodes.find((node) => node.key === 6);
    const rootId = state.rootId ?? "";
    expect(target).toBeDefined();
    const steps = decreaseKeySteps(state, target?.id ?? "", 2);
    const next = steps[0]?.state;
    expect(steps[0]?.line).toBe("decrease-hollow");
    expect(next).toBeDefined();
    if (next === undefined || target === undefined) {
      return;
    }
    const hollow = next.nodes.find((node) => node.id === target.id);
    const fresh = next.nodes.find((node) => node.key === 2);
    const grandchild = next.nodes.find((node) => node.key === 8);
    expect(hollow?.hollow).toBe(true);
    expect(hollow?.key).toBe(6);
    expect(hollow?.parents).toEqual([rootId, fresh?.id]);
    expect(fresh?.parents).toEqual([rootId]);
    expect(fresh?.rank).toBe(target.rank);
    expect(grandchild?.parents).toEqual([target.id]);
    expect(keys(next, 1)).toEqual([2, 6]);
    expect(next.rootId).toBe(rootId);
    heapOrder(next);
    const picture = projectHeap(next, []);
    const second = picture.graph.edges.find((edge) => picture.view.edges[edge.id] === "rejected");
    expect(second?.source).toBe(fresh?.id);
    expect(second?.target).toBe(hollow?.id);
    const freshAt = picture.graph.nodes.find((node) => node.id === fresh?.id);
    const hollowAt = picture.graph.nodes.find((node) => node.id === hollow?.id);
    expect(freshAt?.x).toBeLessThan(hollowAt?.x ?? 0);

    const taken = extractMin(next);
    expect(taken.extracted).toBe(1);
    expect(taken.state.nodes.some((node) => node.id === target.id && node.hollow)).toBe(true);
    expect(taken.state.nodes.find((node) => node.id === taken.state.rootId)?.key).toBe(2);
  });

  it("only changes the key when decrease-key hits the root", () => {
    const state = insert(emptyHeap(), 4).state;
    const rootId = state.rootId ?? "";
    const steps = decreaseKeySteps(state, rootId, 1);
    expect(steps).toHaveLength(1);
    expect(steps[0]?.line).toBe("decrease-root");
    expect(steps[0]?.state.nodes.map((node) => [node.id, node.key])).toEqual([[rootId, 1]]);
    expect(() => decreaseKeySteps(state, rootId, 4)).toThrow(/smaller/);
  });

  it("deletes a node by decreasing it to −∞ and then extracting the minimum", () => {
    let state = emptyHeap();
    for (const key of [6, 8, 1]) {
      state = insert(state, key).state;
    }
    const child = state.nodes.find((node) => node.key === 6);
    const steps = deleteSteps(state, child?.id ?? "");
    expect(steps[0]?.line).toBe("delete");
    expect(steps[0]?.text).toContain("−∞");
    const last = steps[steps.length - 1]?.state;
    expect(last?.nodes.some((node) => node.key === Number.NEGATIVE_INFINITY)).toBe(false);
    expect(last?.nodes.some((node) => node.id === child?.id && node.hollow)).toBe(true);
    expect(last?.nodes.find((node) => node.id === last.rootId)?.key).toBe(1);

    const root = insert(emptyHeap(), 4).state;
    const removed = deleteSteps(root, root.rootId ?? "");
    expect(removed.map((step) => step.line)).toEqual(["delete", "extract-hollow", "extract-destroy"]);
    expect(removed[removed.length - 1]?.state.nodes).toEqual([]);
  });

  it("hollows the only node and then leaves the heap empty", () => {
    const steps = extractSteps(insert(emptyHeap(), 4).state);
    expect(steps.map((step) => step.line)).toEqual(["extract-hollow", "extract-destroy"]);
    expect(steps[1]?.state.nodes).toEqual([]);
    expect(steps[1]?.text).toContain("empty");
  });
});
