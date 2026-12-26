import { describe, expect, it } from 'vitest';

import {
  boundaryPoint,
  center,
  containsPoint,
  rectAt,
  unionRect,
} from './geometry';

const node = rectAt({ x: 0, y: 0 }, 96, 48); // 2:1, centered on the origin

describe('rectAt / center', () => {
  it('centers a rect on a point and back', () => {
    expect(node).toEqual({ x: -48, y: -24, w: 96, h: 48 });
    expect(center(node)).toEqual({ x: 0, y: 0 });
  });
});

describe('boundaryPoint', () => {
  it('leaves through the middle of each side', () => {
    expect(boundaryPoint(node, { x: 500, y: 0 })).toEqual({ x: 48, y: 0 });
    expect(boundaryPoint(node, { x: -500, y: 0 })).toEqual({ x: -48, y: 0 });
    expect(boundaryPoint(node, { x: 0, y: 500 })).toEqual({ x: 0, y: 24 });
    expect(boundaryPoint(node, { x: 0, y: -500 })).toEqual({ x: 0, y: -24 });
  });

  it('leaves through the top or bottom when the target is steeper than the corner', () => {
    // The corner direction of a 2:1 rect is (2, 1); (1, 1) is steeper.
    const p = boundaryPoint(node, { x: 100, y: 100 });
    expect(p.y).toBeCloseTo(24, 10);
    expect(p.x).toBeCloseTo(24, 10);
  });

  it('hits the corner exactly along the diagonal', () => {
    const p = boundaryPoint(node, { x: 200, y: 100 });
    expect(p.x).toBeCloseTo(48, 10);
    expect(p.y).toBeCloseTo(24, 10);
  });

  it('adds a gap along the ray', () => {
    expect(boundaryPoint(node, { x: 500, y: 0 }, 3).x).toBeCloseTo(51, 10);
    const p = boundaryPoint(node, { x: 0, y: -500 }, 3);
    expect(p.y).toBeCloseTo(-27, 10);
  });

  it('returns the center when the target is the center', () => {
    expect(boundaryPoint(node, { x: 0, y: 0 }, 3)).toEqual({ x: 0, y: 0 });
  });

  it('works for rects away from the origin', () => {
    const r = rectAt({ x: 1000, y: -500 }, 96, 48);
    expect(boundaryPoint(r, { x: 2000, y: -500 })).toEqual({
      x: 1048,
      y: -500,
    });
  });
});

describe('boundaryPoint, other shapes and odd input', () => {
  it('leaves a tall rect through its side for a 45° ray', () => {
    const tall = rectAt({ x: 0, y: 0 }, 48, 96);
    const p = boundaryPoint(tall, { x: 100, y: 100 });
    expect(p.x).toBeCloseTo(24, 10);
    expect(p.y).toBeCloseTo(24, 10);
  });

  it('leaves a very wide rect through its top or bottom', () => {
    const wide = rectAt({ x: 0, y: 0 }, 400, 10);
    const p = boundaryPoint(wide, { x: 1000, y: 30 });
    expect(p.x).toBeCloseTo(166.6667, 3);
    expect(p.y).toBeCloseTo(5, 10);
  });

  it('handles rays going up and left from negative coordinates', () => {
    const r = rectAt({ x: -300, y: -200 }, 96, 48);
    const p = boundaryPoint(r, { x: -1000, y: -900 });
    // Steeper than the 2:1 corner: leaves through the top edge.
    expect(p.y).toBeCloseTo(-224, 10);
    expect(p.x).toBeCloseTo(-324, 10);
  });

  it('uses the gap alone for a zero-size rect', () => {
    const dot = { x: 10, y: 10, w: 0, h: 0 };
    expect(boundaryPoint(dot, { x: 13, y: 14 })).toEqual({ x: 10, y: 10 });
    const p = boundaryPoint(dot, { x: 13, y: 14 }, 5);
    expect(p.x).toBeCloseTo(13, 10);
    expect(p.y).toBeCloseTo(14, 10);
  });

  it('does not clamp the gap (documented)', () => {
    expect(boundaryPoint(node, { x: 500, y: 0 }, 1000).x).toBeCloseTo(1048, 10);
    expect(boundaryPoint(node, { x: 500, y: 0 }, -100).x).toBeCloseTo(-52, 10);
  });

  it.each([
    { x: Infinity, y: 0 },
    { x: NaN, y: 5 },
    { x: 0, y: -Infinity },
  ])('returns the center for a target that is not finite: %o', (target) => {
    expect(boundaryPoint(node, target, 3)).toEqual({ x: 0, y: 0 });
  });
});

describe('containsPoint', () => {
  const r = { x: 0, y: 0, w: 96, h: 48 };

  it('includes the edges and excludes points outside', () => {
    expect(containsPoint(r, { x: 0, y: 0 })).toBe(true);
    expect(containsPoint(r, { x: 96, y: 48 })).toBe(true);
    expect(containsPoint(r, { x: 97, y: 10 })).toBe(false);
    expect(containsPoint(r, { x: 10, y: -1 })).toBe(false);
  });

  it('widens by the slop', () => {
    expect(containsPoint(r, { x: 100, y: 10 }, 4)).toBe(true);
    expect(containsPoint(r, { x: 100.5, y: 10 }, 4)).toBe(false);
  });

  it('is false for NaN', () => {
    expect(containsPoint(r, { x: NaN, y: 10 })).toBe(false);
  });
});

describe('unionRect', () => {
  it('holds both rects', () => {
    expect(
      unionRect({ x: 0, y: 0, w: 10, h: 10 }, { x: -5, y: 20, w: 10, h: 5 }),
    ).toEqual({
      x: -5,
      y: 0,
      w: 15,
      h: 25,
    });
  });

  it('is the outer rect when one contains the other', () => {
    const outer = { x: 0, y: 0, w: 100, h: 100 };
    expect(unionRect(outer, { x: 10, y: 10, w: 5, h: 5 })).toEqual(outer);
  });
});
