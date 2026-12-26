import type { Camera } from './camera';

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
export function applyResize(layout: Layout, next: Size): Layout {
  if (!(next.width > 0 && next.height > 0)) return layout;
  const { camera, size } = layout;
  if (camera === null) {
    return {
      camera: { x: -next.width / 2, y: -next.height / 2, zoom: 1 },
      size: next,
    };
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
