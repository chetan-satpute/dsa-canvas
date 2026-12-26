import { describe, expect, it } from 'vitest';

import { ARRAY_GAP, NODE_SIZE } from '../canvas/style/nodes';
import { ArrayStructure } from './ArrayStructure';

describe('ArrayStructure', () => {
  it('holds its values and capacity', () => {
    const a = new ArrayStructure([4, 9, null], { capacity: 5 });
    expect(a.size).toBe(3);
    expect(a.capacity).toBe(5);
    expect(a.get(1)).toBe(9);
    expect(a.get(2)).toBeNull();
  });

  it('defaults the capacity to the number of values', () => {
    expect(new ArrayStructure([1, 2]).capacity).toBe(2);
  });

  it('lays out one cell per slot, ARRAY_GAP apart, from its origin', () => {
    const scene = new ArrayStructure([4, 9], {
      capacity: 3,
      origin: { x: 10, y: 20 },
    }).layout();
    expect(scene.edges).toEqual([]);
    expect(scene.nodes.map((n) => n.center)).toEqual([
      { x: 10 + 48, y: 44 },
      { x: 10 + 48 + NODE_SIZE.w + ARRAY_GAP, y: 44 },
      { x: 10 + 48 + 2 * (NODE_SIZE.w + ARRAY_GAP), y: 44 },
    ]);
  });

  it('draws values, indexes below, and spare slots as empty', () => {
    const { nodes } = new ArrayStructure([4, null], { capacity: 3 }).layout();
    expect(nodes.map((n) => [n.id, n.value, n.state, n.below])).toEqual([
      ['cell-0', '4', 'default', ['0']],
      ['cell-1', null, 'default', ['1']],
      ['cell-2', null, 'empty', ['2']],
    ]);
  });

  it('shows states and pointers', () => {
    const a = new ArrayStructure([4, 9, 2], { capacity: 5 });
    a.setState(1, 'active');
    a.point('i', 1);
    a.point('j', 1);
    a.point('size', 3);
    const { nodes } = a.layout();
    expect(nodes[1]).toMatchObject({ state: 'active', above: ['i', 'j'] });
    expect(nodes[3].above).toEqual(['size']);
  });
});

describe('ArrayStructure edge cases', () => {
  it.each([-1, 2.5, NaN, Infinity, -Infinity])(
    'rejects capacity %s',
    (capacity) => {
      expect(() => new ArrayStructure([], { capacity })).toThrow(RangeError);
    },
  );

  it('rejects a capacity too large to draw, when built', () => {
    expect(() => new ArrayStructure([], { capacity: 2 ** 32 })).toThrow(
      RangeError,
    );
    expect(() => new ArrayStructure([], { capacity: 10_001 })).toThrow(
      RangeError,
    );
    expect(
      new ArrayStructure([], { capacity: 10_000 }).layout().nodes,
    ).toHaveLength(10_000);
  });

  it('falls back to the number of values for an undefined capacity', () => {
    expect(
      new ArrayStructure([1, 2, 3], { capacity: undefined }).capacity,
    ).toBe(3);
  });

  it('rejects more values than capacity', () => {
    expect(() => new ArrayStructure([1, 2, 3], { capacity: 2 })).toThrow(
      RangeError,
    );
  });

  describe('capacity 0', () => {
    const empty = () => new ArrayStructure([], { capacity: 0 });

    it('lays out nothing', () => {
      expect(empty().size).toBe(0);
      expect(empty().layout()).toEqual({ nodes: [], edges: [] });
    });

    it('has no slot to address, with a clear message', () => {
      expect(() => empty().get(0)).toThrow(/empty/);
      expect(() => empty().setState(0, 'active')).toThrow(RangeError);
      expect(() => empty().point('i', 0)).toThrow(RangeError);
      expect(() => empty().stateOf(0)).toThrow(RangeError);
    });
  });

  it.each([-1, 1.5, NaN, Infinity, 2, 3])(
    'get(%s) throws outside the used slots',
    (i) => {
      expect(() => new ArrayStructure([4, 9], { capacity: 4 }).get(i)).toThrow(
        RangeError,
      );
    },
  );

  it('treats -0 as index 0', () => {
    expect(new ArrayStructure([4, 9]).get(-0)).toBe(4);
  });

  it('accepts metadata on spare slots up to the capacity', () => {
    const a = new ArrayStructure([4], { capacity: 3 });
    a.setState(2, 'active');
    a.point('p', 2);
    expect(a.layout().nodes[2]).toMatchObject({
      value: null,
      state: 'active',
      above: ['p'],
    });
    expect(() => a.setState(3, 'active')).toThrow(RangeError);
    expect(() => a.setState(-1, 'active')).toThrow(RangeError);
    expect(() => a.point('p', 1.5)).toThrow(RangeError);
  });

  it('draws an explicit removed state on a spare slot', () => {
    const a = new ArrayStructure([4], { capacity: 3 });
    a.setState(2, 'removed');
    expect(a.layout().nodes[2].state).toBe('removed');
  });

  it('keeps an empty-string value apart from a spare slot', () => {
    const { nodes } = new ArrayStructure(['', null], { capacity: 3 }).layout();
    expect(nodes.map((n) => [n.value, n.state])).toEqual([
      ['', 'default'],
      [null, 'default'],
      [null, 'empty'],
    ]);
  });

  it('copies the values it is given', () => {
    const values = [1, 2];
    const a = new ArrayStructure(values);
    values[0] = 99;
    values.push(3);
    expect(a.get(0)).toBe(1);
    expect(a.size).toBe(2);
    expect(a.capacity).toBe(2);
  });
});
