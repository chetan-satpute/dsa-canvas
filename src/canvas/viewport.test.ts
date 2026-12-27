import { describe, expect, it } from 'vitest';

import { type Camera, screenToWorld } from './camera';
import {
  applyResize,
  clearArea,
  INITIAL_LAYOUT,
  type Layout,
  measure,
  revealRect,
  uncoveredCenter,
} from './viewport';

const centerWorld = (camera: Camera, size: { width: number; height: number }) =>
  screenToWorld(camera, { x: size.width / 2, y: size.height / 2 });

describe('measure', () => {
  it('uses the exact device-pixel size when the browser gives it', () => {
    const m = measure(
      {
        contentRect: { width: 800.5, height: 600 },
        devicePixelContentBoxSize: [{ inlineSize: 1601, blockSize: 1200 }],
      },
      2,
    );
    expect(m).toEqual({
      width: 800.5,
      height: 600,
      deviceWidth: 1601,
      deviceHeight: 1200,
      dpr: 1601 / 800.5,
    });
  });

  it('falls back to CSS size × devicePixelRatio, rounded (Safari)', () => {
    const m = measure({ contentRect: { width: 1001, height: 501 } }, 1.25);
    expect(m.deviceWidth).toBe(1251);
    expect(m.deviceHeight).toBe(626);
    expect(m.dpr).toBeCloseTo(1.25, 3);
  });

  it('uses devicePixelRatio for a zero-size canvas', () => {
    const m = measure({ contentRect: { width: 0, height: 0 } }, 3);
    expect(m).toMatchObject({ deviceWidth: 0, deviceHeight: 0, dpr: 3 });
  });
});

describe('applyResize', () => {
  const laidOut = (zoom = 1): Layout => {
    const l = applyResize(INITIAL_LAYOUT, { width: 800, height: 600 });
    return { ...l, camera: { ...l.camera!, zoom } };
  };

  it('centers the world origin on the first layout', () => {
    const { camera } = applyResize(INITIAL_LAYOUT, { width: 800, height: 600 });
    expect(camera).toEqual({ x: -400, y: -300, zoom: 1 });
  });

  it('keeps the world point at the center fixed on resize', () => {
    for (const zoom of [1, 0.25, 4]) {
      const before = laidOut(zoom);
      const after = applyResize(before, { width: 600, height: 800 });
      const a = centerWorld(before.camera!, before.size);
      const b = centerWorld(after.camera!, after.size);
      expect(b.x).toBeCloseTo(a.x, 10);
      expect(b.y).toBeCloseTo(a.y, 10);
      expect(after.camera!.zoom).toBe(zoom);
    }
  });

  it('keeps the camera when the canvas is hidden and shown again', () => {
    const panned: Layout = {
      ...laidOut(),
      camera: { x: 1234, y: -567, zoom: 3 },
    };
    const hidden = applyResize(panned, { width: 0, height: 0 });
    const shown = applyResize(hidden, { width: 800, height: 600 });
    expect(shown.camera).toEqual(panned.camera);
  });

  it('waits for a real size if the canvas starts hidden', () => {
    const hidden = applyResize(INITIAL_LAYOUT, { width: 0, height: 0 });
    const shown = applyResize(hidden, { width: 800, height: 600 });
    expect(shown.camera).toEqual({ x: -400, y: -300, zoom: 1 });
  });
});

describe('uncoveredCenter', () => {
  const view = { width: 1200, height: 800 };

  it('is the middle of the view without a panel', () => {
    expect(uncoveredCenter(view, null)).toEqual({ x: 600, y: 400 });
  });

  it('uses the area right of a left side panel', () => {
    // A 320-wide island 16 from the left edge: free area 336–1200.
    expect(uncoveredCenter(view, { x: 16, y: 16, w: 320, h: 768 })).toEqual({
      x: 768,
      y: 400,
    });
  });

  it('uses the area above a bottom sheet', () => {
    // A full-width sheet whose top is at 400: free area 0–400.
    expect(uncoveredCenter(view, { x: 12, y: 400, w: 1176, h: 388 })).toEqual({
      x: 600,
      y: 200,
    });
  });

  it('treats a collapsed bar at the bottom as a sheet too', () => {
    expect(uncoveredCenter(view, { x: 12, y: 732, w: 1176, h: 56 })).toEqual({
      x: 600,
      y: 366,
    });
  });

  it('clamps panels that reach past the view', () => {
    expect(uncoveredCenter(view, { x: 0, y: -50, w: 1200, h: 900 })).toEqual({
      x: 600,
      y: 0,
    });
    expect(uncoveredCenter(view, { x: -400, y: 0, w: 300, h: 800 })).toEqual({
      x: 600,
      y: 400,
    });
  });

  it('is the middle of an empty view whatever the panel', () => {
    expect(
      uncoveredCenter({ width: 0, height: 0 }, { x: 0, y: 0, w: 10, h: 10 }),
    ).toEqual({ x: 0, y: 0 });
  });
});

describe('applyResize focus', () => {
  it('puts the world origin at a given screen point on the first layout', () => {
    const { camera } = applyResize(
      INITIAL_LAYOUT,
      { width: 1280, height: 800 },
      { x: 808, y: 400 },
    );
    expect(camera).toEqual({ x: -808, y: -400, zoom: 1 });
  });

  it('only uses the focus for the first layout', () => {
    const first = applyResize(
      INITIAL_LAYOUT,
      { width: 1280, height: 800 },
      { x: 808, y: 400 },
    );
    const resized = applyResize(
      first,
      { width: 1280, height: 800 },
      { x: 0, y: 0 },
    );
    expect(resized.camera).toEqual(first.camera);
  });

  it('centers the origin without a focus, as before', () => {
    expect(
      applyResize(INITIAL_LAYOUT, { width: 800, height: 600 }).camera,
    ).toEqual({ x: -400, y: -300, zoom: 1 });
  });

  it('ignores a focus that is not finite', () => {
    expect(
      applyResize(INITIAL_LAYOUT, { width: 800, height: 600 }, { x: NaN, y: 0 })
        .camera,
    ).toEqual({
      x: -400,
      y: -300,
      zoom: 1,
    });
  });
});

describe('clearArea', () => {
  const view = { width: 1000, height: 800 };

  it('is the whole view without a panel', () => {
    expect(clearArea(view, null)).toEqual({ x: 0, y: 0, w: 1000, h: 800 });
  });

  it('is right of a side panel', () => {
    expect(clearArea(view, { x: 16, y: 16, w: 300, h: 768 })).toEqual({
      x: 316,
      y: 0,
      w: 684,
      h: 800,
    });
  });

  it('is above a bottom panel', () => {
    expect(clearArea(view, { x: 12, y: 400, w: 976, h: 388 })).toEqual({
      x: 0,
      y: 0,
      w: 1000,
      h: 400,
    });
  });

  it('ignores a panel outside the view', () => {
    expect(clearArea(view, { x: 2000, y: 0, w: 10, h: 10 })).toEqual({
      x: 0,
      y: 0,
      w: 1000,
      h: 800,
    });
  });
});

describe('revealRect', () => {
  const view = { width: 1000, height: 800 };
  const camera = { x: 0, y: 0, zoom: 1 };

  it('leaves the camera alone when the rect is already in view', () => {
    expect(
      revealRect(camera, view, null, { x: 100, y: 100, w: 200, h: 100 }),
    ).toBe(camera);
  });

  it('pans just enough to bring the rect in, with a margin', () => {
    const next = revealRect(
      camera,
      view,
      null,
      { x: 100, y: 900, w: 200, h: 100 },
      20,
    );
    expect(next).toEqual({ x: 0, y: 900 + 100 + 20 - 800, zoom: 1 });
  });

  it('pans up and left too', () => {
    const next = revealRect(
      { x: 500, y: 500, zoom: 1 },
      view,
      null,
      { x: 100, y: 100, w: 10, h: 10 },
      20,
    );
    expect(next).toEqual({ x: 80, y: 80, zoom: 1 });
  });

  it('keeps the rect out from under the panel', () => {
    const panel = { x: 0, y: 0, w: 400, h: 800 };
    const next = revealRect(
      camera,
      view,
      panel,
      { x: 100, y: 100, w: 100, h: 100 },
      20,
    );
    expect(next.x).toBe(100 - 400 - 20);
  });

  it('works in world units at any zoom', () => {
    const next = revealRect(
      { x: 0, y: 0, zoom: 2 },
      view,
      null,
      { x: 0, y: 450, w: 10, h: 50 },
      20,
    );
    // The rect's bottom (500 world = 1000 screen) must sit 20px above 800.
    expect(next.y).toBe((1000 + 20 - 800) / 2);
  });

  it('shows the top-left of a rect too big for the view', () => {
    const next = revealRect(
      camera,
      view,
      null,
      { x: 100, y: 2000, w: 5000, h: 5000 },
      20,
    );
    expect(next).toEqual({ x: 80, y: 1980, zoom: 1 });
  });
});
