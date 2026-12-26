import { describe, expect, it } from 'vitest';

import { createFakeContext } from '../testing/fakeContext';
import { rectAt } from './geometry';
import { drawLabel, LABEL_FONT } from './labels';
import { drawNode } from './nodes';
import { font, NIGHT_PALETTE as p } from './palette';

const node = rectAt({ x: 0, y: 0 }, 96, 48);

function label(side: 'above' | 'below', text = 'head') {
  const fake = createFakeContext();
  drawLabel(fake.ctx, node, text, side, p);
  const set = (prop: string) => fake.named(`set ${prop}`).map((c) => c.args[0]);
  return { fake, set };
}

describe('drawLabel', () => {
  it('sits 8 units above the node, on its bottom baseline', () => {
    const { fake, set } = label('above');
    expect(fake.named('fillText')[0].args).toEqual(['head', 0, -32]);
    expect(set('textBaseline')).toEqual(['bottom']);
  });

  it('sits 8 units below the node, on its top baseline', () => {
    const { fake, set } = label('below');
    expect(fake.named('fillText')[0].args).toEqual(['head', 0, 32]);
    expect(set('textBaseline')).toEqual(['top']);
  });

  it('is 14px Ubuntu Mono, centered, in the muted color', () => {
    const { set } = label('below');
    expect(LABEL_FONT).toBe(font(14));
    expect(set('font')).toEqual([LABEL_FONT]);
    expect(set('textAlign')).toEqual(['center']);
    expect(set('fillStyle')).toEqual([p.muted]);
  });

  it('draws nothing for empty text', () => {
    expect(label('above', '').fake.calls).toEqual([]);
  });

  it('sets its own font and baseline after a node', () => {
    const fake = createFakeContext();
    drawNode(fake.ctx, node, '42', 'default', p);
    drawLabel(fake.ctx, node, 'head', 'above', p);
    const last = fake.named('fillText').at(-1)!;
    expect(last.args[0]).toBe('head');
    const before = fake.calls.slice(0, fake.calls.indexOf(last));
    expect(before.filter((c) => c.name === 'set font').at(-1)?.args[0]).toBe(
      LABEL_FONT,
    );
    expect(
      before.filter((c) => c.name === 'set textBaseline').at(-1)?.args[0],
    ).toBe('bottom');
  });

  it('leaves the context as it found it', () => {
    const { fake } = label('above');
    expect(fake.named('save')).toHaveLength(fake.named('restore').length);
    expect(fake.state().font).toBeUndefined();
    expect(fake.state().textBaseline).toBeUndefined();
  });
});
