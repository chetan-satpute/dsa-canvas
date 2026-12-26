import type { Camera, Point } from './camera';
import type { Rect } from './style/geometry';

export type Size = { width: number; height: number };

/** CSS size, backing-store size and device pixels per CSS pixel. */
export type Measured = Size & {
  deviceWidth: number;
  deviceHeight: number;
  dpr: number;
};

/** The parts of a ResizeObserverEntry that `measure` reads. */
export type ResizeEntryLike = {
  contentRect: Size;
  devicePixelContentBoxSize?: ReadonlyArray<{
    inlineSize: number;
    blockSize: number;
  }>;
};

/**
 * Exact device-pixel size where the browser reports it (Chrome, Firefox),
 * otherwise CSS size × devicePixelRatio, rounded (Safari).
 */
export function measure(
  entry: ResizeEntryLike,
  devicePixelRatio: number,
): Measured {
  const { width, height } = entry.contentRect;
  const device = entry.devicePixelContentBoxSize?.[0];
  const deviceWidth =
    device?.inlineSize ?? Math.round(width * devicePixelRatio);
  const deviceHeight =
    device?.blockSize ?? Math.round(height * devicePixelRatio);
  const dpr = width > 0 ? deviceWidth / width : devicePixelRatio;
  return { width, height, deviceWidth, deviceHeight, dpr };
}

/** The camera and the size it was laid out for. `camera` is null until then. */
export type Layout = { camera: Camera | null; size: Size };

export const INITIAL_LAYOUT: Layout = {
  camera: null,
  size: { width: 0, height: 0 },
};

/**
 * First layout puts the world origin at the center of the view; later
 * resizes (window resize, phone rotation) keep the view's center fixed.
 * A zero size (canvas hidden) is ignored, so showing it again restores the
 * view as it was.
 */
export function applyResize(layout: Layout, next: Size, focus?: Point): Layout {
  if (!(next.width > 0 && next.height > 0)) return layout;
  const { camera, size } = layout;
  if (camera === null) {
    // First layout: the world origin goes at `focus` (e.g. the middle of
    // what a sidebar leaves visible), or the middle of the view.
    const usable =
      focus && Number.isFinite(focus.x) && Number.isFinite(focus.y);
    const at = usable ? focus : { x: next.width / 2, y: next.height / 2 };
    return { camera: { x: -at.x, y: -at.y, zoom: 1 }, size: next };
  }
  return {
    camera: {
      ...camera,
      x: camera.x + (size.width - next.width) / 2 / camera.zoom,
      y: camera.y + (size.height - next.height) / 2 / camera.zoom,
    },
    size: next,
  };
}

/**
 * The middle of the part of the view a floating panel doesn't cover, so
 * something placed there is fully visible. A panel spanning most of the
 * width is a bottom sheet (use the area above it); anything else is a panel
 * on the left (use the area to its right).
 */
export function uncoveredCenter(view: Size, panel: Rect | null): Point {
  const middle = { x: view.width / 2, y: view.height / 2 };
  if (!panel || !(view.width > 0) || !(view.height > 0)) return middle;
  if (panel.w >= view.width * 0.8) {
    return { x: middle.x, y: Math.min(view.height, Math.max(0, panel.y)) / 2 };
  }
  const left = Math.min(view.width, Math.max(0, panel.x + panel.w));
  return { x: (left + view.width) / 2, y: middle.y };
}
