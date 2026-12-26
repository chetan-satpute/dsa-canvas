import type { Scene } from '../structures/scene';
import type { Camera } from './camera';
import { drawDotGrid } from './drawDotGrid';
import { drawScene } from './drawScene';
import type { Palette } from './style/palette';

export type Viewport = { width: number; height: number; dpr: number };

/**
 * Draws one frame: background and grid in screen space, then each scene in
 * world space.
 */
export function renderScene(
  ctx: CanvasRenderingContext2D,
  camera: Camera,
  { width, height, dpr }: Viewport,
  palette: Palette,
  scenes: readonly Scene[] = [],
) {
  if (width <= 0 || height <= 0) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = palette.background;
  ctx.fillRect(0, 0, width, height);
  drawDotGrid(ctx, camera, width, height, palette.border);

  // World layer: 1 unit = `zoom` CSS px, origin moved by the camera.
  const s = dpr * camera.zoom;
  ctx.setTransform(s, 0, 0, s, -camera.x * s, -camera.y * s);
  for (const scene of scenes) drawScene(ctx, scene, palette);
}
