import { describe, expect, it } from 'vitest';

import { createFakeContext } from '../testing/fakeContext';
import { NIGHT_PALETTE as p } from './palette';
import { drawSelection, padRect, SELECTION_PADDING } from './selection';

const bounds = { x: 0, y: 0, w: 100, h: 50 };

describe('padRect', () => {
  it('grows a rect on every side', () => {
    expect(padRect(bounds, 10)).toEqual({ x: -10, y: -10, w: 120, h: 70 });
  });
});

describe('drawSelection', () => {
  it('outlines the padded bounds in the active color', () => {
    const fake = createFakeContext();
    drawSelection(fake.ctx, bounds, 1, p);
    const [x, y, w, h] = fake.named('roundRect')[0].args as number[];
    expect([x, y, w, h]).toEqual([
      -SELECTION_PADDING,
      -SELECTION_PADDING,
      100 + 2 * SELECTION_PADDING,
      50 + 2 * SELECTION_PADDING,
    ]);
    expect(fake.named('set strokeStyle').map((c) => c.args[0])).toEqual([
      p.active,
    ]);
    expect(fake.named('stroke')).toHaveLength(1);
  });

  it.each([0.25, 1, 4])('keeps a 1.5px line on screen at zoom %s', (zoom) => {
    const fake = createFakeContext();
    drawSelection(fake.ctx, bounds, zoom, p);
    expect(fake.named('set lineWidth')[0].args[0]).toBeCloseTo(1.5 / zoom, 10);
  });

  it.each([0, -1, NaN, Infinity])('draws nothing at zoom %s', (zoom) => {
    const fake = createFakeContext();
    drawSelection(fake.ctx, bounds, zoom, p);
    expect(fake.calls).toEqual([]);
  });

  it('is solid and leaves the context as it found it', () => {
    const fake = createFakeContext();
    drawSelection(fake.ctx, bounds, 1, p);
    expect(fake.named('setLineDash')[0].args[0]).toEqual([]);
    expect(fake.named('save')).toHaveLength(fake.named('restore').length);
    expect(fake.state().strokeStyle).toBeUndefined();
  });
});
