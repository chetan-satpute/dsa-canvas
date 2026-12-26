import { describe, expect, it } from 'vitest';

import { createFakeContext } from '../testing/fakeContext';
import { rectAt } from './geometry';
import { drawLabels, LABEL_FONT, LABEL_LINE_HEIGHT } from './labels';
import { drawNode } from './nodes';
import { font, NIGHT_PALETTE as p } from './palette';

const node = rectAt({ x: 0, y: 0 }, 96, 48); // top -24, bottom 24

function labels(side: 'above' | 'below', texts: string[]) {
  const fake = createFakeContext();
  drawLabels(fake.ctx, node, texts, side, p);
  const set = (prop: string) => fake.named(`set ${prop}`).map((c) => c.args[0]);
  const drawn = fake.named('fillText').map((c) => c.args);
  return { fake, set, drawn };
}

describe('drawLabels', () => {
  describe('one label', () => {
    it('sits 8 units above the node, on its bottom baseline', () => {
      const { drawn, set } = labels('above', ['head']);
      expect(drawn).toEqual([['head', 0, -32]]);
      expect(set('textBaseline')).toEqual(['bottom']);
    });

    it('sits 8 units below the node, on its top baseline', () => {
      const { drawn, set } = labels('below', ['0']);
      expect(drawn).toEqual([['0', 0, 32]]);
      expect(set('textBaseline')).toEqual(['top']);
    });
  });

  describe('stacking', () => {
    it('has a 17-unit line height', () => {
      expect(LABEL_LINE_HEIGHT).toBe(17);
    });

    it('stacks upwards above the node, first label nearest', () => {
      const { drawn } = labels('above', ['i', 'j']);
      expect(drawn).toEqual([
        ['i', 0, -32],
        ['j', 0, -49],
      ]);
    });

    it('stacks downwards below the node, first label nearest', () => {
      const { drawn } = labels('below', ['lo', 'mid', 'hi']);
      expect(drawn).toEqual([
        ['lo', 0, 32],
        ['mid', 0, 49],
        ['hi', 0, 66],
      ]);
    });

    it('skips empty labels without leaving a gap', () => {
      const { drawn } = labels('above', ['', 'i', '', 'j']);
      expect(drawn).toEqual([
        ['i', 0, -32],
        ['j', 0, -49],
      ]);
    });

    it('centers every line on the node, wherever it is', () => {
      const fake = createFakeContext();
      const far = rectAt({ x: 1000, y: -500 }, 96, 48);
      drawLabels(fake.ctx, far, ['a', 'b'], 'below', p);
      expect(fake.named('fillText').map((c) => c.args[1])).toEqual([
        1000, 1000,
      ]);
    });
  });

  describe('nothing to draw', () => {
    it.each([[[]], [['']], [['', '']]])('draws nothing for %j', (texts) => {
      expect(labels('above', texts).fake.calls).toEqual([]);
    });
  });

  describe('style and state', () => {
    it('is 14px Ubuntu Mono, centered, in the muted color', () => {
      const { set } = labels('below', ['a', 'b']);
      expect(LABEL_FONT).toBe(font(14));
      expect(set('font')).toEqual([LABEL_FONT]);
      expect(set('textAlign')).toEqual(['center']);
      expect(set('fillStyle')).toEqual([p.muted]);
    });

    it('sets its own font and baseline after a node', () => {
      const fake = createFakeContext();
      drawNode(fake.ctx, node, '42', 'default', p);
      drawLabels(fake.ctx, node, ['head'], 'above', p);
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
      const { fake } = labels('above', ['i', 'j']);
      expect(fake.named('save')).toHaveLength(fake.named('restore').length);
      expect(fake.state().font).toBeUndefined();
      expect(fake.state().textBaseline).toBeUndefined();
    });
  });
});
