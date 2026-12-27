import { roundRectPath } from './draw';
import type { Rect } from './geometry';
import { font, type Palette } from './palette';

/**
 * `empty` is an unused slot (an array's spare capacity): drawn exactly like a
 * removed node, in the default colour instead of the removed one. `missed`
 * marks every node of a search that found nothing: drawn like visited, in
 * the removed colour.
 */
export type NodeState =
  | 'default'
  | 'active'
  | 'visited'
  | 'comparing'
  | 'missed'
  | 'removed'
  | 'empty';

/** Nodes are 2:1 rounded rects. */
export const NODE_SIZE = { w: 96, h: 48 };

/** Space between neighbouring cells of an array. */
export const ARRAY_GAP = 8;

const RADIUS = 8;
/** Height of the band of state colour along the top. */
const BAND = 4;
/** How strongly a state tints the fill. */
const TINT = 0.2;
/** Space kept clear on each side of the value; longer values are squeezed. */
const VALUE_PADDING = 8;

export const VALUE_FONT = font(18);

/** Shown in place of a missing value. */
export const NO_VALUE = '-';

/** The state's theme color; `idle` for default, empty and unknown states. */
export function stateColor(state: NodeState, p: Palette, idle: string): string {
  switch (state) {
    case 'active':
      return p.active;
    case 'visited':
      return p.visited;
    case 'comparing':
      return p.comparing;
    case 'removed':
    case 'missed':
      return p.removed;
    default:
      return idle;
  }
}

const TINTED = new Set<NodeState>(['active', 'visited', 'comparing', 'missed']);
const UNBANDED = new Set<NodeState>(['removed', 'empty']);

/**
 * A Tile node: small radius, a band of state colour along the top, the value
 * centered in Ubuntu Mono (a muted hyphen when there is none). Removed nodes
 * lose their band and get a dashed outline; empty slots look the same in the
 * default colour.
 */
export function drawNode(
  ctx: CanvasRenderingContext2D,
  r: Rect,
  value: string | null | undefined,
  state: NodeState,
  p: Palette,
) {
  const color = stateColor(state, p, p.track);
  const removed = state === 'removed';
  const banded = !UNBANDED.has(state);

  ctx.save();

  roundRectPath(ctx, r, RADIUS);
  ctx.fillStyle = banded ? p.raised : p.background;
  ctx.fill();
  if (TINTED.has(state)) {
    ctx.save();
    ctx.globalAlpha *= TINT;
    ctx.fillStyle = color;
    ctx.fill();
    ctx.restore();
  }

  if (banded) {
    ctx.save();
    roundRectPath(ctx, r, RADIUS);
    ctx.clip();
    ctx.fillStyle = color;
    ctx.fillRect(r.x, r.y, r.w, BAND);
    ctx.restore();
  }

  // 1px outline along the inside edge, so the node is exactly `r`.
  roundRectPath(ctx, r, RADIUS, 0.5);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.lineCap = 'butt';
  ctx.setLineDash(banded ? [] : [5, 4]);
  ctx.stroke();

  const missing = value === null || value === undefined || value === '';
  ctx.font = VALUE_FONT;
  ctx.fillStyle = missing ? p.muted : removed ? p.removed : p.foreground;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // With a band, center the value in the space below it.
  const top = banded ? BAND : 0;
  ctx.fillText(
    missing ? NO_VALUE : value,
    r.x + r.w / 2,
    r.y + (r.h + top) / 2,
    Math.max(0, r.w - VALUE_PADDING * 2),
  );

  ctx.restore();
}
