import type { Scene } from '../structures/scene';
import type { Camera } from './camera';
import { drawDotGrid } from './drawDotGrid';
import { drawScene } from './drawScene';
import type { Rect } from './style/geometry';
import type { Palette } from './style/palette';
import { drawSelection } from './style/selection';
import { drawWelcome, type WelcomeLine } from './welcome';

export type Viewport = { width: number; height: number; dpr: number };

/** A scene to draw, and whether it's faded behind the one in focus. */
export type Layer = { scene: Scene; faded?: boolean };

/** The empty canvas' welcome, and how far it has faded in (0…1). */
export type Welcome = { lines: readonly WelcomeLine[]; alpha: number };

/** Opacity of a faded layer. */
export const FADED_ALPHA = 0.3;

/**
 * Draws one frame: clears to transparent and draws the grid in screen space, then in world
 * space the welcome (if any), each layer's scene (faded ones at FADED_ALPHA), and the
 * selection outline around `selection` (world units).
 */
export function renderScene(
  ctx: CanvasRenderingContext2D,
  camera: Camera,
  { width, height, dpr }: Viewport,
  palette: Palette,
  layers: readonly Layer[] = [],
  selection: Rect | null = null,
  welcome: Welcome | null = null,
) {
  if (width <= 0 || height <= 0) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  // Transparent: the page's background shows through.
  ctx.clearRect(0, 0, width, height);
  drawDotGrid(ctx, camera, width, height, palette.border);

  // World layer: 1 unit = `zoom` CSS px, origin moved by the camera.
  const s = dpr * camera.zoom;
  ctx.setTransform(s, 0, 0, s, -camera.x * s, -camera.y * s);
  if (welcome) drawWelcome(ctx, welcome.lines, palette, welcome.alpha);
  for (const { scene, faded } of layers) {
    if (!faded) {
      drawScene(ctx, scene, palette);
      continue;
    }
    ctx.save();
    ctx.globalAlpha = FADED_ALPHA;
    drawScene(ctx, scene, palette);
    ctx.restore();
  }
  if (selection) drawSelection(ctx, selection, camera.zoom, palette);
}
