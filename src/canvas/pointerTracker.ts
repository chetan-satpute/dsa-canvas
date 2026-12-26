import { type Camera, panBy, type Point } from './camera';
import { pinchStep } from './pinch';

/** Active pointers, oldest first. Only the first two take part. */
export type Pointers = ReadonlyMap<number, Point>;

export const MAX_POINTERS = 2;

/** Touch and pen always pan; a mouse pans with the left or middle button. */
export function isPanButton(e: { pointerType: string; button: number }) {
  return e.pointerType !== 'mouse' || e.button === 0 || e.button === 1;
}

/** Starts tracking a pointer; returns `pointers` unchanged if it's ignored. */
export function pointerDown(
  pointers: Pointers,
  id: number,
  p: Point,
): Pointers {
  if (pointers.size >= MAX_POINTERS || pointers.has(id)) return pointers;
  return new Map(pointers).set(id, p);
}

/**
 * Moves a tracked pointer: one pointer pans, two pinch. An untracked id
 * returns both inputs unchanged.
 */
export function pointerMove(
  pointers: Pointers,
  camera: Camera,
  id: number,
  p: Point,
): { pointers: Pointers; camera: Camera } {
  const prev = pointers.get(id);
  if (!prev) return { pointers, camera };

  // Map.set on an existing key keeps its position, so the order is stable.
  const next = new Map(pointers).set(id, p);
  if (pointers.size === 1) {
    return {
      pointers: next,
      camera: panBy(camera, p.x - prev.x, p.y - prev.y),
    };
  }
  const [a, b] = pointers.values();
  const [a2, b2] = next.values();
  return { pointers: next, camera: pinchStep(camera, [a, b], [a2, b2]) };
}

/**
 * Stops tracking a pointer. The other one keeps its last position, so going
 * from a pinch back to a one-finger pan doesn't jump.
 */
export function pointerUp(pointers: Pointers, id: number): Pointers {
  if (!pointers.has(id)) return pointers;
  const next = new Map(pointers);
  next.delete(id);
  return next;
}
