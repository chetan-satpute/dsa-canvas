import { describe, expect, it } from 'vitest';

import { ArrayStructure, MAX_CAPACITY } from './ArrayStructure';
import { BinarySearchTree } from './BinarySearchTree';
import { fieldsOf, OPERATIONS } from './capabilities';
import { STRUCTURE_CATALOG } from './catalog';
import { LinkedList } from './LinkedList';
import {
  MAX_VALUES,
  parseIndex,
  parseValue,
  parseValues,
  RANDOM_MAX,
  randomValues,
  runOperation,
  VALUE_LIMIT,
} from './operations';

/** A fixed sequence standing in for Math.random. */
const sequence = (...values: number[]) => {
  let i = 0;
  return () => values[i++ % values.length];
};

const arrayValues = (a: ArrayStructure) =>
  Array.from({ length: a.size }, (_, i) => a.get(i));
const listValues = (l: LinkedList) =>
  Array.from({ length: l.size }, (_, i) => l.get(i));
const treeValues = (t: BinarySearchTree) =>
  t.layout().nodes.map((n) => Number(n.value));

describe('parseValue', () => {
  it.each([
    ['42', 42],
    [' 7 ', 7],
    ['-3', -3],
    ['+5', 5],
    ['0', 0],
    ['-0', 0],
    [String(VALUE_LIMIT), VALUE_LIMIT],
    [String(-VALUE_LIMIT), -VALUE_LIMIT],
    // The minus sign the range message shows (U+2212), as typed or pasted.
    ['\u22125', -5],
    [`\u2212${VALUE_LIMIT}`, -VALUE_LIMIT],
  ])('reads %j as %d', (text, value) => {
    expect(Object.is(parseValue(text), value)).toBe(true);
  });

  it('reads the minus sign the range message shows in a list too', () => {
    expect(parseValues('\u22123, 4')).toEqual([-3, 4]);
  });

  it.each([
    ['', /Enter a value/],
    ['   ', /Enter a value/],
    ['4.5', /whole number/],
    ['1e3', /whole number/],
    ['abc', /whole number/],
    ['0x10', /whole number/],
    ['- 3', /whole number/],
    [String(VALUE_LIMIT + 1), /from −999 to 999/],
    [String(-VALUE_LIMIT - 1), /from −999 to 999/],
  ])('rejects %j', (text, message) => {
    expect(() => parseValue(text)).toThrow(message);
  });
});

describe('parseIndex', () => {
  it.each([
    ['0', 0],
    [' 12 ', 12],
    ['+3', 3],
  ])('reads %j as %d', (text, index) => {
    expect(parseIndex(text)).toBe(index);
  });

  it.each(['', '-1', '1.5', 'one'])('rejects %j', (text) => {
    expect(() => parseIndex(text)).toThrow();
  });
});

describe('parseValues', () => {
  it.each([
    ['3, 1, 4', [3, 1, 4]],
    ['3,1,4', [3, 1, 4]],
    ['3 1 4', [3, 1, 4]],
    [' 3 ,, 1 , ', [3, 1]],
    ['5', [5]],
  ])('reads %j', (text, values) => {
    expect(parseValues(text)).toEqual(values);
  });

  it('rejects an empty list', () => {
    expect(() => parseValues(' , ')).toThrow(/Enter values/);
  });

  it('rejects any bad value in the list', () => {
    expect(() => parseValues('1, x, 3')).toThrow(/“x”/);
  });

  it(`allows at most ${MAX_VALUES} values`, () => {
    const many = (n: number) => Array.from({ length: n }, () => '1').join(',');
    expect(parseValues(many(MAX_VALUES))).toHaveLength(MAX_VALUES);
    expect(() => parseValues(many(MAX_VALUES + 1))).toThrow(/at most/);
  });
});

describe('randomValues', () => {
  it('draws different whole numbers from 1 to RANDOM_MAX', () => {
    const values = randomValues(20);
    expect(values).toHaveLength(20);
    expect(new Set(values).size).toBe(20);
    for (const v of values) {
      expect(Number.isInteger(v)).toBe(true);
      expect(v).toBeGreaterThanOrEqual(1);
      expect(v).toBeLessThanOrEqual(RANDOM_MAX);
    }
  });

  it('follows the random source', () => {
    expect(randomValues(3, sequence(0))).toEqual([1, 2, 3]);
    expect(randomValues(1, sequence(0.999999))).toEqual([RANDOM_MAX]);
  });

  it('never goes negative', () => {
    expect(randomValues(-1)).toEqual([]);
  });

  it('gives as many as asked past the pool size, repeating only then', () => {
    const values = randomValues(RANDOM_MAX + 10);
    expect(values).toHaveLength(RANDOM_MAX + 10);
    expect(new Set(values.slice(0, RANDOM_MAX)).size).toBe(RANDOM_MAX);
    for (const v of values) {
      expect(Number.isInteger(v)).toBe(true);
      expect(v).toBeGreaterThanOrEqual(1);
      expect(v).toBeLessThanOrEqual(RANDOM_MAX);
    }
  });
});

describe('runOperation', () => {
  /** Valid text for a field, so every listed operation can run. */
  const sample = { index: '0', value: '5', values: '3, 1, 4' } as const;
  const create = (kind: string) =>
    STRUCTURE_CATALOG.find((e) => e.kind === kind)!.create();

  it('runs every listed operation (the list and the runner agree)', () => {
    for (const entry of STRUCTURE_CATALOG) {
      for (const op of OPERATIONS[entry.kind]) {
        const structure = create(entry.kind);
        // Removing, or inserting after, needs a value that's already there.
        const present = String(structure.layout().nodes[0].value);
        const needsPresent = (name: string) =>
          name === 'after' || (op.id.startsWith('remove') && name === 'value');
        const inputs = Object.fromEntries(
          fieldsOf(op).map((f) => [
            f.name,
            needsPresent(f.name) ? present : sample[f.kind],
          ]),
        );
        const result = runOperation(structure, op.id, inputs, sequence(0.5));
        expect(result, `${entry.kind} ${op.id}`).toMatchObject({ ok: true });
      }
    }
  });

  it('throws for an operation the structure does not offer', () => {
    expect(() => runOperation(new LinkedList([1]), 'sort', {})).toThrow(
      /No operation/,
    );
  });

  describe('delete', () => {
    it.each(STRUCTURE_CATALOG.map((e) => e.kind))(
      'deletes a %s without touching it',
      (kind) => {
        const structure = create(kind);
        const size = structure.size;
        expect(runOperation(structure, 'delete', {})).toEqual({
          ok: true,
          deleted: true,
        });
        expect(structure.size).toBe(size);
      },
    );
  });

  describe('on an array', () => {
    const array = () => new ArrayStructure([1, 2, 3], { capacity: 5 });

    it('inserts', () => {
      const a = array();
      expect(runOperation(a, 'insert', { value: '9', index: '1' })).toEqual({
        ok: true,
        deleted: false,
      });
      expect(arrayValues(a)).toEqual([1, 9, 2, 3]);
    });

    it('blames the index when it is out of range', () => {
      const a = array();
      expect(runOperation(a, 'insert', { value: '9', index: '7' })).toEqual({
        ok: false,
        error: expect.stringMatching(/Index 7/),
        field: 'index',
      });
      expect(arrayValues(a)).toEqual([1, 2, 3]);
    });

    it('doubles a full array to make room', () => {
      const a = new ArrayStructure([1], { capacity: 1 });
      expect(runOperation(a, 'insert', { value: '9', index: '1' })).toEqual({
        ok: true,
        deleted: false,
      });
      expect(a.capacity).toBe(2);
    });

    it('blames no field when the array cannot grow any more', () => {
      const a = new ArrayStructure(new Array(MAX_CAPACITY).fill(0));
      expect(runOperation(a, 'insert', { value: '9', index: '0' })).toEqual({
        ok: false,
        error: expect.stringMatching(/can't grow/),
        field: undefined,
      });
    });

    it('checks every input before changing anything', () => {
      const a = array();
      expect(runOperation(a, 'insert', { value: 'x', index: '0' })).toEqual({
        ok: false,
        error: expect.any(String),
        field: 'value',
      });
      expect(runOperation(a, 'insert', { value: '1', index: '' })).toEqual({
        ok: false,
        error: 'Enter an index',
        field: 'index',
      });
      expect(arrayValues(a)).toEqual([1, 2, 3]);
    });

    it('sets a value at an index', () => {
      const a = array();
      runOperation(a, 'set-at', { index: '2', value: '-4' });
      expect(arrayValues(a)).toEqual([1, 2, -4]);
      expect(runOperation(a, 'set-at', { index: '3', value: '1' })).toEqual(
        expect.objectContaining({ ok: false, field: 'index' }),
      );
    });

    it('removes, and removing the last value deletes the array', () => {
      const a = new ArrayStructure([1, 2]);
      expect(runOperation(a, 'remove', { index: '0' })).toEqual({
        ok: true,
        deleted: false,
      });
      expect(runOperation(a, 'remove', { index: '0' })).toEqual({
        ok: true,
        deleted: true,
      });
    });

    it('sorts', () => {
      const a = new ArrayStructure([3, 1, 2]);
      runOperation(a, 'sort', {});
      expect(arrayValues(a)).toEqual([1, 2, 3]);
    });

    it('sets the whole array, growing it if needed', () => {
      const a = new ArrayStructure([1], { capacity: 2 });
      runOperation(a, 'set-array', { values: '4, 5, 6' });
      expect(arrayValues(a)).toEqual([4, 5, 6]);
      expect(a.capacity).toBe(3);
      expect(runOperation(a, 'set-array', { values: '' })).toEqual(
        expect.objectContaining({ ok: false, field: 'values' }),
      );
      expect(arrayValues(a)).toEqual([4, 5, 6]);
    });

    it('replaces the values with as many random ones, keeping capacity', () => {
      const a = array();
      runOperation(a, 'random', {}, sequence(0));
      expect(arrayValues(a)).toEqual([1, 2, 3]);
      runOperation(a, 'random', {}, sequence(0.999));
      expect(a.size).toBe(3);
      expect(arrayValues(a)).not.toEqual([1, 2, 3]);
      expect(a.capacity).toBe(5);
    });

    it('keeps every value of an array grown past the random pool', () => {
      const a = new ArrayStructure(
        Array.from({ length: RANDOM_MAX + 21 }, (_, i) => i),
      );
      runOperation(a, 'random', {});
      expect(a.size).toBe(RANDOM_MAX + 21);
    });
  });

  describe('on a linked list', () => {
    it('inserts at the head', () => {
      const l = new LinkedList([2]);
      runOperation(l, 'insert-head', { value: '1' });
      expect(listValues(l)).toEqual([1, 2]);
    });

    it('inserts after a value, blaming that field when it is missing', () => {
      const l = new LinkedList([1, 3]);
      runOperation(l, 'insert-after', { value: '2', after: '1' });
      expect(listValues(l)).toEqual([1, 2, 3]);
      expect(
        runOperation(l, 'insert-after', { value: '2', after: '9' }),
      ).toEqual({ ok: false, error: '9 is not in the list', field: 'after' });
      expect(
        runOperation(l, 'insert-after', { value: '2', after: '' }),
      ).toEqual({ ok: false, error: 'Enter a value', field: 'after' });
    });

    it('removes a value, and removing the last node deletes the list', () => {
      const l = new LinkedList([1, 2]);
      expect(runOperation(l, 'remove-value', { value: '9' })).toEqual({
        ok: false,
        error: '9 is not in the list',
        field: 'value',
      });
      expect(runOperation(l, 'remove-value', { value: '1' })).toEqual({
        ok: true,
        deleted: false,
      });
      expect(runOperation(l, 'remove-value', { value: '2' })).toEqual({
        ok: true,
        deleted: true,
      });
    });

    it('sets the whole list', () => {
      const l = new LinkedList([1]);
      runOperation(l, 'set-list', { values: '7 8 9' });
      expect(listValues(l)).toEqual([7, 8, 9]);
    });

    it('replaces the values with as many random ones', () => {
      const l = new LinkedList([5, 5, 5, 5]);
      runOperation(l, 'random', {}, sequence(0));
      expect(listValues(l)).toEqual([1, 2, 3, 4]);
    });
  });

  describe('on a binary search tree', () => {
    it('inserts, refusing a value already there', () => {
      const t = new BinarySearchTree([5]);
      expect(runOperation(t, 'insert', { value: '3' })).toEqual({
        ok: true,
        deleted: false,
      });
      expect(runOperation(t, 'insert', { value: '3' })).toEqual({
        ok: false,
        error: '3 is already in the tree',
        field: 'value',
      });
      expect(t.size).toBe(2);
    });

    it('removes, and removing the last node deletes the tree', () => {
      const t = new BinarySearchTree([5, 3]);
      expect(runOperation(t, 'remove', { value: '9' })).toEqual({
        ok: false,
        error: '9 is not in the tree',
        field: 'value',
      });
      runOperation(t, 'remove', { value: '5' });
      expect(runOperation(t, 'remove', { value: '3' })).toEqual({
        ok: true,
        deleted: true,
      });
    });

    it('inserts a list in order, starting from an empty tree', () => {
      const t = new BinarySearchTree([50, 20]);
      runOperation(t, 'insert-in-order', { values: '2, 1, 3' });
      expect(t.root).toBe(2);
      expect(treeValues(t)).toEqual([1, 2, 3]);
    });

    it('replaces the values with as many different random ones', () => {
      const t = new BinarySearchTree([10, 20, 30]);
      runOperation(t, 'random', {}, sequence(0.3, 0.7, 0.1));
      expect(t.size).toBe(3);
    });
  });
});
