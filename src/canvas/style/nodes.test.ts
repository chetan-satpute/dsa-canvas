import { describe, expect, it } from 'vitest';

import { createFakeContext } from '../testing/fakeContext';
import { drawEdge } from './edges';
import { rectAt } from './geometry';
import {
  drawNode,
  NODE_SIZE,
  type NodeState,
  stateColor,
  VALUE_FONT,
} from './nodes';
import { NIGHT_PALETTE as p } from './palette';

const r = { x: 0, y: 0, w: 96, h: 48 };
const BANDED: NodeState[] = [
  'default',
  'active',
  'visited',
  'comparing',
  'missed',
];
const TINTED: NodeState[] = ['active', 'visited', 'comparing', 'missed'];

function draw(state: NodeState, value?: string | null, rect = r) {
  // Only a missing argument means '42': an explicit undefined stays undefined.
  const v = arguments.length >= 2 ? value : '42';
  const fake = createFakeContext();
  drawNode(fake.ctx, rect, v, state, p);
  const set = (prop: string) => fake.named(`set ${prop}`).map((c) => c.args[0]);
  const text = fake.named('fillText')[0];
  return { fake, set, text };
}

describe('NODE_SIZE', () => {
  it('is 2:1', () => {
    expect(NODE_SIZE.w / NODE_SIZE.h).toBe(2);
  });
});

describe('stateColor', () => {
  it('maps each state to its theme color', () => {
    expect(stateColor('active', p, 'idle')).toBe(p.active);
    expect(stateColor('visited', p, 'idle')).toBe(p.visited);
    expect(stateColor('comparing', p, 'idle')).toBe(p.comparing);
    expect(stateColor('removed', p, 'idle')).toBe(p.removed);
  });

  it('colours a missed node (a search that found nothing) red, like removed', () => {
    expect(stateColor('missed', p, 'idle')).toBe(p.removed);
  });

  it('gives the idle color for default, empty and unknown states', () => {
    expect(stateColor('default', p, 'idle')).toBe('idle');
    expect(stateColor('empty', p, 'idle')).toBe('idle');
    expect(stateColor('foo' as NodeState, p, 'idle')).toBe('idle');
  });
});

describe('drawNode', () => {
  describe('fill and tint', () => {
    it.each(BANDED)('fills %s with the raised surface', (state) => {
      expect(draw(state).set('fillStyle')[0]).toBe(p.raised);
    });

    it.each(TINTED)('tints %s with its color at 20%', (state) => {
      const { fake, set } = draw(state);
      expect(set('globalAlpha')).toContain(0.2);
      expect(set('fillStyle')).toContain(stateColor(state, p, ''));
      // The tint is scoped: alpha is back to 1 for the band and text.
      expect(fake.named('fillRect')[0].alpha).toBe(1);
      expect(fake.named('fillText')[0].alpha).toBe(1);
    });

    it.each<NodeState>(['default', 'removed', 'empty'])(
      'does not tint %s',
      (state) => {
        expect(draw(state).set('globalAlpha')).toEqual([]);
      },
    );

    it('multiplies the tint with the alpha already set', () => {
      const fake = createFakeContext();
      fake.ctx.globalAlpha = 0.5;
      drawNode(fake.ctx, r, '42', 'visited', p);
      expect(fake.named('set globalAlpha').map((c) => c.args[0])).toContain(
        0.1,
      );
    });

    it('fills a removed node with the background', () => {
      const { fake, set } = draw('removed');
      expect(set('fillStyle')[0]).toBe(p.background);
      expect(fake.named('fill')).toHaveLength(1);
    });

    it('fills an empty (capacity) slot with the background, like removed', () => {
      const { fake, set } = draw('empty');
      expect(set('fillStyle')[0]).toBe(p.background);
      expect(fake.named('fill')).toHaveLength(1);
    });
  });

  describe('band', () => {
    it.each(BANDED)('draws a 4px band clipped to %s', (state) => {
      const { fake, set } = draw(state);
      expect(fake.named('clip')).toHaveLength(1);
      expect(fake.named('fillRect')[0].args).toEqual([0, 0, 96, 4]);
      expect(set('fillStyle')).toContain(stateColor(state, p, p.track));
    });

    it.each<NodeState>(['removed', 'empty'])(
      'draws no band when %s',
      (state) => {
        const { fake } = draw(state);
        expect(fake.named('clip')).toEqual([]);
        expect(fake.named('fillRect')).toEqual([]);
      },
    );
  });

  describe('outline', () => {
    it.each<NodeState>([...BANDED, 'removed', 'empty'])(
      'runs a 1px outline inside the edge when %s',
      (state) => {
        const { fake, set } = draw(state);
        expect(fake.named('roundRect').at(-1)!.args).toEqual([
          0.5, 0.5, 95, 47, 7.5,
        ]);
        expect(set('lineWidth')).toEqual([1]);
        expect(fake.named('stroke')).toHaveLength(1);
      },
    );

    it.each(BANDED)('matches the band color when %s', (state) => {
      expect(draw(state).set('strokeStyle')).toEqual([
        stateColor(state, p, p.track),
      ]);
    });

    it('is dashed like removed, in the default color, for an empty slot', () => {
      const { fake, set } = draw('empty');
      expect(set('strokeStyle')).toEqual([p.track]);
      expect(set('lineCap')).toEqual(['butt']);
      const names = fake.calls.map((c) => c.name);
      const dashAt = fake.calls.findIndex(
        (c) => c.name === 'setLineDash' && (c.args[0] as number[]).length,
      );
      expect(fake.calls[dashAt].args[0]).toEqual([5, 4]);
      expect(dashAt).toBeLessThan(names.indexOf('stroke'));
    });

    it('draws an empty slot exactly like removed apart from colors', () => {
      const shape = (state: NodeState) =>
        draw(state, null)
          .fake.calls.filter(
            (c) => !/^set (fillStyle|strokeStyle)$/.test(c.name),
          )
          .map((c) => [c.name, c.args]);
      expect(shape('empty')).toEqual(shape('removed'));
    });

    it('is dashed in the removed color for a removed node, with butt caps', () => {
      const { fake, set } = draw('removed');
      expect(set('strokeStyle')).toEqual([p.removed]);
      const names = fake.calls.map((c) => c.name);
      const dashAt = fake.calls.findIndex(
        (c) => c.name === 'setLineDash' && (c.args[0] as number[]).length,
      );
      expect(fake.calls[dashAt].args[0]).toEqual([5, 4]);
      expect(dashAt).toBeLessThan(names.indexOf('stroke'));
      expect(set('lineCap')).toEqual(['butt']);
    });

    it('is not affected by round caps left by an edge drawn before it', () => {
      const fake = createFakeContext();
      fake.ctx.lineCap = 'round';
      drawEdge(fake.ctx, rectAt({ x: -200, y: 0 }, 96, 48), r, p);
      drawNode(fake.ctx, r, '42', 'removed', p);
      const strokeAt = fake.calls.map((c) => c.name).lastIndexOf('stroke');
      const lastCap = fake.calls
        .slice(0, strokeAt)
        .filter((c) => c.name === 'set lineCap')
        .at(-1);
      expect(lastCap?.args[0]).toBe('butt');
    });
  });

  describe('value', () => {
    it.each(BANDED)('is centered below the band when %s', (state) => {
      const { text } = draw(state);
      expect(text.args.slice(0, 3)).toEqual(['42', 48, 26]);
    });

    it.each<NodeState>(['removed', 'empty'])(
      'is centered in the whole node when %s (no band)',
      (state) => {
        expect(draw(state).text.args.slice(0, 3)).toEqual(['42', 48, 24]);
      },
    );

    it('is Ubuntu Mono, centered, in the foreground color', () => {
      const { set } = draw('default');
      expect(set('font')).toEqual([VALUE_FONT]);
      expect(set('textAlign')).toEqual(['center']);
      expect(set('textBaseline')).toEqual(['middle']);
      expect(set('fillStyle').at(-1)).toBe(p.foreground);
    });

    it('is the removed color, not struck through, when removed', () => {
      const { fake, set } = draw('removed');
      expect(set('fillStyle').at(-1)).toBe(p.removed);
      expect(fake.named('lineTo')).toEqual([]);
    });

    it.each([
      ['empty string', ''],
      ['null', null],
      ['undefined', undefined],
    ])('shows a muted hyphen for %s', (_, value) => {
      const { text, set } = draw('default', value);
      expect(text.args[0]).toBe('-');
      expect(set('fillStyle').at(-1)).toBe(p.muted);
    });

    it('shows a hyphen in an empty slot too', () => {
      expect(draw('empty', null).text.args[0]).toBe('-');
    });

    it('treats "0" as a value', () => {
      expect(draw('default', '0').text.args[0]).toBe('0');
    });

    it('squeezes long values to fit inside the node', () => {
      const { text } = draw('default', 'x'.repeat(30));
      expect(text.args[3]).toBe(96 - 16);
    });
  });

  describe('robustness', () => {
    it('draws an unknown state exactly like default', () => {
      expect(draw('foo' as NodeState).fake.calls).toEqual(
        draw('default').fake.calls,
      );
    });

    it('never passes a negative size or oversized radius for tiny rects', () => {
      for (const rect of [
        { x: 0, y: 0, w: 20, h: 10 },
        { x: 0, y: 0, w: 0.5, h: 0.5 },
        { x: 0, y: 0, w: 0, h: 0 },
      ]) {
        for (const c of draw('default', '1', rect).fake.named('roundRect')) {
          const [, , w, h, radius] = c.args as number[];
          expect(w).toBeGreaterThanOrEqual(0);
          expect(h).toBeGreaterThanOrEqual(0);
          expect(radius).toBeLessThanOrEqual(Math.min(w, h) / 2);
        }
      }
    });

    it.each<NodeState>([...BANDED, 'removed', 'empty'])(
      'leaves the context as it found it when %s',
      (state) => {
        const { fake } = draw(state);
        expect(fake.named('save')).toHaveLength(fake.named('restore').length);
        expect(fake.ctx.globalAlpha).toBe(1);
        expect(fake.state().font).toBeUndefined();
        expect(fake.state().lineCap).toBeUndefined();
        expect(fake.state().fillStyle).toBeUndefined();
      },
    );
  });
});
