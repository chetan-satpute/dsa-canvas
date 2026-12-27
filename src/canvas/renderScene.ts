import type { Scene } from '../structures/scene';
import type { Camera } from './camera';
import { drawDotGrid } from './drawDotGrid';
import { drawScene } from './drawScene';
import type { Rect } from './style/geometry';
import type { Palette } from './style/palette';
import { drawSelection } from './style/selection';

export type Viewport = { width: number; height: number; dpr: number };

/**
 * Draws one frame: clears to transparent and draws the grid in screen space, then each scene in
 * world space, then the selection outline around `selection` (world units).
 */
export function renderScene(
  ctx: CanvasRenderingContext2D,
  camera: Camera,
  { width, height, dpr }: Viewport,
  palette: Palette,
  scenes: readonly Scene[] = [],
  selection: Rect | null = null,
) {
  if (width <= 0 || height <= 0) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  // Transparent: the page's background shows through.
  ctx.clearRect(0, 0, width, height);
  drawDotGrid(ctx, camera, width, height, palette.border);

  // World layer: 1 unit = `zoom` CSS px, origin moved by the camera.
  const s = dpr * camera.zoom;
  ctx.setTransform(s, 0, 0, s, -camera.x * s, -camera.y * s);
  for (const scene of scenes) drawScene(ctx, scene, palette);
  if (selection) drawSelection(ctx, selection, camera.zoom, palette);
}
