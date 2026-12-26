import type { Rect } from './geometry';
import { font, type Palette } from './palette';

export type LabelSide = 'above' | 'below';

export const LABEL_FONT = font(14);
/** Distance between stacked labels' baselines. */
export const LABEL_LINE_HEIGHT = 17;
/** Space between the node and its nearest label. */
export const LABEL_GAP = 8;

/**
 * Labels centered above or below a node, in Ubuntu Mono, one per line. The
 * first label sits nearest the node and the rest stack away from it (upwards
 * above, downwards below). Empty labels are skipped without leaving a gap.
 */
export function drawLabels(
  ctx: CanvasRenderingContext2D,
  node: Rect,
  labels: readonly string[],
  side: LabelSide,
  p: Palette,
) {
  const lines = labels.filter(Boolean);
  if (lines.length === 0) return;

  const above = side === 'above';
  const x = node.x + node.w / 2;
  const start = above ? node.y - LABEL_GAP : node.y + node.h + LABEL_GAP;
  const step = above ? -LABEL_LINE_HEIGHT : LABEL_LINE_HEIGHT;

  ctx.save();
  ctx.font = LABEL_FONT;
  ctx.fillStyle = p.muted;
  ctx.textAlign = 'center';
  ctx.textBaseline = above ? 'bottom' : 'top';
  lines.forEach((text, i) => ctx.fillText(text, x, start + i * step));
  ctx.restore();
}
