import type { Camera, Point } from './camera';
import {
  pointerDown,
  pointerMove,
  type Pointers,
  pointerUp,
} from './pointerTracker';

/**
 * What the pointers are doing: panning the camera, dragging an item,
 * pinching, or nothing. Pure, like the rest of the gesture logic; the DOM
 * wiring in gestures.ts acts on what these functions return.
 */
export type GestureMode = 'idle' | 'pan' | 'drag' | 'pinch';

export type Gesture = {
  pointers: Pointers;
  mode: GestureMode;
  /**
   * How far (screen px) the first pointer has got from where it went down.
   * The farthest reach, not the path length, so a finger wobbling on the
   * spot still taps.
   */
  travel: number;
  /** Where the first pointer went down. */
  start: Point | null;
  /** Whether it started with the primary button, a touch or a pen. */
  primary: boolean;
  /** Reach below which lifting is a tap. */
  slop: number;
};

export const IDLE_GESTURE: Gesture = {
  pointers: new Map(),
  mode: 'idle',
  travel: 0,
  start: null,
  primary: false,
  slop: 0,
};

/** A mouse press that strays less than this (screen px) is a tap. */
export const TAP_SLOP = 4;
/** Fingers and pens are less steady than a mouse, so they get more room. */
export const TOUCH_TAP_SLOP = 10;

/**
 * A pointer goes down. For the first pointer, `canDrag` decides between
 * dragging what's under it and panning (it's only called then). A second
 * pointer always starts a pinch, ending any drag. Only gestures started with
 * a `primary` press can end in a tap.
 */
export function gestureDown(
  g: Gesture,
  id: number,
  p: Point,
  canDrag: () => boolean,
  { primary = true, slop = TAP_SLOP } = {},
): { gesture: Gesture; dragEnded: boolean } {
  const pointers = pointerDown(g.pointers, id, p);
  if (pointers === g.pointers) return { gesture: g, dragEnded: false };
  if (g.pointers.size === 0) {
    return {
      gesture: {
        pointers,
        mode: canDrag() ? 'drag' : 'pan',
        travel: 0,
        start: p,
        primary,
        slop,
      },
      dragEnded: false,
    };
  }
  return {
    gesture: { ...g, pointers, mode: 'pinch', travel: Infinity },
    dragEnded: g.mode === 'drag',
  };
}

/**
 * A pointer moves. Dragging reports the screen delta and leaves the camera
 * alone; panning and pinching move the camera.
 */
export function gestureMove(
  g: Gesture,
  camera: Camera,
  id: number,
  p: Point,
): { gesture: Gesture; camera: Camera; drag: Point | null } {
  const prev = g.pointers.get(id);
  if (!prev) return { gesture: g, camera, drag: null };
  const delta = { x: p.x - prev.x, y: p.y - prev.y };
  const reach = g.start ? Math.hypot(p.x - g.start.x, p.y - g.start.y) : 0;
  const travel = Math.max(g.travel, reach);

  if (g.mode === 'drag') {
    const pointers = new Map(g.pointers).set(id, p);
    return { gesture: { ...g, pointers, travel }, camera, drag: delta };
  }
  const moved = pointerMove(g.pointers, camera, id, p);
  return {
    gesture: { ...g, pointers: moved.pointers, travel },
    camera: moved.camera,
    drag: null,
  };
}

/**
 * A pointer lifts, or is `cancelled` by the browser. Lifting the last pointer
 * ends the gesture and reports a tap if it barely moved (never for a
 * cancelled pointer, or one that didn't start with a primary press); lifting
 * one finger of a pinch hands over to a pan with the other (never a tap).
 */
export function gestureUp(
  g: Gesture,
  id: number,
  { cancelled = false } = {},
): { gesture: Gesture; tap: Point | null; dragEnded: boolean } {
  const pointers = pointerUp(g.pointers, id);
  if (pointers === g.pointers)
    return { gesture: g, tap: null, dragEnded: false };
  if (pointers.size === 0) {
    const tapped =
      !cancelled && g.primary && g.mode !== 'pinch' && g.travel < g.slop;
    const tap = tapped ? g.start : null;
    return { gesture: IDLE_GESTURE, tap, dragEnded: g.mode === 'drag' };
  }
  return {
    gesture: { ...g, pointers, mode: 'pan', travel: Infinity },
    tap: null,
    dragEnded: false,
  };
}
