import type { Point } from '../camera';

export type Rect = { x: number; y: number; w: number; h: number };

export function center(r: Rect): Point {
  return { x: r.x + r.w / 2, y: r.y + r.h / 2 };
}

/** Whether `p` is inside `r`, or within `slop` of its edge. */
export function containsPoint(r: Rect, p: Point, slop = 0): boolean {
  return (
    p.x >= r.x - slop &&
    p.x <= r.x + r.w + slop &&
    p.y >= r.y - slop &&
    p.y <= r.y + r.h + slop
  );
}

/** The smallest rect holding both. */
export function unionRect(a: Rect, b: Rect): Rect {
  const x = Math.min(a.x, b.x);
  const y = Math.min(a.y, b.y);
  return {
    x,
    y,
    w: Math.max(a.x + a.w, b.x + b.w) - x,
    h: Math.max(a.y + a.h, b.y + b.h) - y,
  };
}

/** A rect of the given size centered on `c`. */
export function rectAt(c: Point, w: number, h: number): Rect {
  return { x: c.x - w / 2, y: c.y - h / 2, w, h };
}

/**
 * Where the ray from the rect's center toward `toward` leaves the rect, plus
 * `gap` further along the ray. Edges start and end here so they meet the node
 * outline, not its middle. (Treats corners as square: at most a few px off on
 * a rounded corner.) A target that isn't finite gives the center. The gap
 * isn't clamped: a negative gap moves inside the rect.
 */
export function boundaryPoint(r: Rect, toward: Point, gap = 0): Point {
  const c = center(r);
  const dx = toward.x - c.x;
  const dy = toward.y - c.y;
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) return c;
  if (dx === 0 && dy === 0) return c;
  const sx = dx === 0 ? Infinity : r.w / 2 / Math.abs(dx);
  const sy = dy === 0 ? Infinity : r.h / 2 / Math.abs(dy);
  const t = Math.min(sx, sy) + gap / Math.hypot(dx, dy);
  return { x: c.x + dx * t, y: c.y + dy * t };
}
