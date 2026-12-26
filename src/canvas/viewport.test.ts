import { describe, expect, it } from 'vitest';

import { type Camera, screenToWorld } from './camera';
import { applyResize, INITIAL_LAYOUT, type Layout, measure } from './viewport';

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
