export type NodeId = string;

export interface GraphNode {
  id: NodeId;
  label: string;
  x: number;
  y: number;
}

export interface GraphEdge {
  id: string;
  source: NodeId;
  target: NodeId;
  weight?: number;
  /** A second number for min-cost flow, where the weight is the capacity. */
  cost?: number;
}

export interface Graph {
  directed: boolean;
  nodes: GraphNode[];
  edges: GraphEdge[];
}

/** What a vertex is doing in this snapshot. Algorithms name the role. The theme picks the color. */
export const NODE_STATES = ["unvisited", "frontier", "current", "visited", "source", "sink"] as const;
export type NodeState = (typeof NODE_STATES)[number];

/** What an edge is doing in this snapshot. */
export const EDGE_STATES = [
  "default",
  "tree",
  "ranked",
  "rejected",
  "plus",
  "minus",
  "flow",
  "augment",
  "cancel",
  "cut",
] as const;
export type EdgeState = (typeof EDGE_STATES)[number];

/** A queue grows at the back, a stack at the front, and a set has no end to mark. */
export type Pile = "queue" | "stack" | "set";

export interface PileItem {
  label: string;
  /** The number written for this vertex, once that entry exists. */
  value?: number;
}

/**
 * One moment of an algorithm.
 * The graph's vertices and edges stay the same for the whole trace.
 * A step only says how to color them, which line of pseudocode is active, and what the queue or stack holds.
 * `numbers` is the array drawn on the vertices. A missing entry has not been written.
 * `valueName` is that array's name, such as B or L, and is shown on the pile chips.
 */
export interface Step {
  /** One id, or several ids that light up together. */
  line: string | readonly string[];
  title: string;
  text: string;
  nodes: Record<NodeId, NodeState>;
  edges: Record<string, EdgeState>;
  numbers: Record<NodeId, number>;
  valueName: string;
  pile: Pile;
  items: PileItem[];
  /** Heading for the pile panel when "Queue" or "Stack" does not fit. */
  pileTitle?: string;
  /** Text drawn on an edge instead of its weight, such as f/c for a flow. */
  labels?: Record<string, string>;
  /** The residual network of this step. When present, the canvas can show it instead of the edges. */
  residual?: ResidualArc[];
  /** Draws each vertex this many levels above a shared baseline, such as push-relabel's heights. */
  levels?: Record<NodeId, number>;
}

/** One arc of a residual network. Backward arcs undo flow and are drawn dashed. */
export interface ResidualArc {
  id: string;
  source: NodeId;
  target: NodeId;
  capacity: number;
  /** Set in min-cost flow: cost(e) forward and −cost(e) backward. */
  cost?: number;
  backward: boolean;
  state: EdgeState;
}
