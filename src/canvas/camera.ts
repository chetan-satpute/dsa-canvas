export type Point = { x: number; y: number };

/**
 * `x`, `y` is the world point shown at the screen's top-left corner;
 * `zoom` is screen pixels per world unit.
 */
export type Camera = { x: number; y: number; zoom: number };

export const MIN_ZOOM = 0.1;
export const MAX_ZOOM = 8;

/** Clamps to [MIN_ZOOM, MAX_ZOOM]; NaN becomes 1, so a bad value can't stick. */
export function clampZoom(zoom: number): number {
  if (Number.isNaN(zoom)) return 1;
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));
}

export function isFiniteCamera(cam: Camera): boolean {
  return (
    Number.isFinite(cam.x) &&
    Number.isFinite(cam.y) &&
    Number.isFinite(cam.zoom)
  );
}

/** `next` if it's a usable camera, else `cam`: bad input never sticks. */
export function finiteOr(cam: Camera, next: Camera): Camera {
  return isFiniteCamera(next) ? next : cam;
}

export function screenToWorld(cam: Camera, p: Point): Point {
  return { x: p.x / cam.zoom + cam.x, y: p.y / cam.zoom + cam.y };
}

export function worldToScreen(cam: Camera, p: Point): Point {
  return { x: (p.x - cam.x) * cam.zoom, y: (p.y - cam.y) * cam.zoom };
}

/** Moves the content by `dx`, `dy` screen pixels. */
export function panBy(cam: Camera, dx: number, dy: number): Camera {
  return finiteOr(cam, {
    x: cam.x - dx / cam.zoom,
    y: cam.y - dy / cam.zoom,
    zoom: cam.zoom,
  });
}

/** Scales by `factor`, keeping the world point under `anchor` (screen) fixed. */
export function zoomAt(cam: Camera, anchor: Point, factor: number): Camera {
  if (!Number.isFinite(factor) || factor <= 0) return cam;
  const zoom = clampZoom(cam.zoom * factor);
  const world = screenToWorld(cam, anchor);
  return finiteOr(cam, {
    x: world.x - anchor.x / zoom,
    y: world.y - anchor.y / zoom,
    zoom,
  });
}
