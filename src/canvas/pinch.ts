import {
  type Camera,
  clampZoom,
  finiteOr,
  type Point,
  screenToWorld,
} from './camera';

type Pair = readonly [Point, Point];

/** Below this finger distance (px) the ratio is too noisy to zoom by. */
const MIN_PINCH_DISTANCE = 1;

const midpoint = ([a, b]: Pair): Point => ({
  x: (a.x + b.x) / 2,
  y: (a.y + b.y) / 2,
});

const distance = ([a, b]: Pair): number => Math.hypot(a.x - b.x, a.y - b.y);

/**
 * One step of a two-finger gesture: zooms by the change in finger distance
 * and moves the world point under the old midpoint to the new midpoint.
 */
export function pinchStep(cam: Camera, prev: Pair, next: Pair): Camera {
  const d0 = distance(prev);
  const d1 = distance(next);
  const ratio = d1 / d0;
  const factor =
    d0 >= MIN_PINCH_DISTANCE &&
    d1 >= MIN_PINCH_DISTANCE &&
    Number.isFinite(ratio)
      ? ratio
      : 1;
  const zoom = clampZoom(cam.zoom * factor);
  const world = screenToWorld(cam, midpoint(prev));
  const mid = midpoint(next);
  return finiteOr(cam, {
    x: world.x - mid.x / zoom,
    y: world.y - mid.y / zoom,
    zoom,
  });
}

export type WheelInput = {
  deltaX: number;
  deltaY: number;
  deltaMode: number;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
};

export type WheelAction =
  { kind: 'zoom'; factor: number } | { kind: 'pan'; dx: number; dy: number };

const LINE_HEIGHT = 16;
/** Caps one mouse-wheel notch (~100px) so it zooms ~35%, not ~170%. */
const MAX_ZOOM_DELTA = 30;
const ZOOM_SPEED = 0.01;

/**
 * Figma-style wheel: Ctrl/⌘ + wheel (and trackpad pinch, which browsers
 * report as ctrl + wheel) zooms; anything else scrolls the content.
 */
export function normalizeWheel(
  e: WheelInput,
  page: { width: number; height: number },
): WheelAction {
  // Page mode scrolls by a page in each axis.
  const [unitX, unitY] =
    e.deltaMode === 1
      ? [LINE_HEIGHT, LINE_HEIGHT]
      : e.deltaMode === 2
        ? [page.width, page.height]
        : [1, 1];
  let dx = e.deltaX * unitX;
  let dy = e.deltaY * unitY;

  if (e.ctrlKey || e.metaKey) {
    // Some browsers report Shift+wheel as deltaX, so Ctrl+Shift+wheel still
    // zooms.
    const delta = dy !== 0 ? dy : dx;
    const d = Math.max(-MAX_ZOOM_DELTA, Math.min(MAX_ZOOM_DELTA, delta));
    return { kind: 'zoom', factor: Math.exp(-d * ZOOM_SPEED) };
  }

  // A mouse wheel only has a vertical axis; Shift turns it horizontal.
  if (e.shiftKey && dx === 0) {
    dx = dy;
    dy = 0;
  }
  return { kind: 'pan', dx, dy };
}

/**
 * One Safari `gesturechange`: `scale` is the total since `gesturestart`, so the
 * zoom factor is the change since the last event. Returns `factor: null` when
 * the event must be skipped (a pointer pinch is already handling it) or the
 * scale is unusable.
 */
export function gestureScaleStep(
  lastScale: number,
  scale: number,
  pinchActive: boolean,
): { scale: number; factor: number | null } {
  if (!(scale > 0 && Number.isFinite(scale))) {
    return { scale: lastScale, factor: null };
  }
  // Track the scale even while skipped, so resuming doesn't apply the whole
  // change since the skip began.
  const factor = scale / lastScale;
  if (pinchActive || !(factor > 0 && Number.isFinite(factor))) {
    return { scale, factor: null };
  }
  return { scale, factor };
}
