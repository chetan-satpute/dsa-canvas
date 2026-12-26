import { describe, expect, it } from 'vitest';

import { drawSampleScene } from './sampleScene';
import { ARRAY_GAP, NODE_SIZE } from './style/nodes';
import { NIGHT_PALETTE as p } from './style/palette';
import { createFakeContext } from './testing/fakeContext';

describe('drawSampleScene', () => {
  const fake = createFakeContext();
  drawSampleScene(fake.ctx, p);
  const texts = fake.named('fillText').map((c) => c.args[0]);

  it('draws every edge (none skipped as too short)', () => {
    // 4 list edges + 6 tree edges, one closed head each.
    expect(fake.named('closePath')).toHaveLength(10);
  });

  it('shows capacity slots and missing values as hyphens', () => {
    expect(texts.filter((t) => t === '-').length).toBeGreaterThanOrEqual(3);
  });

  it('spaces array cells 8 units apart, centered on the origin', () => {
    // Each node's fill path is a roundRect at its full size; array row is y = -424.
    const xs = [
      ...new Set(
        fake
          .named('roundRect')
          .filter((c) => c.args[1] === -424 && c.args[2] === NODE_SIZE.w)
          .map((c) => c.args[0] as number),
      ),
    ];
    expect(xs).toHaveLength(8);
    for (let i = 1; i < xs.length; i++) {
      expect(xs[i] - (xs[i - 1] + NODE_SIZE.w)).toBe(ARRAY_GAP);
    }
    expect(xs[0] + (xs.at(-1)! + NODE_SIZE.w)).toBe(0);
  });

  it('stacks two pointers on one array cell, the second above the first', () => {
    const y = (text: string) =>
      fake.named('fillText').find((c) => c.args[0] === text)!.args[2] as number;
    expect(y('j')).toBe(y('i') - 17);
  });

  it('labels the list and tree', () => {
    expect(texts).toEqual(
      expect.arrayContaining(['head', 'curr', 'tail', 'root']),
    );
  });

  it('leaves the context as it found it', () => {
    expect(fake.named('save')).toHaveLength(fake.named('restore').length);
    expect(fake.ctx.globalAlpha).toBe(1);
    expect(fake.state().lineCap).toBeUndefined();
  });
});
