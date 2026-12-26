import { describe, expect, it } from 'vitest';

import type { Camera } from './camera';
import {
  type Gesture,
  gestureDown,
  gestureMove,
  gestureUp,
  IDLE_GESTURE,
  TAP_SLOP,
  TOUCH_TAP_SLOP,
} from './gesture';

const cam: Camera = { x: 0, y: 0, zoom: 2 };
const yes = () => true;
const no = () => false;

const down = (g: Gesture, id: number, x: number, y: number, canDrag = no) =>
  gestureDown(g, id, { x, y }, canDrag);

describe('gestureDown', () => {
  it('starts a drag when the first pointer lands on something draggable', () => {
    const { gesture } = down(IDLE_GESTURE, 1, 10, 20, yes);
    expect(gesture).toMatchObject({
      mode: 'drag',
      travel: 0,
      start: { x: 10, y: 20 },
    });
  });

  it('starts a pan otherwise', () => {
    expect(down(IDLE_GESTURE, 1, 10, 20).gesture.mode).toBe('pan');
  });

  it('asks canDrag only for the first pointer', () => {
    let asked = 0;
    const ask = () => {
      asked++;
      return true;
    };
    const first = down(IDLE_GESTURE, 1, 0, 0, ask).gesture;
    down(first, 2, 50, 0, ask);
    expect(asked).toBe(1);
  });

  it('turns a drag into a pinch on a second pointer, ending the drag', () => {
    const dragging = down(IDLE_GESTURE, 1, 0, 0, yes).gesture;
    const result = down(dragging, 2, 100, 0);
    expect(result.gesture.mode).toBe('pinch');
    expect(result.dragEnded).toBe(true);
  });

  it('turns a pan into a pinch without ending a drag', () => {
    const panning = down(IDLE_GESTURE, 1, 0, 0).gesture;
    const result = down(panning, 2, 100, 0);
    expect(result.gesture.mode).toBe('pinch');
    expect(result.dragEnded).toBe(false);
  });

  it('returns the same gesture for an ignored pointer', () => {
    const pinching = down(
      down(IDLE_GESTURE, 1, 0, 0).gesture,
      2,
      100,
      0,
    ).gesture;
    expect(down(pinching, 3, 50, 50).gesture).toBe(pinching);
    const one = down(IDLE_GESTURE, 1, 0, 0).gesture;
    expect(down(one, 1, 5, 5).gesture).toBe(one); // already down
  });
});

describe('gestureMove', () => {
  it('reports drag deltas and leaves the camera alone while dragging', () => {
    const dragging = down(IDLE_GESTURE, 1, 10, 10, yes).gesture;
    const result = gestureMove(dragging, cam, 1, { x: 13, y: 6 });
    expect(result.drag).toEqual({ x: 3, y: -4 });
    expect(result.camera).toBe(cam);
    expect(result.gesture.travel).toBe(5);
    const next = gestureMove(result.gesture, cam, 1, { x: 13, y: 16 });
    expect(next.drag).toEqual({ x: 0, y: 10 });
  });

  it('pans the camera while panning', () => {
    const panning = down(IDLE_GESTURE, 1, 10, 10).gesture;
    const result = gestureMove(panning, cam, 1, { x: 30, y: 10 });
    expect(result.drag).toBeNull();
    expect(result.camera).toEqual({ x: -10, y: 0, zoom: 2 });
  });

  it('pinches the camera with two pointers', () => {
    const pinching = down(
      down(IDLE_GESTURE, 1, 0, 0).gesture,
      2,
      100,
      0,
    ).gesture;
    const result = gestureMove(pinching, cam, 2, { x: 200, y: 0 });
    expect(result.camera.zoom).toBeCloseTo(4, 10);
    expect(result.drag).toBeNull();
  });

  it('ignores an untracked pointer', () => {
    const dragging = down(IDLE_GESTURE, 1, 0, 0, yes).gesture;
    const result = gestureMove(dragging, cam, 9, { x: 50, y: 50 });
    expect(result.gesture).toBe(dragging);
    expect(result.camera).toBe(cam);
    expect(result.drag).toBeNull();
  });

  it('tracks the farthest distance from the start, not the path length', () => {
    let g = down(IDLE_GESTURE, 1, 0, 0).gesture;
    g = gestureMove(g, cam, 1, { x: 3, y: 0 }).gesture;
    g = gestureMove(g, cam, 1, { x: 0, y: 0 }).gesture;
    expect(g.travel).toBe(3);
  });
});

describe('gestureUp', () => {
  it('reports a tap when the pointer barely moved', () => {
    let g = down(IDLE_GESTURE, 1, 10, 20).gesture;
    g = gestureMove(g, cam, 1, { x: 12, y: 20 }).gesture;
    const result = gestureUp(g, 1);
    expect(result.tap).toEqual({ x: 10, y: 20 });
    expect(result.gesture).toBe(IDLE_GESTURE);
  });

  it('reports no tap once the pointer moved past the slop', () => {
    let g = down(IDLE_GESTURE, 1, 10, 20).gesture;
    g = gestureMove(g, cam, 1, { x: 10 + TAP_SLOP, y: 20 }).gesture;
    expect(gestureUp(g, 1).tap).toBeNull();
  });

  it('ends a drag, and reports a tap for a drag that barely moved', () => {
    const dragging = down(IDLE_GESTURE, 1, 10, 20, yes).gesture;
    const result = gestureUp(dragging, 1);
    expect(result.dragEnded).toBe(true);
    expect(result.tap).toEqual({ x: 10, y: 20 });
  });

  it('hands a pinch over to a pan with the remaining pointer, never a tap', () => {
    const pinching = down(
      down(IDLE_GESTURE, 1, 0, 0).gesture,
      2,
      100,
      0,
    ).gesture;
    const lifted = gestureUp(pinching, 2);
    expect(lifted.gesture.mode).toBe('pan');
    expect(lifted.tap).toBeNull();
    const moved = gestureMove(lifted.gesture, cam, 1, { x: 10, y: 0 });
    expect(moved.camera).toEqual({ x: -5, y: 0, zoom: 2 });
    const done = gestureUp(moved.gesture, 1);
    expect(done.tap).toBeNull();
    expect(done.gesture).toBe(IDLE_GESTURE);
  });

  it('does not end a drag twice once it became a pinch', () => {
    const dragging = down(IDLE_GESTURE, 1, 0, 0, yes).gesture;
    const pinching = down(dragging, 2, 100, 0).gesture;
    expect(gestureUp(pinching, 2).dragEnded).toBe(false);
    expect(gestureUp(gestureUp(pinching, 2).gesture, 1).dragEnded).toBe(false);
  });

  it('ignores an untracked pointer', () => {
    const g = down(IDLE_GESTURE, 1, 0, 0).gesture;
    expect(gestureUp(g, 9)).toEqual({
      gesture: g,
      tap: null,
      dragEnded: false,
    });
    expect(gestureUp(IDLE_GESTURE, 1).gesture).toBe(IDLE_GESTURE);
  });
});

describe('code-review fixes', () => {
  it('reports no tap when the pointer was cancelled, but still ends a drag', () => {
    const panning = down(IDLE_GESTURE, 1, 10, 20).gesture;
    expect(gestureUp(panning, 1, { cancelled: true }).tap).toBeNull();
    const dragging = down(IDLE_GESTURE, 1, 10, 20, yes).gesture;
    const result = gestureUp(dragging, 1, { cancelled: true });
    expect(result.tap).toBeNull();
    expect(result.dragEnded).toBe(true);
  });

  it('reports no tap for a gesture started with a non-primary button', () => {
    const middle = gestureDown(IDLE_GESTURE, 1, { x: 10, y: 20 }, no, {
      primary: false,
    }).gesture;
    expect(gestureUp(middle, 1).tap).toBeNull();
    const primary = gestureDown(IDLE_GESTURE, 1, { x: 10, y: 20 }, no, {
      primary: true,
    }).gesture;
    expect(gestureUp(primary, 1).tap).toEqual({ x: 10, y: 20 });
  });
});

describe('tap slop', () => {
  it('still taps when a finger wobbles back and forth on the spot', () => {
    let g = gestureDown(IDLE_GESTURE, 1, { x: 10, y: 10 }, no, {
      slop: TOUCH_TAP_SLOP,
    }).gesture;
    for (const x of [11.5, 8.5, 11.5, 8.5, 10])
      g = gestureMove(g, cam, 1, { x, y: 10 }).gesture;
    expect(gestureUp(g, 1).tap).toEqual({ x: 10, y: 10 });
  });

  it('gives touch more slack than a mouse', () => {
    const tapAfter = (slop: number) => {
      let g = gestureDown(IDLE_GESTURE, 1, { x: 0, y: 0 }, no, {
        slop,
      }).gesture;
      g = gestureMove(g, cam, 1, { x: 8, y: 0 }).gesture;
      return gestureUp(g, 1).tap;
    };
    expect(TOUCH_TAP_SLOP).toBeGreaterThan(TAP_SLOP);
    expect(tapAfter(TOUCH_TAP_SLOP)).not.toBeNull();
    expect(tapAfter(TAP_SLOP)).toBeNull();
  });

  it('is not a tap after moving away, even if the pointer comes back', () => {
    let g = gestureDown(IDLE_GESTURE, 1, { x: 0, y: 0 }, no, {
      slop: TOUCH_TAP_SLOP,
    }).gesture;
    g = gestureMove(g, cam, 1, { x: 40, y: 0 }).gesture;
    g = gestureMove(g, cam, 1, { x: 0, y: 0 }).gesture;
    expect(gestureUp(g, 1).tap).toBeNull();
  });
});
