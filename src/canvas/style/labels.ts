import type { Rect } from './geometry';
import { font, type Palette } from './palette';

export type LabelSide = 'above' | 'below';

export const LABEL_FONT = font(14);
/** Space between the node and its label. */
const GAP = 8;

/** Text centered above or below a node, in Ubuntu Mono. */
export function drawLabel(
  ctx: CanvasRenderingContext2D,
  node: Rect,
  text: string,
  side: LabelSide,
  p: Palette,
) {
  if (!text) return;
  ctx.save();
  ctx.font = LABEL_FONT;
  ctx.fillStyle = p.muted;
  ctx.textAlign = 'center';
  ctx.textBaseline = side === 'above' ? 'bottom' : 'top';
  const y = side === 'above' ? node.y - GAP : node.y + node.h + GAP;
  ctx.fillText(text, node.x + node.w / 2, y);
  ctx.restore();
}
