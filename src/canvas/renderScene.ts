import type { Camera } from './camera';
import { drawDotGrid } from './drawDotGrid';

export type SceneColors = { background: string; grid: string; marker: string };

export type Viewport = { width: number; height: number; dpr: number };

/** Marks the world origin, so pan and zoom are visible over the grid. */
function drawOrigin(ctx: CanvasRenderingContext2D, color: string) {
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-16, 0);
  ctx.lineTo(16, 0);
  ctx.moveTo(0, -16);
  ctx.lineTo(0, 16);
  ctx.stroke();
}

/** Draws one frame: background and grid in screen space, then the world. */
export function renderScene(
  ctx: CanvasRenderingContext2D,
  camera: Camera,
  { width, height, dpr }: Viewport,
  colors: SceneColors,
) {
  if (width <= 0 || height <= 0) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = colors.background;
  ctx.fillRect(0, 0, width, height);
  drawDotGrid(ctx, camera, width, height, colors.grid);

  // World layer: 1 unit = `zoom` CSS px, origin moved by the camera.
  const s = dpr * camera.zoom;
  ctx.setTransform(s, 0, 0, s, -camera.x * s, -camera.y * s);
  drawOrigin(ctx, colors.marker);
}
