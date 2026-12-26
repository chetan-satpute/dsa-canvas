import { describe, expect, it } from 'vitest';

import { type Camera, screenToWorld, worldToScreen, zoomAt } from './camera';
import { gestureScaleStep, normalizeWheel, pinchStep } from './pinch';

const cam: Camera = { x: -100, y: 50, zoom: 2 };
const page = { width: 1200, height: 800 };

const isFiniteCamera = (c: Camera) =>
  [c.x, c.y, c.zoom].every((v) => Number.isFinite(v));

const wheel = (over: Partial<Parameters<typeof normalizeWheel>[0]>) => ({
  deltaX: 0,
  deltaY: 0,
  deltaMode: 0,
  ctrlKey: false,
  metaKey: false,
  shiftKey: false,
  ...over,
});

describe('pinchStep', () => {
  it('zooms by the distance ratio and keeps the world point under the midpoint', () => {
    const prev = [
      { x: 100, y: 100 },
      { x: 200, y: 100 },
    ] as const;
    const next = [
      { x: 100, y: 100 },
      { x: 300, y: 100 },
    ] as const;
    const result = pinchStep(cam, prev, next);
    expect(result.zoom).toBeCloseTo(4, 10);
    // The world point under the old midpoint is now under the new one.
    const world = screenToWorld(cam, { x: 150, y: 100 });
    const p = worldToScreen(result, world);
    expect(p.x).toBeCloseTo(200, 10);
    expect(p.y).toBeCloseTo(100, 10);
  });

  it('pans without zooming when the distance is unchanged', () => {
    const prev = [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
    ] as const;
    const next = [
      { x: 10, y: 20 },
      { x: 110, y: 20 },
    ] as const;
    const result = pinchStep(cam, prev, next);
    expect(result.zoom).toBe(cam.zoom);
    expect(result.x).toBeCloseTo(cam.x - 10 / cam.zoom, 10);
    expect(result.y).toBeCloseTo(cam.y - 20 / cam.zoom, 10);
  });

  it('does not zoom when the fingers start on the same point', () => {
    const result = pinchStep(
      cam,
      [
        { x: 100, y: 100 },
        { x: 100, y: 100 },
      ],
      [
        { x: 50, y: 100 },
        { x: 150, y: 100 },
      ],
    );
    expect(result.zoom).toBe(cam.zoom);
    expect(result.x).toBeCloseTo(cam.x, 10);
    expect(result.y).toBeCloseTo(cam.y, 10);
  });

  it('handles fingers crossing over (same distance, swapped order)', () => {
    const result = pinchStep(
      cam,
      [
        { x: 0, y: 0 },
        { x: 100, y: 0 },
      ],
      [
        { x: 100, y: 0 },
        { x: 0, y: 0 },
      ],
    );
    expect(result).toEqual(cam);
  });

  it('zooms at exactly the minimum distance', () => {
    const result = pinchStep(
      { x: 0, y: 0, zoom: 1 },
      [
        { x: 0, y: 0 },
        { x: 1, y: 0 },
      ],
      [
        { x: 0, y: 0 },
        { x: 2, y: 0 },
      ],
    );
    expect(result.zoom).toBeCloseTo(2, 10);
  });

  it('does not zoom from or to a distance below the minimum', () => {
    const from = pinchStep(
      cam,
      [
        { x: 0, y: 0 },
        { x: 0.999, y: 0 },
      ],
      [
        { x: 0, y: 0 },
        { x: 2, y: 0 },
      ],
    );
    expect(from.zoom).toBe(cam.zoom);

    // Not a 20× zoom-out: only a pan to the new midpoint.
    const to = pinchStep(
      cam,
      [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
      ],
      [
        { x: 0, y: 0 },
        { x: 0.5, y: 0 },
      ],
    );
    expect(to.zoom).toBe(cam.zoom);
    expect(to.x).toBeCloseTo(cam.x + (5 - 0.25) / cam.zoom, 10);
  });

  it('clamps the zoom', () => {
    const result = pinchStep(
      { x: 0, y: 0, zoom: 7 },
      [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
      ],
      [
        { x: 0, y: 0 },
        { x: 1000, y: 0 },
      ],
    );
    expect(result.zoom).toBe(8);
  });

  it('keeps the camera finite for infinite finger positions', () => {
    const bad = [
      { x: 0, y: 0 },
      { x: Infinity, y: 0 },
    ] as const;
    const result = pinchStep(cam, bad, bad);
    expect(isFiniteCamera(result)).toBe(true);
    expect(result).toEqual(cam);
  });
});

describe('normalizeWheel', () => {
  it('pans by pixel deltas', () => {
    expect(normalizeWheel(wheel({ deltaX: 5, deltaY: 7 }), page)).toEqual({
      kind: 'pan',
      dx: 5,
      dy: 7,
    });
  });

  it('converts line deltas to pixels', () => {
    expect(
      normalizeWheel(wheel({ deltaX: 1, deltaY: 3, deltaMode: 1 }), page),
    ).toEqual({ kind: 'pan', dx: 16, dy: 48 });
  });

  it('converts page deltas using the page width and height', () => {
    expect(
      normalizeWheel(wheel({ deltaX: 1, deltaY: 1, deltaMode: 2 }), page),
    ).toEqual({ kind: 'pan', dx: 1200, dy: 800 });
  });

  it('gives a zero pan for page deltas on an empty page', () => {
    expect(
      normalizeWheel(wheel({ deltaY: 1, deltaMode: 2 }), {
        width: 0,
        height: 0,
      }),
    ).toEqual({ kind: 'pan', dx: 0, dy: 0 });
  });

  it('treats an unknown deltaMode as pixels and passes large pans through', () => {
    expect(normalizeWheel(wheel({ deltaY: 1e6, deltaMode: 3 }), page)).toEqual({
      kind: 'pan',
      dx: 0,
      dy: 1e6,
    });
  });

  it('zooms with Ctrl or ⌘, in for negative deltas and out for positive', () => {
    const zoomIn = normalizeWheel(wheel({ deltaY: -10, ctrlKey: true }), page);
    const zoomOut = normalizeWheel(wheel({ deltaY: 10, metaKey: true }), page);
    expect(zoomIn).toEqual({ kind: 'zoom', factor: Math.exp(0.1) });
    expect(zoomOut).toEqual({ kind: 'zoom', factor: Math.exp(-0.1) });
  });

  it('caps the zoom of one large wheel notch', () => {
    const f = (deltaY: number, deltaMode = 0) => {
      const a = normalizeWheel(
        wheel({ deltaY, deltaMode, ctrlKey: true }),
        page,
      );
      return a.kind === 'zoom' ? a.factor : NaN;
    };
    expect(f(1e9)).toBeCloseTo(Math.exp(-0.3), 12);
    expect(f(-1e9)).toBeCloseTo(Math.exp(0.3), 12);
    expect(f(3, 1)).toBeCloseTo(Math.exp(-0.3), 12); // 48px, capped at 30
  });

  it('zooms in and out symmetrically', () => {
    for (const d of [1, 7.5, 30, 100]) {
      const a = normalizeWheel(wheel({ deltaY: d, ctrlKey: true }), page);
      const b = normalizeWheel(wheel({ deltaY: -d, ctrlKey: true }), page);
      if (a.kind !== 'zoom' || b.kind !== 'zoom') throw new Error('not zoom');
      expect(a.factor * b.factor).toBeCloseTo(1, 12);
    }
  });

  it('gives a zoom that zoomAt ignores for a NaN delta', () => {
    const a = normalizeWheel(wheel({ deltaY: NaN, ctrlKey: true }), page);
    if (a.kind !== 'zoom') throw new Error('not zoom');
    expect(zoomAt(cam, { x: 0, y: 0 }, a.factor)).toBe(cam);
  });

  it('lets Ctrl/⌘ win over Shift', () => {
    const a = normalizeWheel(
      wheel({ deltaY: 10, ctrlKey: true, metaKey: true, shiftKey: true }),
      page,
    );
    expect(a).toEqual({ kind: 'zoom', factor: Math.exp(-0.1) });
  });

  it('zooms with Ctrl+Shift when the browser reports Shift+wheel as deltaX', () => {
    const a = normalizeWheel(
      wheel({ deltaX: 100, ctrlKey: true, shiftKey: true }),
      page,
    );
    expect(a).toEqual({ kind: 'zoom', factor: Math.exp(-0.3) });
  });

  it('turns a vertical wheel horizontal with Shift', () => {
    expect(normalizeWheel(wheel({ deltaY: 5, shiftKey: true }), page)).toEqual({
      kind: 'pan',
      dx: 5,
      dy: 0,
    });
    expect(
      normalizeWheel(wheel({ deltaX: -0, deltaY: 5, shiftKey: true }), page),
    ).toEqual({ kind: 'pan', dx: 5, dy: 0 });
    expect(
      normalizeWheel(wheel({ deltaY: 3, deltaMode: 1, shiftKey: true }), page),
    ).toEqual({ kind: 'pan', dx: 48, dy: 0 });
  });

  it('does not swap with Shift when there is already a horizontal delta', () => {
    expect(
      normalizeWheel(wheel({ deltaX: 10, deltaY: 5, shiftKey: true }), page),
    ).toEqual({ kind: 'pan', dx: 10, dy: 5 });
  });
});

describe('gestureScaleStep', () => {
  it('zooms by the change in scale since the last event', () => {
    const a = gestureScaleStep(1, 2, false);
    expect(a.factor).toBeCloseTo(2, 12);
    const b = gestureScaleStep(a.scale, 3, false);
    expect(b.factor).toBeCloseTo(1.5, 12);
  });

  it('keeps tracking the scale while skipped, so resuming does not jump', () => {
    const skipped = gestureScaleStep(1, 2, true);
    expect(skipped.factor).toBeNull();
    const resumed = gestureScaleStep(skipped.scale, 2.1, false);
    expect(resumed.factor).toBeCloseTo(1.05, 12);
  });

  it('never gives a zero, negative or infinite factor', () => {
    const a = gestureScaleStep(1, 0, false);
    const b = gestureScaleStep(a.scale, 1, false);
    for (const { factor } of [a, b, gestureScaleStep(1, NaN, false)]) {
      if (factor !== null) {
        expect(Number.isFinite(factor)).toBe(true);
        expect(factor).toBeGreaterThan(0);
      }
    }
  });
});
