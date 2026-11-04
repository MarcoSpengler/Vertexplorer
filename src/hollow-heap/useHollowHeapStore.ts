import { defineStore } from "pinia";
import {
  decreaseKeySteps,
  deleteSteps,
  emptyHeap,
  extractSteps,
  insert as insertHeap,
  type HeapNode,
  type HeapState,
  type HeapStep,
} from "./heap";

const opening = {
  line: null as HeapStep["line"] | null,
  title: "Hollow heap",
  text: "Insert a key or extract the minimum. Click a node to decrease its key or delete it. Decrease-key on a root only changes the key. Anywhere else it hollows the node, links a new node of the same rank with the root, and draws a dashed link from that node to the hollow one. Delete decreases the key to −∞ and then extracts the minimum.",
  extracted: null as number | null,
  focusIds: [] as string[],
  playing: false,
  frameIndex: 0,
};

function extractedAt(frames: readonly HeapStep[], index: number, base: number | null): number | null {
  let value = base;
  for (let cursor = 0; cursor <= index; cursor += 1) {
    const step = frames[cursor];
    if (step !== undefined && step.extracted !== null) {
      value = step.extracted;
    }
  }
  return value;
}

export const useHollowHeapStore = defineStore("hollow-heap", {
  state: () => ({
    nodes: [] as HeapNode[],
    rootId: null as string | null,
    nextId: 1,
    frames: [] as HeapStep[],
    /** Extracted value from before the current operation, kept when a frame leaves it unchanged. */
    baseExtracted: null as number | null,
    ...opening,
  }),
  getters: {
    minimum(state): number | null {
      const roots = state.nodes.filter((node) => !node.hollow && node.parents.length === 0);
      if (roots.length > 0) {
        return Math.min(...roots.map((node) => node.key));
      }
      return state.nodes.find((node) => node.hollow && node.parents.length === 0)?.key ?? null;
    },
    canExtract(state): boolean {
      return state.nodes.some((node) => !node.hollow && node.parents.length === 0);
    },
    /** True while autoplay is running or the visible step is earlier than the operation's result. */
    held(state): boolean {
      return state.playing || (state.frames.length > 1 && state.frameIndex < state.frames.length - 1);
    },
  },
  actions: {
    heap(): HeapState {
      return { nodes: this.nodes, rootId: this.rootId, nextId: this.nextId };
    },
    showFrame(index: number) {
      const frame = this.frames[index];
      if (frame === undefined) {
        return;
      }
      this.$patch({
        frameIndex: index,
        nodes: frame.state.nodes,
        rootId: frame.state.rootId,
        nextId: frame.state.nextId,
        line: frame.line,
        title: frame.title,
        text: frame.text,
        focusIds: frame.focusIds,
        extracted: extractedAt(this.frames, index, this.baseExtracted),
      });
    },
    setFrame(index: number) {
      const last = Math.max(this.frames.length - 1, 0);
      this.playing = false;
      this.showFrame(Math.min(Math.max(index, 0), last));
    },
    togglePlay() {
      if (this.playing) {
        this.playing = false;
        return;
      }
      if (this.frames.length < 2) {
        return;
      }
      if (this.frameIndex >= this.frames.length - 1) {
        this.showFrame(0);
      }
      this.playing = true;
    },
    pause() {
      this.playing = false;
    },
    play(frames: HeapStep[]) {
      if (this.playing || frames.length === 0) {
        return;
      }
      this.baseExtracted = this.extracted;
      this.frames = frames;
      this.playing = frames.length > 1;
      this.showFrame(0);
    },
    insert(key: number) {
      if (this.held) {
        return;
      }
      const change = insertHeap(
        { nodes: this.nodes, rootId: this.rootId, nextId: this.nextId },
        key,
      );
      this.$patch({
        nodes: change.state.nodes,
        rootId: change.state.rootId,
        nextId: change.state.nextId,
        line: "insert",
        title: change.title,
        text: change.text,
        focusIds: change.focusId === null ? [] : [change.focusId],
        extracted: this.extracted,
        frames: [],
        frameIndex: 0,
      });
    },
    extractMin() {
      if (this.held || !this.canExtract) {
        return;
      }
      this.play(extractSteps(this.heap()));
    },
    decreaseKey(id: string, key: number) {
      if (this.held) {
        return;
      }
      this.play(decreaseKeySteps(this.heap(), id, key));
    },
    deleteNode(id: string) {
      if (this.held) {
        return;
      }
      this.play(deleteSteps(this.heap(), id));
    },
    clear() {
      const fresh = emptyHeap();
      this.$patch({
        nodes: fresh.nodes,
        rootId: fresh.rootId,
        nextId: fresh.nextId,
        frames: [],
        baseExtracted: null,
        ...opening,
      });
    },
  },
});
