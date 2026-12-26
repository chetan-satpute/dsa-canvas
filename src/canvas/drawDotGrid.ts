import { type Camera, isFiniteCamera } from './camera';

/** World distance between dots at zoom 1. */
const BASE_SPACING = 24;
/**
 * A level fades in as its on-screen spacing grows from this to twice this;
 * below it, only the next coarser level is drawn. At zoom 1 the base level
 * (24px apart) is fully visible.
 */
const MIN_SCREEN_SPACING = 12;
const DOT_RADIUS = 1;

/**
 * World spacing of the finest dot level to draw. It doubles as you zoom out,
 * so dots never get denser than MIN_SCREEN_SPACING; it never goes below
 * BASE_SPACING, so zooming in spreads the dots apart.
 */
export function gridSpacing(zoom: number): number {
  const level = Math.ceil(
    Math.log2(MIN_SCREEN_SPACING / (BASE_SPACING * zoom)),
  );
  return BASE_SPACING * 2 ** Math.max(0, level);
}

/**
 * Opacity of the finest level. The next coarser level is always drawn at full
 * opacity, so as one level fades out the next is already there: no popping.
 */
export function fineLevelAlpha(spacing: number, zoom: number): number {
  const t = (spacing * zoom - MIN_SCREEN_SPACING) / MIN_SCREEN_SPACING;
  return Math.min(1, Math.max(0, t));
}

/** A safety cap: far above the ~30k dots a 4K screen needs at worst. */
const MAX_DOTS = 200_000;

/** Grid indices of the dots within [min, max], one dot radius beyond it. */
function indexRange(min: number, max: number, spacing: number, zoom: number) {
  const margin = DOT_RADIUS / zoom;
  const first = Math.ceil((min - margin) / spacing);
  const count = Math.floor((max + margin) / spacing) - first + 1;
  return { first, count };
}

function drawLevel(
  ctx: CanvasRenderingContext2D,
  cam: Camera,
  width: number,
  height: number,
  spacing: number,
) {
  const cols = indexRange(cam.x, cam.x + width / cam.zoom, spacing, cam.zoom);
  const rows = indexRange(cam.y, cam.y + height / cam.zoom, spacing, cam.zoom);
  // Fixed counts, not `while (x <= right)`: the loop can't run away when
  // coordinates are huge and adding one more `spacing` changes nothing.
  if (!(cols.count > 0 && rows.count > 0)) return;
  if (cols.count * rows.count > MAX_DOTS) return;

  const step = spacing * cam.zoom;
  const x0 = (cols.first * spacing - cam.x) * cam.zoom;
  const y0 = (rows.first * spacing - cam.y) * cam.zoom;

  ctx.beginPath();
  for (let i = 0; i < cols.count; i++) {
    const sx = x0 + i * step;
    for (let j = 0; j < rows.count; j++) {
      const sy = y0 + j * step;
      ctx.moveTo(sx + DOT_RADIUS, sy);
      ctx.arc(sx, sy, DOT_RADIUS, 0, Math.PI * 2);
    }
  }
  ctx.fill();
}

/** Draws the dot grid in screen space (the context's transform is CSS px). */
export function drawDotGrid(
  ctx: CanvasRenderingContext2D,
  cam: Camera,
  width: number,
  height: number,
  color: string,
) {
  if (!(width > 0 && height > 0)) return;
  if (!isFiniteCamera(cam) || cam.zoom <= 0) return;
  const spacing = gridSpacing(cam.zoom);
  const alpha = fineLevelAlpha(spacing, cam.zoom);

  ctx.save();
  ctx.fillStyle = color;
  if (alpha > 0.01) {
    ctx.globalAlpha = alpha;
    drawLevel(ctx, cam, width, height, spacing);
  }
  if (alpha < 1) {
    ctx.globalAlpha = 1;
    drawLevel(ctx, cam, width, height, spacing * 2);
  }
  ctx.restore();
}
