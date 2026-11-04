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

const STEP_MS = 1000;

const opening = {
  line: null as HeapStep["line"] | null,
  title: "Hollow heap",
  text: "Insert a key or extract the minimum. Click a node to decrease its key or delete it. Decrease-key on a root only changes the key. Anywhere else it hollows the node, links a new node of the same rank with the root, and draws a dashed link from that node to the hollow one. Delete decreases the key to −∞ and then extracts the minimum.",
  extracted: null as number | null,
  focusIds: [] as string[],
  playing: false,
  frameIndex: 0,
  frameCount: 0,
};

let playbackTimer: ReturnType<typeof setInterval> | undefined;

function stopPlayback() {
  if (playbackTimer !== undefined) {
    window.clearInterval(playbackTimer);
    playbackTimer = undefined;
  }
}

export const useHollowHeapStore = defineStore("hollow-heap", {
  state: () => ({
    nodes: [] as HeapNode[],
    rootId: null as string | null,
    nextId: 1,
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
  },
  actions: {
    heap(): HeapState {
      return { nodes: this.nodes, rootId: this.rootId, nextId: this.nextId };
    },
    play(frames: HeapStep[]) {
      if (this.playing) {
        return;
      }
      stopPlayback();
      const first = frames[0];
      if (first === undefined) {
        return;
      }
      const apply = (frame: HeapStep, index: number) => {
        this.frameIndex = index;
        this.frameCount = frames.length;
        this.$patch({
          nodes: frame.state.nodes,
          rootId: frame.state.rootId,
          nextId: frame.state.nextId,
          line: frame.line,
          title: frame.title,
          text: frame.text,
          focusIds: frame.focusIds,
          extracted: frame.extracted === null ? this.extracted : frame.extracted,
        });
      };
      this.playing = frames.length > 1;
      apply(first, 0);
      if (!this.playing) {
        return;
      }
      let index = 0;
      playbackTimer = window.setInterval(() => {
        index += 1;
        const frame = frames[index];
        if (frame === undefined) {
          stopPlayback();
          this.playing = false;
          this.focusIds = [];
          return;
        }
        apply(frame, index);
      }, STEP_MS);
    },
    insert(key: number) {
      if (this.playing) {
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
        frameIndex: 0,
        frameCount: 0,
      });
    },
    extractMin() {
      if (this.playing || !this.canExtract) {
        return;
      }
      this.play(extractSteps(this.heap()));
    },
    decreaseKey(id: string, key: number) {
      if (this.playing) {
        return;
      }
      this.play(decreaseKeySteps(this.heap(), id, key));
    },
    deleteNode(id: string) {
      if (this.playing) {
        return;
      }
      this.play(deleteSteps(this.heap(), id));
    },
    clear() {
      stopPlayback();
      const fresh = emptyHeap();
      this.$patch({
        nodes: fresh.nodes,
        rootId: fresh.rootId,
        nextId: fresh.nextId,
        ...opening,
      });
    },
  },
});
