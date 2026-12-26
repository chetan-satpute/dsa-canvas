import { boundaryPoint, center, type Rect } from './geometry';
import type { Palette } from './palette';

/** Space left between an edge's ends and the node outlines. */
const GAP = 3;
const WIDTH = 4;
const HEAD_LENGTH = 11;
const HEAD_HALF_WIDTH = 6.5;
/** The track ends this far before the tip, hidden under the head. */
const TRACK_INSET = HEAD_LENGTH - 3;

/**
 * A directed Ribbon edge: a thick rounded track from `from`'s outline to a
 * filled head touching `to`'s outline. Draws nothing when the nodes are too
 * close (or overlap) for a whole arrowhead between them, so an edge never
 * points backwards or pokes into its source.
 */
export function drawEdge(
  ctx: CanvasRenderingContext2D,
  from: Rect,
  to: Rect,
  p: Palette,
) {
  const cf = center(from);
  const ct = center(to);
  const dx = ct.x - cf.x;
  const dy = ct.y - cf.y;
  const distance = Math.hypot(dx, dy);
  if (!(distance > 0) || !Number.isFinite(distance)) return;
  const cos = dx / distance;
  const sin = dy / distance;

  const a = boundaryPoint(from, ct, GAP);
  const tip = boundaryPoint(to, cf, GAP);
  // Length along the from→to direction: negative once the ends have crossed.
  const length = (tip.x - a.x) * cos + (tip.y - a.y) * sin;
  if (!(length >= HEAD_LENGTH)) return;

  ctx.save();
  ctx.strokeStyle = p.line;
  ctx.fillStyle = p.line;
  ctx.lineWidth = WIDTH;
  ctx.lineCap = 'round';
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(tip.x - cos * TRACK_INSET, tip.y - sin * TRACK_INSET);
  ctx.stroke();

  const bx = tip.x - cos * HEAD_LENGTH;
  const by = tip.y - sin * HEAD_LENGTH;
  ctx.beginPath();
  ctx.moveTo(tip.x, tip.y);
  ctx.lineTo(bx - sin * HEAD_HALF_WIDTH, by + cos * HEAD_HALF_WIDTH);
  ctx.lineTo(bx + sin * HEAD_HALF_WIDTH, by - cos * HEAD_HALF_WIDTH);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
