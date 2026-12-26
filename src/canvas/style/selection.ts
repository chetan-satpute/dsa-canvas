import { roundRectPath } from './draw';
import type { Rect } from './geometry';
import type { Palette } from './palette';

/** Space between a selected structure and its outline. */
export const SELECTION_PADDING = 12;
/** Outline width in screen pixels, whatever the zoom. */
const SELECTION_WIDTH = 1.5;
const RADIUS = 12;

/** The selection outline around `bounds` (world units). */
export function drawSelection(
  ctx: CanvasRenderingContext2D,
  bounds: Rect,
  zoom: number,
  p: Palette,
) {
  if (!(zoom > 0) || !Number.isFinite(zoom)) return;
  ctx.save();
  roundRectPath(ctx, padRect(bounds, SELECTION_PADDING), RADIUS);
  ctx.strokeStyle = p.active;
  ctx.lineWidth = SELECTION_WIDTH / zoom;
  ctx.setLineDash([]);
  ctx.stroke();
  ctx.restore();
}

/** `r` grown by `pad` on every side. */
export function padRect(r: Rect, pad: number): Rect {
  return { x: r.x - pad, y: r.y - pad, w: r.w + pad * 2, h: r.h + pad * 2 };
}
