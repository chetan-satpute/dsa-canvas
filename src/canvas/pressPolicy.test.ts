import { describe, expect, it } from 'vitest';

import { grabOnPress } from './pressPolicy';

const a = { name: 'a' };
const b = { name: 'b' };

describe('grabOnPress', () => {
  it('lets a mouse grab whatever it presses, selected or not', () => {
    expect(
      grabOnPress({
        hit: a,
        selected: null,
        pointerType: 'mouse',
        placing: false,
      }),
    ).toBe(a);
    expect(
      grabOnPress({
        hit: a,
        selected: b,
        pointerType: 'mouse',
        placing: false,
      }),
    ).toBe(a);
  });

  it.each(['touch', 'pen'])(
    'lets %s grab only the selected item, so one finger can pan',
    (pointerType) => {
      expect(
        grabOnPress({ hit: a, selected: null, pointerType, placing: false }),
      ).toBeNull();
      expect(
        grabOnPress({ hit: a, selected: b, pointerType, placing: false }),
      ).toBeNull();
      expect(
        grabOnPress({ hit: a, selected: a, pointerType, placing: false }),
      ).toBe(a);
    },
  );

  it('grabs nothing on empty canvas', () => {
    expect(
      grabOnPress({
        hit: null,
        selected: a,
        pointerType: 'mouse',
        placing: false,
      }),
    ).toBeNull();
  });

  it('grabs nothing while placing, so every press can become a tap', () => {
    expect(
      grabOnPress({ hit: a, selected: a, pointerType: 'mouse', placing: true }),
    ).toBeNull();
    expect(
      grabOnPress({ hit: a, selected: a, pointerType: 'touch', placing: true }),
    ).toBeNull();
  });

  describe('while the selection is locked (an algorithm is running)', () => {
    it.each(['mouse', 'touch', 'pen'])(
      'lets a %s grab only the selected item',
      (pointerType) => {
        const press = {
          selected: a,
          pointerType,
          placing: false,
          locked: true,
        };
        expect(grabOnPress({ ...press, hit: a })).toBe(a);
        expect(grabOnPress({ ...press, hit: b })).toBeNull();
        expect(grabOnPress({ ...press, hit: null })).toBeNull();
      },
    );
  });
});
