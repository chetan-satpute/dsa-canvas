import type { Rect } from './geometry';

/**
 * Starts a new path holding one rounded rect, inset by `inset` on all sides.
 * Size never goes negative and the radius never exceeds half the shorter
 * side, so tiny or degenerate rects still draw a sensible shape.
 */
export function roundRectPath(
  ctx: CanvasRenderingContext2D,
  r: Rect,
  radius: number,
  inset = 0,
) {
  const w = Math.max(0, r.w - inset * 2);
  const h = Math.max(0, r.h - inset * 2);
  const corner = Math.max(0, Math.min(radius - inset, w / 2, h / 2));
  ctx.beginPath();
  ctx.roundRect(r.x + inset, r.y + inset, w, h, corner);
}
