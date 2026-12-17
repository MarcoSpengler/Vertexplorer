import type { GraphEdge } from "../../core/types";

export const NODE_RADIUS = 28;

export interface Point {
  x: number;
  y: number;
}

export type EdgeRoute = "straight" | "curved" | "loop";

export function pointOnCircle(center: Point, toward: Point, radius: number): Point {
  const dx = toward.x - center.x;
  const dy = toward.y - center.y;
  const distance = Math.hypot(dx, dy);
  if (distance === 0) {
    return { x: center.x + radius, y: center.y };
  }
  return {
    x: center.x + (dx / distance) * radius,
    y: center.y + (dy / distance) * radius,
  };
}

/** Antiparallel edges bow to opposite sides. A self-loop is its own route. */
export function routeForEdge(
  edge: GraphEdge,
  edges: readonly GraphEdge[],
): { route: EdgeRoute; side: 1 | -1 } {
  if (edge.source === edge.target) {
    return { route: "loop", side: 1 };
  }
  const reverse = edges.some(
    (other) =>
      other.id !== edge.id && other.source === edge.target && other.target === edge.source,
  );
  if (!reverse) {
    return { route: "straight", side: 1 };
  }
  return { route: "curved", side: edge.source < edge.target ? 1 : -1 };
}

/**
 * If the straight line from a to b passes too close to one of `others`, which side to bow to and
 * how far, so the curve clears every such vertex (label included). Returns null when the line is clear.
 */
export function bendAround(
  a: Point,
  b: Point,
  others: readonly Point[],
  radius = NODE_RADIUS,
): { side: 1 | -1; bend: number } | null {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const length = Math.hypot(dx, dy) || 1;
  const clearance = radius + 16;
  // Signed distance from the line (positive = the side the curve bows to with side 1) and position along it.
  const near = others
    .map((point) => ({
      along: ((point.x - a.x) * dx + (point.y - a.y) * dy) / (length * length),
      offset: (dx * (point.y - a.y) - dy * (point.x - a.x)) / length,
    }))
    .filter((p) => p.along > 0.05 && p.along < 0.95 && Math.abs(p.offset) < clearance);
  const first = near[0];
  if (first === undefined) {
    return null;
  }
  const side = first.offset > 0 ? -1 : 1;
  // A quadratic curve bowed by `bend` sits 2t(1-t)·bend away from the line at position t.
  const bend = Math.max(
    ...near.map((p) => (clearance + p.offset * side) / (2 * p.along * (1 - p.along))),
  );
  return { side, bend: Math.min(bend, 400) };
}

export interface DrawnEdge {
  d: string;
  label: Point;
}

const CURVE = 42;

export function drawEdge(
  source: Point,
  target: Point,
  route: EdgeRoute,
  side: 1 | -1,
  bend = CURVE,
  radius = NODE_RADIUS,
): DrawnEdge {
  if (route === "loop") {
    const start = pointOnCircle(source, { x: source.x - radius, y: source.y - radius }, radius);
    const end = pointOnCircle(source, { x: source.x + radius, y: source.y - radius }, radius);
    const lift = radius + 46;
    return {
      d: `M ${start.x} ${start.y} C ${source.x - lift} ${source.y - lift}, ${source.x + lift} ${source.y - lift}, ${end.x} ${end.y}`,
      label: { x: source.x, y: source.y - lift },
    };
  }

  const start = pointOnCircle(source, target, radius);
  const end = pointOnCircle(target, source, radius);
  if (route === "straight") {
    const dx = target.x - source.x;
    const dy = target.y - source.y;
    const distance = Math.hypot(dx, dy) || 1;
    return {
      d: `M ${start.x} ${start.y} L ${end.x} ${end.y}`,
      label: {
        x: (start.x + end.x) / 2 + (-dy / distance) * 14,
        y: (start.y + end.y) / 2 + (dx / distance) * 14,
      },
    };
  }

  const dx = target.x - source.x;
  const dy = target.y - source.y;
  const distance = Math.hypot(dx, dy) || 1;
  const control = {
    x: (source.x + target.x) / 2 + (-dy / distance) * bend * side,
    y: (source.y + target.y) / 2 + (dx / distance) * bend * side,
  };
  const curveStart = pointOnCircle(source, control, radius);
  const curveEnd = pointOnCircle(target, control, radius);
  return {
    d: `M ${curveStart.x} ${curveStart.y} Q ${control.x} ${control.y} ${curveEnd.x} ${curveEnd.y}`,
    label: {
      x: 0.25 * curveStart.x + 0.5 * control.x + 0.25 * curveEnd.x,
      y: 0.25 * curveStart.y + 0.5 * control.y + 0.25 * curveEnd.y,
    },
  };
}
