import { describe, expect, it } from 'vitest';

import { cursorOnHover, grabOnPress } from './pressPolicy';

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

describe('cursorOnHover', () => {
  it('shows move over anything a mouse could grab', () => {
    expect(cursorOnHover({ hit: a, selected: null, placing: false })).toBe(
      'move',
    );
    expect(cursorOnHover({ hit: a, selected: b, placing: false })).toBe('move');
  });

  it('shows the default over empty canvas, where a press pans', () => {
    expect(cursorOnHover({ hit: null, selected: a, placing: false })).toBe(
      null,
    );
  });

  it('shows a crosshair while placing, over anything', () => {
    expect(cursorOnHover({ hit: a, selected: a, placing: true })).toBe(
      'crosshair',
    );
    expect(cursorOnHover({ hit: null, selected: null, placing: true })).toBe(
      'crosshair',
    );
  });

  it('shows move only over the selected item while locked', () => {
    expect(
      cursorOnHover({ hit: a, selected: a, placing: false, locked: true }),
    ).toBe('move');
    expect(
      cursorOnHover({ hit: b, selected: a, placing: false, locked: true }),
    ).toBe(null);
  });
});
