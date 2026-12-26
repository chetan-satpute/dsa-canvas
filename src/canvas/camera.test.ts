import { describe, expect, it } from 'vitest';

import {
  type Camera,
  clampZoom,
  MAX_ZOOM,
  MIN_ZOOM,
  panBy,
  screenToWorld,
  worldToScreen,
  zoomAt,
} from './camera';

/** Asserts that the world point under `anchor` didn't move on screen. */
function expectAnchorFixed(
  before: Camera,
  after: Camera,
  anchor: { x: number; y: number },
  tolerance = 1e-6,
) {
  const p = worldToScreen(after, screenToWorld(before, anchor));
  expect(Math.abs(p.x - anchor.x)).toBeLessThan(tolerance);
  expect(Math.abs(p.y - anchor.y)).toBeLessThan(tolerance);
}

describe('screenToWorld / worldToScreen', () => {
  const cam = { x: -100, y: 50, zoom: 2 };

  it('round-trips a point', () => {
    const p = { x: 30, y: 70 };
    const back = worldToScreen(cam, screenToWorld(cam, p));
    expect(back.x).toBeCloseTo(p.x, 10);
    expect(back.y).toBeCloseTo(p.y, 10);
  });

  it('maps the camera position to the screen origin', () => {
    expect(worldToScreen(cam, { x: -100, y: 50 })).toEqual({ x: 0, y: 0 });
  });

  it('stays precise far from the origin', () => {
    const far = { x: 1e9, y: -1e9, zoom: MIN_ZOOM };
    for (const p of [
      { x: 1919, y: 1079 },
      { x: -50, y: -50 },
    ]) {
      const back = worldToScreen(far, screenToWorld(far, p));
      expect(Math.abs(back.x - p.x)).toBeLessThan(1e-4);
      expect(Math.abs(back.y - p.y)).toBeLessThan(1e-4);
    }
  });
});

describe('clampZoom', () => {
  it('keeps values in range unchanged, including the limits', () => {
    expect(clampZoom(1)).toBe(1);
    expect(clampZoom(MIN_ZOOM)).toBe(MIN_ZOOM);
    expect(clampZoom(MAX_ZOOM)).toBe(MAX_ZOOM);
  });

  it('clamps out-of-range values to the nearest limit', () => {
    expect(clampZoom(Infinity)).toBe(MAX_ZOOM);
    expect(clampZoom(20)).toBe(MAX_ZOOM);
    expect(clampZoom(-Infinity)).toBe(MIN_ZOOM);
    expect(clampZoom(0)).toBe(MIN_ZOOM);
    expect(clampZoom(-5)).toBe(MIN_ZOOM);
  });

  it('never returns NaN', () => {
    const z = clampZoom(NaN);
    expect(z).toBeGreaterThanOrEqual(MIN_ZOOM);
    expect(z).toBeLessThanOrEqual(MAX_ZOOM);
  });
});

describe('panBy', () => {
  it('moves content by screen pixels at any zoom', () => {
    const cam = { x: -100, y: 50, zoom: 2 };
    const world = { x: 10, y: 10 };
    const before = worldToScreen(cam, world);
    const after = worldToScreen(panBy(cam, 40, -20), world);
    expect(after.x - before.x).toBeCloseTo(40, 10);
    expect(after.y - before.y).toBeCloseTo(-20, 10);
  });

  it('scales world movement by 1/zoom at the zoom limits', () => {
    expect(panBy({ x: 0, y: 0, zoom: MIN_ZOOM }, 10, 0).x).toBeCloseTo(-100);
    expect(panBy({ x: 0, y: 0, zoom: MAX_ZOOM }, 10, 0).x).toBeCloseTo(-1.25);
  });

  it('leaves the camera unchanged for a zero delta', () => {
    const cam = { x: 3, y: 4, zoom: 1.5 };
    expect(panBy(cam, 0, 0)).toEqual(cam);
  });

  it('ignores deltas that are not finite', () => {
    const cam = { x: 3, y: 4, zoom: 1.5 };
    expect(panBy(cam, Infinity, 0)).toBe(cam);
    expect(panBy(cam, 0, NaN)).toBe(cam);
  });
});

describe('zoomAt', () => {
  const cam = { x: -100, y: 50, zoom: 2 };
  const anchor = { x: 200, y: 120 };

  it('keeps the point under the anchor fixed', () => {
    const zoomed = zoomAt(cam, anchor, 1.5);
    expect(zoomed.zoom).toBeCloseTo(3, 10);
    expectAnchorFixed(cam, zoomed, anchor);
  });

  it.each([0, -1, NaN, Infinity, -Infinity])(
    'returns the same camera for factor %s',
    (factor) => {
      expect(zoomAt(cam, anchor, factor)).toBe(cam);
    },
  );

  it('does not drift when zoom is already at a limit', () => {
    for (const [start, factor] of [
      [MAX_ZOOM, 2],
      [MIN_ZOOM, 0.5],
    ]) {
      const c = { x: 12.5, y: -7, zoom: start };
      const z = zoomAt(c, anchor, factor);
      expect(z.zoom).toBe(start);
      expect(z.x).toBeCloseTo(c.x, 9);
      expect(z.y).toBeCloseTo(c.y, 9);
    }
  });

  it('keeps the anchor fixed when the zoom overshoots the limit', () => {
    const c = { x: 0, y: 0, zoom: 6 };
    const z = zoomAt(c, { x: 300, y: 200 }, 2);
    expect(z.zoom).toBe(MAX_ZOOM);
    expectAnchorFixed(c, z, { x: 300, y: 200 });
  });

  it('snaps an out-of-range zoom into range, keeping the anchor', () => {
    const c = { x: 0, y: 0, zoom: 20 };
    const z = zoomAt(c, anchor, 1);
    expect(z.zoom).toBe(MAX_ZOOM);
    expectAnchorFixed(c, z, anchor);
  });

  it('does not drift over many clamped zooms far from the origin', () => {
    const start = { x: 1e9, y: -1e9, zoom: MAX_ZOOM };
    let c = start;
    for (let i = 0; i < 1000; i++) c = zoomAt(c, { x: 333, y: 777 }, 1.1);
    // Less than 1/100 of a screen pixel at zoom 8.
    expect(Math.abs(c.x - start.x)).toBeLessThan(1e-3);
    expect(Math.abs(c.y - start.y)).toBeLessThan(1e-3);
  });

  it('keeps the anchor fixed far from the origin', () => {
    const far = { x: 1e9, y: -1e9, zoom: MIN_ZOOM };
    const a = { x: 1919, y: 1079 };
    expectAnchorFixed(far, zoomAt(far, a, 3), a, 1e-4);
  });
});
