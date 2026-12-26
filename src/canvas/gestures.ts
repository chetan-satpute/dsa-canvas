import { type Camera, panBy, type Point, zoomAt } from './camera';
import {
  type Gesture,
  gestureDown,
  gestureMove,
  gestureUp,
  IDLE_GESTURE,
  TAP_SLOP,
  TOUCH_TAP_SLOP,
} from './gesture';
import { gestureScaleStep, normalizeWheel } from './pinch';
import { isPanButton } from './pointerTracker';

export type GestureHandlers = {
  getCamera: () => Camera;
  setCamera: (next: Camera) => void;
  /**
   * A gesture starts with the primary button, a touch or a pen at `screen`:
   * return true to drag what's there instead of panning.
   */
  startDrag?: (screen: Point, pointerType: string) => boolean;
  /** The dragged item moves by `dx`, `dy` screen pixels. */
  drag?: (dx: number, dy: number) => void;
  endDrag?: () => void;
  /** A press and release that barely moved. */
  tap?: (screen: Point) => void;
  /** Cursor for a mouse hovering at `screen`; null for the default. */
  cursorAt?: (screen: Point) => string | null;
};

/** Safari's non-standard pinch event (macOS trackpad, iOS). */
interface GestureEvent extends UIEvent {
  scale: number;
  clientX: number;
  clientY: number;
}

/**
 * Wires mouse, touch, pen, wheel and trackpad gestures on `el` to the camera.
 * All decisions are made by the pure functions it calls; this only adapts
 * DOM events. Returns a function that removes every listener.
 */
export function attachGestures(
  el: HTMLElement,
  {
    getCamera,
    setCamera,
    startDrag,
    drag,
    endDrag,
    tap,
    cursorAt,
  }: GestureHandlers,
): () => void {
  let gesture: Gesture = IDLE_GESTURE;
  let gestureScale = 1;

  const toLocal = (e: { clientX: number; clientY: number }): Point => {
    const rect = el.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const onPointerDown = (e: PointerEvent) => {
    if (!isPanButton(e)) return;
    const p = toLocal(e);
    // The middle button always pans, even over an item.
    const primary = e.pointerType !== 'mouse' || e.button === 0;
    const result = gestureDown(
      gesture,
      e.pointerId,
      p,
      () => (primary && startDrag ? startDrag(p, e.pointerType) : false),
      {
        primary,
        // Fingers and pens get more room than a mouse before a press stops
        // counting as a tap.
        slop: e.pointerType === 'mouse' ? TAP_SLOP : TOUCH_TAP_SLOP,
      },
    );
    if (result.gesture === gesture) return;
    gesture = result.gesture;
    if (result.dragEnded) endDrag?.();
    if (e.button === 1) e.preventDefault(); // no middle-click autoscroll
    try {
      // Keeps the drag going when the pointer leaves the canvas.
      el.setPointerCapture(e.pointerId);
    } catch {
      // The pointer is already gone; pointerup/cancel will clean up.
    }
    el.style.cursor = 'grabbing';
  };

  const onPointerMove = (e: PointerEvent) => {
    const p = toLocal(e);
    if (gesture.pointers.size === 0) {
      // Hovering: show what a press here would do.
      if (e.pointerType === 'mouse' && cursorAt)
        el.style.cursor = cursorAt(p) ?? '';
      return;
    }
    const result = gestureMove(gesture, getCamera(), e.pointerId, p);
    if (result.gesture === gesture) return;
    gesture = result.gesture;
    if (result.drag) drag?.(result.drag.x, result.drag.y);
    else setCamera(result.camera);
  };

  // pointercancel and lostpointercapture end a gesture but never tap: the
  // browser took the pointer away (palm rejection, a system gesture…).
  const endPointer = (e: PointerEvent, cancelled: boolean) => {
    const result = gestureUp(gesture, e.pointerId, { cancelled });
    if (result.gesture === gesture) return;
    gesture = result.gesture;
    if (result.dragEnded) endDrag?.();
    if (result.tap) tap?.(result.tap);
    if (gesture.pointers.size === 0) el.style.cursor = '';
  };
  const onPointerUp = (e: PointerEvent) => endPointer(e, false);
  const onPointerCancel = (e: PointerEvent) => endPointer(e, true);

  const onWheel = (e: WheelEvent) => {
    e.preventDefault(); // no page scroll or browser zoom
    // Moving the camera mid-drag would slide the item out from under the
    // pointer, so the wheel waits until the drag ends.
    if (gesture.mode === 'drag') return;
    const action = normalizeWheel(e, {
      width: el.clientWidth,
      height: el.clientHeight,
    });
    const cam = getCamera();
    setCamera(
      action.kind === 'zoom'
        ? zoomAt(cam, toLocal(e), action.factor)
        : panBy(cam, -action.dx, -action.dy),
    );
  };

  const onGestureStart = (e: Event) => {
    e.preventDefault();
    gestureScale = 1;
  };

  const onGestureChange = (e: Event) => {
    e.preventDefault(); // no page zoom in Safari
    const g = e as GestureEvent;
    // On iOS the same pinch also arrives as two pointers; those win.
    // Skipped (but still tracked) during a pointer pinch or a drag.
    const step = gestureScaleStep(
      gestureScale,
      g.scale,
      gesture.pointers.size >= 2 || gesture.mode === 'drag',
    );
    gestureScale = step.scale;
    if (step.factor !== null) {
      setCamera(zoomAt(getCamera(), toLocal(g), step.factor));
    }
  };

  const preventDefault = (e: Event) => e.preventDefault();

  const listeners: [string, EventListener, AddEventListenerOptions?][] = [
    ['pointerdown', onPointerDown as EventListener],
    ['pointermove', onPointerMove as EventListener],
    ['pointerup', onPointerUp as EventListener],
    ['pointercancel', onPointerCancel as EventListener],
    ['lostpointercapture', onPointerCancel as EventListener],
    ['wheel', onWheel as EventListener, { passive: false }],
    ['gesturestart', onGestureStart, { passive: false }],
    ['gesturechange', onGestureChange, { passive: false }],
    ['gestureend', preventDefault, { passive: false }],
    ['contextmenu', preventDefault],
  ];

  for (const [type, fn, opts] of listeners) el.addEventListener(type, fn, opts);
  return () => {
    for (const [type, fn] of listeners) el.removeEventListener(type, fn);
  };
}
