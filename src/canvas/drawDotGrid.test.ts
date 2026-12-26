import { describe, expect, it } from 'vitest';

import { type Camera, MAX_ZOOM, MIN_ZOOM } from './camera';
import { drawDotGrid, fineLevelAlpha, gridSpacing } from './drawDotGrid';
import { createFakeContext } from './testing/fakeContext';

function draw(cam: Camera, width: number, height: number, maxArcs?: number) {
  const fake = createFakeContext({ maxArcs });
  drawDotGrid(fake.ctx, cam, width, height, '#abc');
  return fake;
}

/** Most dots any viewport may get: both levels at their densest spacing. */
const bound = (w: number, h: number) =>
  (w / 12 + 2) * (h / 12 + 2) + (w / 24 + 2) * (h / 24 + 2);

/** World position of every visible dot → its strongest alpha. */
function visibleDots(cam: Camera, width: number, height: number) {
  const seen = new Map<string, number>();
  for (const d of draw(cam, width, height).dots()) {
    const key = `${Math.round(d.x / cam.zoom + cam.x)},${Math.round(d.y / cam.zoom + cam.y)}`;
    seen.set(key, Math.max(seen.get(key) ?? 0, d.alpha));
  }
  return seen;
}

describe('gridSpacing', () => {
  it.each([
    [8, 24],
    [1, 24],
    [0.5, 24],
    [0.4999, 48],
    [0.25, 48],
    [0.2499, 96],
    [0.125, 96],
    [0.1, 192],
  ])('at zoom %s is %s', (zoom, spacing) => {
    expect(gridSpacing(zoom)).toBe(spacing);
  });

  it('keeps on-screen spacing between 12 and 24px when zoomed out', () => {
    for (let i = 0; i <= 1000; i++) {
      const zoom = MIN_ZOOM + ((1 - MIN_ZOOM) * i) / 1000;
      const px = gridSpacing(zoom) * zoom;
      expect(px).toBeGreaterThanOrEqual(12 - 1e-9);
      expect(px).toBeLessThanOrEqual(24 + 1e-9);
    }
  });
});

describe('fineLevelAlpha', () => {
  it.each([
    [6, 0],
    [12, 0],
    [18, 0.5],
    [24, 1],
    [100, 1],
  ])('at %spx on screen is %s', (px, alpha) => {
    expect(fineLevelAlpha(px, 1)).toBeCloseTo(alpha, 12);
  });
});

describe('drawDotGrid', () => {
  it('draws one dot per grid point, including the right and bottom edges', () => {
    const fake = draw({ x: 0, y: 0, zoom: 1 }, 48, 24);
    expect(fake.dots().map(({ x, y }) => [x, y])).toEqual([
      [0, 0],
      [0, 24],
      [24, 0],
      [24, 24],
      [48, 0],
      [48, 24],
    ]);
    expect(fake.named('beginPath')).toHaveLength(1);
    expect(fake.named('fill')).toHaveLength(1);
    // Each dot starts its own subpath, so no lines join the dots.
    expect(fake.named('moveTo')[0].args).toEqual([1, 0]);
  });

  it('draws dots that are partly on screen at the left and top edges', () => {
    const dots = draw({ x: 0.5, y: 0.5, zoom: 1 }, 48, 24).dots();
    expect(dots).toContainEqual({ x: -0.5, y: -0.5, alpha: 1 });
  });

  it('handles negative world coordinates', () => {
    const dots = draw({ x: -50, y: -30, zoom: 1 }, 100, 60).dots();
    expect(dots).toHaveLength(15);
    expect(dots[0]).toMatchObject({ x: 2, y: 6 });
  });

  it('places dots exactly far from the origin', () => {
    const dots = draw({ x: 1e9, y: 1e9, zoom: 1 }, 100, 100).dots();
    expect(dots[0]).toMatchObject({ x: 8, y: 8 });
  });

  describe('levels and alpha', () => {
    it('draws only the base level at zoom 1', () => {
      const fake = draw({ x: 0, y: 0, zoom: 1 }, 100, 100);
      expect(fake.named('fill')).toHaveLength(1);
      expect(fake.dots().every((d) => d.alpha === 1)).toBe(true);
    });

    it('cross-fades two levels in between', () => {
      const fake = draw({ x: 0, y: 0, zoom: 0.75 }, 100, 100);
      expect(fake.named('fill').map((c) => c.alpha)).toEqual([0.5, 1]);
    });

    it('skips a level that is almost invisible', () => {
      for (const zoom of [0.5, 0.5004]) {
        const fake = draw({ x: 0, y: 0, zoom }, 100, 100);
        expect(fake.named('fill').map((c) => c.alpha)).toEqual([1]);
      }
    });

    it.each([1, 0.5, 0.25])(
      'shows the same dots just above and below zoom %s',
      (zoom) => {
        const at = visibleDots({ x: 0, y: 0, zoom }, 400, 400);
        const below = visibleDots(
          { x: 0, y: 0, zoom: zoom * (1 - 1e-9) },
          400,
          400,
        );
        const strong = (m: Map<string, number>) =>
          [...m].filter(([, a]) => a > 0.01).map(([k, a]) => [k, a > 0.999]);
        expect(strong(below)).toEqual(strong(at));
        expect(strong(at).every(([, full]) => full)).toBe(true);
      },
    );
  });

  describe('dot count', () => {
    it('is bounded for a 4K viewport at every zoom', () => {
      for (const zoom of [MIN_ZOOM, 0.13, 0.3, 0.49, 0.7, 1, 3, MAX_ZOOM]) {
        const n = draw({ x: 0, y: 0, zoom }, 3840, 2160).dots().length;
        expect(n).toBeLessThanOrEqual(bound(3840, 2160));
      }
    });

    it('matches the expected count at the zoom limits', () => {
      const out = draw({ x: 0, y: 0, zoom: MIN_ZOOM }, 3840, 2160).dots();
      expect(out.length).toBe(201 * 113 + 101 * 57);
      const inn = draw({ x: 0, y: 0, zoom: MAX_ZOOM }, 3840, 2160).dots();
      expect(inn.length).toBe(21 * 12);
    });
  });

  describe('bad input', () => {
    it.each([
      [0, 100],
      [100, 0],
      [-10, 100],
      [NaN, 100],
      [100, NaN],
    ])('draws nothing for a %sx%s viewport', (w, h) => {
      expect(draw({ x: 0, y: 0, zoom: 1 }, w, h).calls).toEqual([]);
    });

    it.each([0, -1, NaN, Infinity])('draws nothing at zoom %s', (zoom) => {
      expect(draw({ x: 0, y: 0, zoom }, 100, 100).dots()).toEqual([]);
    });

    it.each([Infinity, -Infinity, NaN])(
      'finishes without drawing for camera x = %s',
      (x) => {
        expect(draw({ x, y: 0, zoom: 1 }, 100, 100, 1e5).dots()).toEqual([]);
        expect(draw({ x: 0, y: x, zoom: 1 }, 100, 100, 1e5).dots()).toEqual([]);
      },
    );

    it('finishes for a camera beyond float integer precision', () => {
      const n = draw({ x: 1e18, y: -1e18, zoom: 1 }, 1920, 1080, 1e5).dots()
        .length;
      expect(n).toBeLessThanOrEqual(bound(1920, 1080));
    });
  });

  it('leaves the context state as it found it', () => {
    const fake = draw({ x: 0, y: 0, zoom: 0.75 }, 100, 100);
    expect(fake.named('save')).toHaveLength(1);
    expect(fake.named('restore')).toHaveLength(1);
    expect(fake.calls[0].name).toBe('save');
    expect(fake.calls.at(-1)?.name).toBe('restore');
    expect(fake.named('set fillStyle')[0].args).toEqual(['#abc']);
  });
});
