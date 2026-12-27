import { describe, expect, it } from 'vitest';

import type { Scene } from '../structures/scene';
import { drawScene } from './drawScene';
import { NIGHT_PALETTE as p } from './style/palette';
import { createFakeContext } from './testing/fakeContext';

const scene: Scene = {
  nodes: [
    {
      id: 'a',
      center: { x: 0, y: 0 },
      value: '1',
      state: 'default',
      above: ['head'],
      below: ['0'],
    },
    {
      id: 'b',
      center: { x: 200, y: 0 },
      value: '2',
      state: 'active',
      above: [],
      below: [],
    },
  ],
  edges: [{ from: 'a', to: 'b' }],
};

describe('drawScene', () => {
  it('draws edges before nodes, then each node with its labels', () => {
    const fake = createFakeContext();
    drawScene(fake.ctx, scene, p);
    const names = fake.calls.map((c) => c.name);
    expect(names.indexOf('closePath')).toBeLessThan(names.indexOf('roundRect'));
    expect(fake.named('fillText').map((c) => c.args[0])).toEqual([
      '1',
      'head',
      '0',
      '2',
    ]);
  });
});

describe('drawScene edge cases', () => {
  const node = (
    id: string,
    x: number,
    above: string[] = [],
    below: string[] = [],
  ) => ({
    id,
    center: { x, y: 0 },
    value: id,
    state: 'default' as const,
    above,
    below,
  });

  it('draws nothing for an empty scene', () => {
    const fake = createFakeContext();
    drawScene(fake.ctx, { nodes: [], edges: [] }, p);
    expect(fake.calls).toEqual([]);
  });

  it('skips edges to or from missing nodes, and self-edges', () => {
    const fake = createFakeContext();
    drawScene(
      fake.ctx,
      {
        nodes: [node('a', 0)],
        edges: [
          { from: 'a', to: 'ghost' },
          { from: 'ghost', to: 'a' },
          { from: 'a', to: 'a' },
        ],
      },
      p,
    );
    expect(fake.named('closePath')).toEqual([]);
    expect(fake.named('fillText').map((c) => c.args[0])).toEqual(['a']);
  });

  it('draws a node without labels as just its value', () => {
    const fake = createFakeContext();
    drawScene(fake.ctx, { nodes: [node('a', 0)], edges: [] }, p);
    expect(fake.named('fillText')).toHaveLength(1);
  });

  it('skips empty labels', () => {
    const fake = createFakeContext();
    drawScene(fake.ctx, { nodes: [node('a', 0, ['', 'x'])], edges: [] }, p);
    const x = fake.named('fillText').find((c) => c.args[0] === 'x')!;
    expect(x.args[2]).toBe(-32); // the nearest label position
  });

  it('leaves the context as it found it', () => {
    const fake = createFakeContext();
    drawScene(fake.ctx, scene, p);
    expect(fake.named('save')).toHaveLength(fake.named('restore').length);
    expect(fake.ctx.globalAlpha).toBe(1);
    expect(fake.state().font).toBeUndefined();
  });
});

describe('drawScene captions', () => {
  it('draws each caption centred at its anchor, after the nodes', () => {
    const fake = createFakeContext();
    drawScene(
      fake.ctx,
      { ...scene, captions: [{ text: 'left', at: { x: 50, y: 90 } }] },
      p,
    );
    const texts = fake.named('fillText');
    expect(texts.at(-1)!.args.slice(0, 3)).toEqual(['left', 50, 90]);
    expect(fake.named('save')).toHaveLength(fake.named('restore').length);
  });
});
