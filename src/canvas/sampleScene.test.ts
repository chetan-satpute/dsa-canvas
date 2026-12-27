import { describe, expect, it } from 'vitest';

import { drawScene } from './drawScene';
import { createSampleStructures } from './sampleScene';
import { ARRAY_GAP, NODE_SIZE } from './style/nodes';
import { NIGHT_PALETTE as p } from './style/palette';
import { createFakeContext } from './testing/fakeContext';

describe('createSampleStructures', () => {
  const fake = createFakeContext();
  for (const s of createSampleStructures()) drawScene(fake.ctx, s.layout(), p);
  const texts = fake.named('fillText').map((c) => c.args[0]);

  it('draws every edge (none skipped as too short)', () => {
    // 4 list edges + 6 tree edges, one closed head each.
    expect(fake.named('closePath')).toHaveLength(10);
  });

  it('shows capacity slots and missing values as hyphens', () => {
    expect(texts.filter((t) => t === '-')).toHaveLength(4);
  });

  it('spaces array cells 8 units apart, centered on the origin', () => {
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

  it('shows plain structures: no visualisation states or pointers', () => {
    for (const s of createSampleStructures()) {
      for (const node of s.layout().nodes) {
        expect(['default', 'empty']).toContain(node.state);
        expect(node.below.every((l) => /^\d+$/.test(l))).toBe(true);
      }
    }
  });

  it('labels only the built-in list and tree positions', () => {
    const labels = createSampleStructures()
      .flatMap((s) => s.layout().nodes)
      .flatMap((n) => n.above);
    expect(labels.sort()).toEqual(['head', 'root', 'tail']);
  });

  it('leaves the context as it found it', () => {
    expect(fake.named('save')).toHaveLength(fake.named('restore').length);
    expect(fake.ctx.globalAlpha).toBe(1);
    expect(fake.state().lineCap).toBeUndefined();
  });
});
