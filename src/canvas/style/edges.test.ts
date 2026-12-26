import { describe, expect, it } from 'vitest';

import { createFakeContext } from '../testing/fakeContext';
import { drawEdge } from './edges';
import { boundaryPoint, center, rectAt } from './geometry';
import { NIGHT_PALETTE as p } from './palette';

const node = (x: number, y: number) => rectAt({ x, y }, 96, 48);

function edge(from: ReturnType<typeof node>, to: ReturnType<typeof node>) {
  const fake = createFakeContext();
  drawEdge(fake.ctx, from, to, p);
  const points = (name: string) =>
    fake
      .named(name)
      .map((c) => ({ x: c.args[0] as number, y: c.args[1] as number }));
  const [trackStart, headTip] = points('moveTo');
  const [trackEnd, cornerA, cornerB] = points('lineTo');
  return { fake, trackStart, trackEnd, headTip, cornerA, cornerB };
}

function expectPoint(actual: { x: number; y: number }, x: number, y: number) {
  expect(actual.x).toBeCloseTo(x, 6);
  expect(actual.y).toBeCloseTo(y, 6);
}

describe('drawEdge', () => {
  describe('geometry', () => {
    it('runs right from outline to outline, with the head touching the target', () => {
      const e = edge(node(0, 0), node(200, 0));
      expectPoint(e.trackStart, 51, 0);
      expectPoint(e.trackEnd, 141, 0); // stops under the head
      expectPoint(e.headTip, 149, 0);
      expectPoint(e.cornerA, 138, 6.5);
      expectPoint(e.cornerB, 138, -6.5);
    });

    it('runs left', () => {
      const e = edge(node(200, 0), node(0, 0));
      expectPoint(e.trackStart, 149, 0);
      expectPoint(e.trackEnd, 59, 0);
      expectPoint(e.headTip, 51, 0);
      expectPoint(e.cornerA, 62, -6.5);
      expectPoint(e.cornerB, 62, 6.5);
    });

    it('runs down', () => {
      const e = edge(node(0, 0), node(0, 120));
      expectPoint(e.trackStart, 0, 27);
      expectPoint(e.trackEnd, 0, 85);
      expectPoint(e.headTip, 0, 93);
      expectPoint(e.cornerA, -6.5, 82);
      expectPoint(e.cornerB, 6.5, 82);
    });

    it('runs up, with the head not mirrored', () => {
      const e = edge(node(0, 120), node(0, 0));
      expectPoint(e.trackStart, 0, 93);
      expectPoint(e.trackEnd, 0, 35);
      expectPoint(e.headTip, 0, 27);
      expectPoint(e.cornerA, 6.5, 38);
      expectPoint(e.cornerB, -6.5, 38);
    });

    it('runs diagonally along the line between the centers', () => {
      const from = node(0, 0);
      const to = node(-200, 120);
      const e = edge(from, to);
      const tip = boundaryPoint(to, center(from), 3);
      expectPoint(e.headTip, tip.x, tip.y);
      expect(e.trackStart.x).toBeCloseTo(-42.5725, 3);
      expect(e.trackStart.y).toBeCloseTo(25.5435, 3);
      // Track direction is parallel to (-200, 120).
      const dx = e.trackEnd.x - e.trackStart.x;
      const dy = e.trackEnd.y - e.trackStart.y;
      expect(dx * 120 - dy * -200).toBeCloseTo(0, 6);
      // The head stays outside the target, whose top edge is at y = 96.
      expect(e.cornerA.y).toBeLessThan(96);
      expect(e.cornerB.y).toBeLessThan(96);
    });

    it('is exact far from the origin', () => {
      const near = edge(node(200, 0), node(0, 0));
      const far = edge(node(1e6 + 200, -1e6), node(1e6, -1e6));
      for (const key of [
        'trackStart',
        'trackEnd',
        'headTip',
        'cornerA',
        'cornerB',
      ] as const) {
        expect(far[key].x - 1e6).toBeCloseTo(near[key].x, 6);
        expect(far[key].y + 1e6).toBeCloseTo(near[key].y, 6);
      }
    });
  });

  describe('nodes too close for an arrow', () => {
    it.each([
      ['identical', 0],
      ['overlapping', 20],
      ['touching', 96],
      ['4 units apart', 106],
      ['shorter than the head', 110],
    ])('draws nothing when %s', (_, dx) => {
      const { fake } = edge(node(0, 0), node(dx, 0));
      expect(fake.named('moveTo')).toEqual([]);
      expect(fake.named('lineTo')).toEqual([]);
      expect(fake.named('fill')).toEqual([]);
    });

    it('draws a head-only-length edge without reversing', () => {
      // Exactly HEAD_LENGTH (11) between the gapped ends.
      const e = edge(node(0, 0), node(113, 0));
      expectPoint(e.trackStart, 51, 0);
      expectPoint(e.trackEnd, 54, 0);
      expectPoint(e.headTip, 62, 0);
      expect(e.cornerA.x).toBeCloseTo(51, 6);
    });

    it('draws nothing for a rect with NaN coordinates', () => {
      const fake = createFakeContext();
      expect(() =>
        drawEdge(fake.ctx, { x: NaN, y: 0, w: 96, h: 48 }, node(300, 0), p),
      ).not.toThrow();
      expect(fake.named('moveTo')).toEqual([]);
    });
  });

  describe('context state', () => {
    it('draws a 4px round-capped track and a filled head in the line color', () => {
      const { fake } = edge(node(0, 0), node(200, 0));
      const set = (prop: string) =>
        fake.named(`set ${prop}`).map((c) => c.args[0]);
      expect(set('strokeStyle')).toEqual([p.line]);
      expect(set('fillStyle')).toEqual([p.line]);
      expect(set('lineWidth')).toEqual([4]);
      expect(set('lineCap')).toEqual(['round']);
      expect(fake.named('stroke')).toHaveLength(1);
      expect(fake.named('fill')).toHaveLength(1);
      const names = fake.calls.map((c) => c.name);
      expect(names.indexOf('setLineDash')).toBeLessThan(
        names.indexOf('stroke'),
      );
      expect(fake.named('setLineDash')[0].args[0]).toEqual([]);
    });

    it('leaves the context as it found it', () => {
      const { fake } = edge(node(0, 0), node(200, 0));
      expect(fake.named('save')).toHaveLength(fake.named('restore').length);
      expect(fake.state().lineCap).toBeUndefined();
      expect(fake.state().lineWidth).toBeUndefined();
      expect(fake.state().strokeStyle).toBeUndefined();
    });
  });
});
