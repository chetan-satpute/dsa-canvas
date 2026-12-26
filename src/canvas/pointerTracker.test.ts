import { describe, expect, it } from 'vitest';

import { type Camera, screenToWorld, worldToScreen } from './camera';
import {
  isPanButton,
  pointerDown,
  pointerMove,
  type Pointers,
  pointerUp,
} from './pointerTracker';

const cam: Camera = { x: 0, y: 0, zoom: 2 };
const none: Pointers = new Map();

/** Two pointers: 1 at (100, 100) and 2 at (200, 100). */
const pinching = () =>
  pointerDown(pointerDown(none, 1, { x: 100, y: 100 }), 2, { x: 200, y: 100 });

describe('isPanButton', () => {
  it('accepts touch and pen whatever the button', () => {
    expect(isPanButton({ pointerType: 'touch', button: 0 })).toBe(true);
    expect(isPanButton({ pointerType: 'pen', button: 2 })).toBe(true);
  });

  it('accepts the left and middle mouse buttons only', () => {
    expect(isPanButton({ pointerType: 'mouse', button: 0 })).toBe(true);
    expect(isPanButton({ pointerType: 'mouse', button: 1 })).toBe(true);
    expect(isPanButton({ pointerType: 'mouse', button: 2 })).toBe(false);
    expect(isPanButton({ pointerType: 'mouse', button: 3 })).toBe(false);
  });
});

describe('pointerDown', () => {
  it('tracks up to two pointers in order', () => {
    expect([...pinching().keys()]).toEqual([1, 2]);
  });

  it('returns the same map for a third pointer', () => {
    const two = pinching();
    expect(pointerDown(two, 3, { x: 0, y: 0 })).toBe(two);
  });

  it('returns the same map for an id that is already down', () => {
    const one = pointerDown(none, 1, { x: 0, y: 0 });
    expect(pointerDown(one, 1, { x: 50, y: 50 })).toBe(one);
  });

  it('does not mutate its input', () => {
    pointerDown(none, 1, { x: 0, y: 0 });
    expect(none.size).toBe(0);
  });
});

describe('pointerMove', () => {
  it('returns both inputs unchanged for an untracked pointer', () => {
    const two = pinching();
    const result = pointerMove(two, cam, 3, { x: 999, y: 999 });
    expect(result.pointers).toBe(two);
    expect(result.camera).toBe(cam);
  });

  it('pans with one pointer by the screen delta', () => {
    const one = pointerDown(none, 1, { x: 10, y: 10 });
    const { pointers, camera } = pointerMove(one, cam, 1, { x: 30, y: 0 });
    expect(camera).toEqual({ x: -10, y: 5, zoom: 2 });
    expect(pointers.get(1)).toEqual({ x: 30, y: 0 });
  });

  it('pinches with two pointers, anchored at the midpoint', () => {
    // Moving the second pointer: 100px apart → 200px apart.
    const { camera } = pointerMove(pinching(), cam, 2, { x: 300, y: 100 });
    expect(camera.zoom).toBeCloseTo(4, 10);
    const world = screenToWorld(cam, { x: 150, y: 100 });
    const p = worldToScreen(camera, world);
    expect(p.x).toBeCloseTo(200, 10);
    expect(p.y).toBeCloseTo(100, 10);
  });

  it('pinches the same way when the first pointer moves', () => {
    const { camera } = pointerMove(pinching(), cam, 1, { x: 0, y: 100 });
    expect(camera.zoom).toBeCloseTo(4, 10);
    const world = screenToWorld(cam, { x: 150, y: 100 });
    expect(worldToScreen(camera, world).x).toBeCloseTo(100, 10);
  });

  it('keeps the pointer order after a move', () => {
    const { pointers } = pointerMove(pinching(), cam, 1, { x: 0, y: 0 });
    expect([...pointers.keys()]).toEqual([1, 2]);
  });
});

describe('pointerUp', () => {
  it('returns the same map for an untracked id', () => {
    const two = pinching();
    expect(pointerUp(two, 3)).toBe(two);
    expect(pointerUp(none, 1)).toBe(none);
  });

  it('is a no-op the second time (pointerup then lostpointercapture)', () => {
    const once = pointerUp(pinching(), 2);
    expect(pointerUp(once, 2)).toBe(once);
  });

  it('frees a slot so a new pointer can join', () => {
    const one = pointerUp(pinching(), 1);
    expect([...pointerDown(one, 3, { x: 0, y: 0 }).keys()]).toEqual([2, 3]);
  });

  it('goes from pinch back to pan without a jump', () => {
    const pinch = pointerMove(pinching(), cam, 2, { x: 300, y: 100 });
    const { camera } = pinch;
    const pointers = pointerUp(pinch.pointers, 2); // or pointercancel: same path
    const result = pointerMove(pointers, camera, 1, { x: 105, y: 100 });
    // Measured from pointer 1's last position: exactly 5px.
    expect(result.camera.x).toBeCloseTo(camera.x - 5 / camera.zoom, 10);
    expect(result.camera.y).toBeCloseTo(camera.y, 10);
    expect(result.camera.zoom).toBe(camera.zoom);
  });
});
