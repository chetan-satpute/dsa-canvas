import { describe, expect, it } from 'vitest';

import { worldToScreen } from './camera';
import { FADED_ALPHA, renderScene } from './renderScene';
import { NIGHT_PALETTE } from './style/palette';
import { createFakeContext } from './testing/fakeContext';

const colors = { ...NIGHT_PALETTE, background: '#000' };

describe('renderScene', () => {
  it('draws nothing for a zero-size viewport', () => {
    const fake = createFakeContext();
    renderScene(
      fake.ctx,
      { x: 0, y: 0, zoom: 1 },
      { width: 0, height: 600, dpr: 2 },
      colors,
    );
    expect(fake.calls).toEqual([]);
  });

  it('clears the whole viewport to transparent, in CSS pixels', () => {
    const fake = createFakeContext();
    renderScene(
      fake.ctx,
      { x: 0, y: 0, zoom: 1 },
      { width: 800, height: 600, dpr: 2 },
      colors,
    );
    expect(fake.named('setTransform')[0].args).toEqual([2, 0, 0, 2, 0, 0]);
    // The page's background shows through.
    expect(fake.named('clearRect')[0].args).toEqual([0, 0, 800, 600]);
    expect(fake.named('fillRect')).toEqual([]);
    expect(fake.named('set fillStyle').map((c) => c.args[0])).not.toContain(
      '#000',
    );
  });

  it('maps world coordinates to device pixels through the camera', () => {
    const fake = createFakeContext();
    const camera = { x: -123, y: 45, zoom: 1.5 };
    const dpr = 2;
    renderScene(fake.ctx, camera, { width: 800, height: 600, dpr }, colors);
    const [a, , , d, e, f] = fake.named('setTransform').at(-1)!
      .args as number[];
    for (const world of [
      { x: 0, y: 0 },
      { x: 100, y: -50 },
    ]) {
      const screen = worldToScreen(camera, world);
      expect(a * world.x + e).toBeCloseTo(screen.x * dpr, 10);
      expect(d * world.y + f).toBeCloseTo(screen.y * dpr, 10);
    }
  });
});

describe('renderScene selection', () => {
  it('draws the selection outline after the scenes, at screen-constant width', () => {
    const fake = createFakeContext();
    renderScene(
      fake.ctx,
      { x: 0, y: 0, zoom: 2 },
      { width: 800, height: 600, dpr: 1 },
      colors,
      [],
      { x: 0, y: 0, w: 100, h: 50 },
    );
    expect(fake.named('set strokeStyle').at(-1)!.args[0]).toBe(colors.active);
    expect(fake.named('set lineWidth').at(-1)!.args[0]).toBeCloseTo(0.75, 10);
  });

  it('draws no outline without a selection', () => {
    const fake = createFakeContext();
    renderScene(
      fake.ctx,
      { x: 0, y: 0, zoom: 1 },
      { width: 800, height: 600, dpr: 1 },
      colors,
    );
    expect(fake.named('set strokeStyle').map((c) => c.args[0])).not.toContain(
      colors.active,
    );
  });
});

describe('renderScene layers', () => {
  const scene = {
    nodes: [
      {
        id: 'a',
        center: { x: 0, y: 0 },
        value: '1',
        state: 'default' as const,
        above: [],
        below: [],
      },
    ],
    edges: [],
  };

  it('draws a faded layer at reduced opacity, then restores it', () => {
    const fake = createFakeContext();
    renderScene(
      fake.ctx,
      { x: 0, y: 0, zoom: 1 },
      { width: 800, height: 600, dpr: 1 },
      colors,
      [{ scene, faded: true }],
    );
    expect(fake.named('set globalAlpha').map((c) => c.args[0])).toContain(
      FADED_ALPHA,
    );
    expect(fake.ctx.globalAlpha).toBe(1);
  });

  it('draws other layers at full opacity', () => {
    const fake = createFakeContext();
    renderScene(
      fake.ctx,
      { x: 0, y: 0, zoom: 1 },
      { width: 800, height: 600, dpr: 1 },
      colors,
      [{ scene }],
    );
    expect(fake.named('set globalAlpha').map((c) => c.args[0])).not.toContain(
      FADED_ALPHA,
    );
  });
});
