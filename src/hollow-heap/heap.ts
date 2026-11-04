/**
 * Hollow heap, following the lecture operations.
 * Insert links a new rank-0 node with the minimum root. Decrease-key on a root
 * only changes its key. Decrease-key anywhere else hollows the node, links a
 * new node of the same rank with the root, and makes that node a second parent
 * of the hollow node. Delete decreases the key to −∞ and then extracts the minimum.
 * Extract-min hollows the minimum root, destroys hollow roots, ranked-links
 * roots that share a rank, then links until one root remains.
 */

export interface HeapNode {
  id: string;
  key: number;
  rank: number;
  hollow: boolean;
  /** First parent, then the optional second parent. */
  parents: string[];
  /** The edge to the first parent was made by a ranked link. */
  rankedParent: boolean;
  children: string[];
}

export interface HeapState {
  nodes: HeapNode[];
  rootId: string | null;
  nextId: number;
}

export interface HeapChange {
  state: HeapState;
  focusId: string | null;
  title: string;
  text: string;
  extracted: number | null;
}

export type HeapLine =
  | "insert"
  | "extract-hollow"
  | "extract-destroy"
  | "extract-ranked"
  | "extract-link"
  | "decrease-root"
  | "decrease-hollow"
  | "delete";

/** One visible moment of extract-min: hollow, one destruction, or one link. */
export interface HeapStep {
  state: HeapState;
  focusIds: string[];
  line: HeapLine;
  title: string;
  text: string;
  /** Null keeps whatever value was extracted before this step. */
  extracted: number | null;
}

export function emptyHeap(): HeapState {
  return { nodes: [], rootId: null, nextId: 1 };
}

export function formatKey(key: number): string {
  if (key === Number.NEGATIVE_INFINITY) {
    return "−∞";
  }
  return String(key);
}

export function insert(state: HeapState, key: number): HeapChange {
  const heap = load(state);
  const anchor = minimumFullRoot(heap);
  const id = String(heap.nextId);
  heap.nextId += 1;
  const node: HeapNode = { id, key, rank: 0, hollow: false, parents: [], children: [], rankedParent: false };
  heap.nodes.set(id, node);

  let winnerId = id;
  if (anchor !== undefined) {
    winnerId = link(heap, anchor.id, id, false);
  }

  const label = formatKey(key);
  const winner = must(heap, winnerId);
  const text =
    anchor === undefined
      ? `Inserted ${label} as the only node. It is the root, and its rank is 0.`
      : winnerId === id
        ? `Inserted ${label}. It is smaller than the previous root, so it becomes the root and the previous root hangs under it. Link does not increase rank.`
        : key === winner.key
          ? `Inserted ${label} as a child of the root. The keys are equal, so the existing root stays. Link does not increase rank.`
          : `Inserted ${label} as a child of the root ${formatKey(winner.key)}. The smaller key stays on top. Link does not increase rank.`;
  const alongside = soleRoot(heap) === null ? " The other roots stay beside this link." : "";

  return {
    state: save(heap, soleRoot(heap)),
    focusId: id,
    title: `Inserted ${label}`,
    text: `${text}${alongside}`,
    extracted: null,
  };
}

export function decreaseKeySteps(state: HeapState, id: string, key: number): HeapStep[] {
  const heap = load(state);
  const node = must(heap, id);
  if (node.hollow) {
    throw new Error("That node is hollow, so it holds no key.");
  }
  if (!(key < node.key)) {
    throw new Error(`The new key must be smaller than ${formatKey(node.key)}.`);
  }
  const before = formatKey(node.key);
  const after = formatKey(key);
  if (node.parents.length === 0) {
    node.key = key;
    return [
      {
        state: cloneHeap(heap, soleRoot(heap)),
        focusIds: [node.id],
        line: "decrease-root",
        title: `Decreased ${before}`,
        text: `Decreased the root from ${before} to ${after}. A root only changes its key.`,
        extracted: null,
      },
    ];
  }
  const created = applyDecrease(heap, node, key);
  const createdNode = must(heap, created);
  const parentId = createdNode.parents[0];
  const placed =
    parentId === undefined
      ? `It is smaller than the previous root, so it becomes the root.`
      : `It becomes a child of the root ${formatKey(must(heap, parentId).key)}.`;
  return [
    {
      state: cloneHeap(heap, soleRoot(heap)),
      focusIds: [node.id, created],
      line: "decrease-hollow",
      title: `Decreased ${before}`,
      text: `Decreased ${before} to ${after}. The old node is hollow and keeps its place. A new node holds ${after} at the same rank. ${placed} A dashed link runs from ${after} to the hollow node.`,
      extracted: null,
    },
  ];
}

export function deleteSteps(state: HeapState, id: string): HeapStep[] {
  const heap = load(state);
  const node = must(heap, id);
  if (node.hollow) {
    throw new Error("That node is hollow, so it holds no key.");
  }
  const removed = node.key;
  const label = formatKey(removed);
  const wasRoot = node.parents.length === 0;
  const created = applyDecrease(heap, node, Number.NEGATIVE_INFINITY);
  const intro: HeapStep = {
    state: cloneHeap(heap, soleRoot(heap)),
    focusIds: created === node.id ? [node.id] : [node.id, created],
    line: "delete",
    title: `Delete ${label}`,
    text: wasRoot
      ? `Delete decreases the root ${label} to −∞. Extract-min then removes that minimum.`
      : `Delete decreases ${label} to −∞. The old node is hollow and keeps its place. A new node holds −∞, becomes the root, and a dashed link runs from it to the hollow node. Extract-min then removes −∞.`,
    extracted: removed,
  };
  const rest = extractSteps(intro.state).map((step) => ({ ...step, extracted: removed }));
  return [intro, ...rest];
}

export function extractSteps(state: HeapState): HeapStep[] {
  const heap = load(state);
  const root = minimumFullRoot(heap);
  if (root === undefined) {
    throw new Error("The heap is empty.");
  }
  const spared = fullRootNodes(heap)
    .map((node) => node.id)
    .filter((id) => id !== root.id);
  const value = root.key;
  const label = formatKey(value);
  const steps: HeapStep[] = [];
  root.hollow = true;
  steps.push({
    state: cloneHeap(heap, null),
    focusIds: [root.id],
    line: "extract-hollow",
    title: `Hollow ${label}`,
    text: `The minimum is ${label}. The root is hollowed, and that key is what extract-min returns. The node stays until hollow roots are destroyed.`,
    extracted: value,
  });

  const fullRoots: string[] = [];
  destroyHollowRoots(heap, root.id, fullRoots, (destroyedKey, freed, childCount) => {
    const destroyed = formatKey(destroyedKey);
    const freedNodes = freed.map((id) => must(heap, id));
    const names = freedNodes.map((node) => formatKey(node.key));
    const text =
      childCount === 0
        ? `Destroyed the hollow root ${destroyed}. It had no children.`
        : names.length === 0
          ? `Destroyed the hollow root ${destroyed}. Its children still have another parent.`
          : `Destroyed the hollow root ${destroyed}. ${listKeys(names)} ${names.length === 1 ? "is a root now" : "are roots now"}.`;
    steps.push({
      state: cloneHeap(heap, soleRoot(heap), fullRoots),
      focusIds: freedNodes.map((node) => node.id),
      line: "extract-destroy",
      title: `Destroyed ${destroyed}`,
      text,
      extracted: value,
    });
  });

  const recordLink = (note: LinkNote) => {
    steps.push(linkStep(heap, note, value, fullRoots));
  };
  for (const id of spared) {
    const node = heap.nodes.get(id);
    if (node !== undefined && !node.hollow && node.parents.length === 0 && !fullRoots.includes(id)) {
      fullRoots.push(id);
    }
  }
  rankedLink(heap, fullRoots, recordLink);
  linkRemaining(heap, fullRoots, recordLink);

  const last = steps[steps.length - 1];
  if (last !== undefined) {
    const next = last.state.rootId === null ? undefined : last.state.nodes.find((node) => node.id === last.state.rootId);
    last.text += next === undefined ? " The heap is empty." : ` The new minimum is ${formatKey(next.key)}.`;
  }
  return steps;
}

export function extractMin(state: HeapState): HeapChange {
  const steps = extractSteps(state);
  const last = steps[steps.length - 1];
  if (last === undefined) {
    throw new Error("The heap is empty.");
  }
  const removed = steps.filter((step) => step.line === "extract-destroy").length;
  const ranked = steps.filter((step) => step.line === "extract-ranked").length;
  const plain = steps.filter((step) => step.line === "extract-link").length;
  const extracted = last.extracted;
  if (extracted === null) {
    throw new Error("The heap is empty.");
  }
  const nextKey =
    last.state.rootId === null ? undefined : last.state.nodes.find((node) => node.id === last.state.rootId)?.key;
  return {
    state: last.state,
    focusId: last.state.rootId,
    title: `Extracted ${formatKey(extracted)}`,
    text: describeExtract(formatKey(extracted), removed, ranked, plain, nextKey),
    extracted,
  };
}

function describeExtract(
  label: string,
  removed: number,
  ranked: number,
  plain: number,
  nextKey: number | undefined,
): string {
  if (nextKey === undefined && ranked === 0 && plain === 0) {
    return `Removed ${label}. It was the only node, so hollowing it and destroying that hollow root leaves the heap empty.`;
  }
  const parts = [
    `Removed ${label}. The root was hollowed, and ${removed} hollow ${removed === 1 ? "root was" : "roots were"} destroyed.`,
  ];
  if (ranked > 0) {
    parts.push(
      ranked === 1
        ? "Ranked link ran once and raised the winner's rank by 1."
        : `Ranked link ran ${ranked} times. Each one raises the winner's rank by 1.`,
    );
  }
  if (plain > 0) {
    parts.push(
      plain === 1
        ? "The remaining roots had different ranks, so one ordinary link joined them without changing rank."
        : `The remaining roots had different ranks, so link ran ${plain} times without changing rank.`,
    );
  }
  parts.push(nextKey === undefined ? "The heap is empty." : `The new minimum is ${formatKey(nextKey)}.`);
  return parts.join(" ");
}

interface MutableHeap {
  nodes: Map<string, HeapNode>;
  nextId: number;
}

function load(state: HeapState): MutableHeap {
  return {
    nextId: state.nextId,
    nodes: new Map(
      state.nodes.map((node) => [
        node.id,
        { ...node, parents: [...node.parents], children: [...node.children] },
      ]),
    ),
  };
}

function save(heap: MutableHeap, rootId: string | null): HeapState {
  return cloneHeap(heap, rootId);
}

function cloneHeap(heap: MutableHeap, rootId: string | null, rootOrder?: readonly string[]): HeapState {
  const copies = new Map(
    [...heap.nodes.values()].map((node) => [
      node.id,
      { ...node, parents: [...node.parents], children: [...node.children] },
    ]),
  );
  const nodes: HeapNode[] = [];
  const used = new Set<string>();
  for (const id of rootOrder ?? []) {
    const node = copies.get(id);
    if (node !== undefined && !used.has(id)) {
      nodes.push(node);
      used.add(id);
    }
  }
  for (const [id, node] of copies) {
    if (!used.has(id)) {
      nodes.push(node);
    }
  }
  return { rootId, nextId: heap.nextId, nodes };
}

function fullRootNodes(heap: MutableHeap): HeapNode[] {
  return [...heap.nodes.values()].filter((node) => !node.hollow && node.parents.length === 0);
}

function minimumFullRoot(heap: MutableHeap): HeapNode | undefined {
  const roots = fullRootNodes(heap);
  roots.sort((left, right) => left.key - right.key || Number(left.id) - Number(right.id));
  return roots[0];
}

/**
 * Hollow a non-root and link a new node of the same rank with its tree root.
 * The new node is a second parent of the hollow node itself. A root only changes its key.
 * Returns the id of the node that now holds the key.
 */
function applyDecrease(heap: MutableHeap, node: HeapNode, key: number): string {
  if (node.parents.length === 0) {
    node.key = key;
    return node.id;
  }
  const root = treeRoot(heap, node);
  const id = String(heap.nextId);
  heap.nextId += 1;
  const created: HeapNode = {
    id,
    key,
    rank: node.rank,
    hollow: false,
    parents: [],
    children: [],
    rankedParent: false,
  };
  heap.nodes.set(id, created);
  node.hollow = true;
  if (!node.parents.includes(id) && node.parents.length < 2) {
    node.parents.push(id);
    created.children.push(node.id);
  }
  link(heap, root.id, id, false);
  return id;
}

/** The root of this node's tree, following first parents only. */
function treeRoot(heap: MutableHeap, node: HeapNode): HeapNode {
  let current = node;
  const seen = new Set<string>();
  while (!seen.has(current.id)) {
    seen.add(current.id);
    const parentId = current.parents[0];
    if (parentId === undefined) {
      return current;
    }
    const parent = heap.nodes.get(parentId);
    if (parent === undefined) {
      return current;
    }
    current = parent;
  }
  return current;
}

/** The single full root, or null while the heap is a forest or only a hollow root remains. */
function soleRoot(heap: MutableHeap): string | null {
  let found: string | null = null;
  for (const node of heap.nodes.values()) {
    if (node.hollow || node.parents.length > 0) {
      continue;
    }
    if (found !== null) {
      return null;
    }
    found = node.id;
  }
  return found;
}

function listKeys(keys: readonly string[]): string {
  if (keys.length <= 1) {
    return keys[0] ?? "";
  }
  if (keys.length === 2) {
    return `${keys[0]} and ${keys[1]}`;
  }
  return `${keys.slice(0, -1).join(", ")}, and ${keys[keys.length - 1]}`;
}

interface LinkNote {
  ranked: boolean;
  winnerId: string;
  loserId: string;
  /** Rank of the winner before a ranked link increments it. */
  winnerRank: number;
  loserRank: number;
}

function linkStep(heap: MutableHeap, note: LinkNote, extracted: number, roots: readonly string[]): HeapStep {
  const winner = must(heap, note.winnerId);
  const loser = must(heap, note.loserId);
  const winnerLabel = formatKey(winner.key);
  const loserLabel = formatKey(loser.key);
  const comparison =
    winner.key === loser.key
      ? `The keys are equal, so ${winnerLabel} stays on top.`
      : `${winnerLabel} is smaller, so it stays on top.`;
  const text = note.ranked
    ? `Ranked link joined ${winnerLabel} and ${loserLabel}. Both had rank ${note.winnerRank}. ${comparison} The rank of ${winnerLabel} is now ${note.winnerRank + 1}.`
    : `Link joined ${winnerLabel} and ${loserLabel}. Their ranks are ${note.winnerRank} and ${note.loserRank}, so this link does not change rank. ${comparison}`;
  return {
    state: cloneHeap(heap, soleRoot(heap), roots),
    focusIds: [note.winnerId, note.loserId],
    line: note.ranked ? "extract-ranked" : "extract-link",
    title: note.ranked ? "Ranked link" : "Link",
    text,
    extracted,
  };
}

function must(heap: MutableHeap, id: string): HeapNode {
  const node = heap.nodes.get(id);
  if (node === undefined) {
    throw new Error(`Missing hollow-heap node ${id}.`);
  }
  return node;
}

/** The smaller key becomes the parent. Equal keys keep the left root. The new child is the leftmost. */
function link(heap: MutableHeap, leftId: string, rightId: string, ranked: boolean): string {
  const left = must(heap, leftId);
  const right = must(heap, rightId);
  const parent = right.key < left.key ? right : left;
  const child = parent.id === left.id ? right : left;
  child.parents = [parent.id];
  child.rankedParent = ranked;
  parent.children.unshift(child.id);
  if (ranked) {
    parent.rank += 1;
  }
  return parent.id;
}

function destroyHollowRoots(
  heap: MutableHeap,
  startId: string,
  fullRoots: string[],
  onDestroyed?: (destroyedKey: number, freed: readonly string[], childCount: number) => void,
): number {
  const pending = [startId];
  let removed = 0;
  while (pending.length > 0) {
    const id = pending.shift();
    if (id === undefined) {
      break;
    }
    const node = heap.nodes.get(id);
    if (node === undefined || !node.hollow || node.parents.length > 0) {
      continue;
    }
    const childCount = node.children.length;
    const destroyedKey = node.key;
    const freed: string[] = [];
    for (const childId of [...node.children]) {
      const child = heap.nodes.get(childId);
      if (child === undefined) {
        continue;
      }
      child.parents = child.parents.filter((parentId) => parentId !== id);
      if (child.parents.length === 0) {
        if (child.hollow) {
          pending.push(childId);
        } else {
          fullRoots.push(childId);
          freed.push(childId);
        }
      }
    }
    heap.nodes.delete(id);
    removed += 1;
    onDestroyed?.(destroyedKey, freed, childCount);
  }
  return removed;
}

/** The leftmost pair of equal rank. Scanning proceeds from left to right. */
function leftmostEqualRank(heap: MutableHeap, roots: readonly string[]): [number, number] | undefined {
  const seen = new Map<number, number>();
  for (let index = 0; index < roots.length; index += 1) {
    const id = roots[index];
    if (id === undefined) {
      continue;
    }
    const rank = must(heap, id).rank;
    const previous = seen.get(rank);
    if (previous !== undefined) {
      return [previous, index];
    }
    seen.set(rank, index);
  }
  return undefined;
}

/** The winner stays at the left root's place. The right root is removed. */
function replacePair(roots: string[], leftIndex: number, rightIndex: number, winner: string) {
  const next = roots.filter((_, index) => index !== leftIndex && index !== rightIndex);
  next.splice(leftIndex, 0, winner);
  roots.length = 0;
  roots.push(...next);
}

/** Pair full roots of equal rank until every remaining root has a distinct rank. */
function rankedLink(heap: MutableHeap, roots: string[], onLink?: (note: LinkNote) => void): number {
  let times = 0;
  while (roots.length > 1) {
    const pair = leftmostEqualRank(heap, roots);
    if (pair === undefined) {
      break;
    }
    const [leftIndex, rightIndex] = pair;
    const first = roots[leftIndex];
    const second = roots[rightIndex];
    if (first === undefined || second === undefined) {
      break;
    }
    const leftRank = must(heap, first).rank;
    const rightRank = must(heap, second).rank;
    const winner = link(heap, first, second, true);
    replacePair(roots, leftIndex, rightIndex, winner);
    onLink?.(linkNote(true, winner, first, second, leftRank, rightRank));
    times += 1;
  }
  return times;
}

/** Hang the two leftmost roots under the smaller key, then repeat. */
function linkRemaining(heap: MutableHeap, roots: string[], onLink?: (note: LinkNote) => void): number {
  let times = 0;
  while (roots.length > 1) {
    const first = roots[0];
    const second = roots[1];
    if (first === undefined || second === undefined) {
      break;
    }
    const leftRank = must(heap, first).rank;
    const rightRank = must(heap, second).rank;
    const winner = link(heap, first, second, false);
    replacePair(roots, 0, 1, winner);
    onLink?.(linkNote(false, winner, first, second, leftRank, rightRank));
    times += 1;
  }
  return times;
}

function linkNote(
  ranked: boolean,
  winnerId: string,
  first: string,
  second: string,
  leftRank: number,
  rightRank: number,
): LinkNote {
  const loserId = winnerId === first ? second : first;
  return {
    ranked,
    winnerId,
    loserId,
    winnerRank: winnerId === first ? leftRank : rightRank,
    loserRank: winnerId === first ? rightRank : leftRank,
  };
}

