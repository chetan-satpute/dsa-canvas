import { type Camera, panBy, type Point, zoomAt } from './camera';
import { gestureScaleStep, normalizeWheel } from './pinch';
import {
  isPanButton,
  pointerDown,
  pointerMove,
  type Pointers,
  pointerUp,
} from './pointerTracker';

type CameraStore = {
  getCamera: () => Camera;
  setCamera: (next: Camera) => void;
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
  { getCamera, setCamera }: CameraStore,
): () => void {
  let pointers: Pointers = new Map();
  let gestureScale = 1;

  const toLocal = (e: { clientX: number; clientY: number }): Point => {
    const rect = el.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const onPointerDown = (e: PointerEvent) => {
    if (!isPanButton(e)) return;
    const next = pointerDown(pointers, e.pointerId, toLocal(e));
    if (next === pointers) return;
    pointers = next;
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
    const result = pointerMove(pointers, getCamera(), e.pointerId, toLocal(e));
    if (result.pointers === pointers) return;
    pointers = result.pointers;
    setCamera(result.camera);
  };

  const onPointerEnd = (e: PointerEvent) => {
    const next = pointerUp(pointers, e.pointerId);
    if (next === pointers) return;
    pointers = next;
    if (pointers.size === 0) el.style.cursor = '';
  };

  const onWheel = (e: WheelEvent) => {
    e.preventDefault(); // no page scroll or browser zoom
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
    const step = gestureScaleStep(gestureScale, g.scale, pointers.size >= 2);
    gestureScale = step.scale;
    if (step.factor !== null) {
      setCamera(zoomAt(getCamera(), toLocal(g), step.factor));
    }
  };

  const preventDefault = (e: Event) => e.preventDefault();

  const listeners: [string, EventListener, AddEventListenerOptions?][] = [
    ['pointerdown', onPointerDown as EventListener],
    ['pointermove', onPointerMove as EventListener],
    ['pointerup', onPointerEnd as EventListener],
    ['pointercancel', onPointerEnd as EventListener],
    ['lostpointercapture', onPointerEnd as EventListener],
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
