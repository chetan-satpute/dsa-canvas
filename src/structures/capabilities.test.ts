import { describe, expect, it } from 'vitest';

import {
  ALGORITHMS,
  fieldsOf,
  OPERATIONS,
  readyAlgorithms,
} from './capabilities';
import { STRUCTURE_CATALOG } from './catalog';

const kinds = STRUCTURE_CATALOG.map((e) => e.kind);

describe('OPERATIONS', () => {
  it.each(kinds)(
    'lists operations for %s with unique ids and names',
    (kind) => {
      const ops = OPERATIONS[kind];
      expect(ops.length).toBeGreaterThan(0);
      expect(new Set(ops.map((o) => o.id)).size).toBe(ops.length);
      expect(new Set(ops.map((o) => o.name)).size).toBe(ops.length);
    },
  );

  it('offers the agreed operations, most-used first and delete last', () => {
    const ids = (kind: (typeof kinds)[number]) =>
      OPERATIONS[kind].map((o) => o.id);
    expect(ids('array')).toEqual([
      'insert',
      'set-at',
      'remove',
      'sort',
      'set-array',
      'random',
      'delete',
    ]);
    expect(ids('list')).toEqual([
      'insert-head',
      'insert-after',
      'remove-value',
      'set-list',
      'random',
      'delete',
    ]);
    expect(ids('bst')).toEqual([
      'insert',
      'remove',
      'insert-in-order',
      'random',
      'delete',
    ]);
  });

  it.each(kinds)(
    'writes every %s operation as a sentence with uniquely named inputs',
    (kind) => {
      for (const op of OPERATIONS[kind]) {
        expect(op.phrases.length).toBeGreaterThan(0);
        expect(op.phrases.every((p) => p.text.trim() !== '')).toBe(true);
        const fields = fieldsOf(op);
        expect(new Set(fields.map((f) => f.name)).size).toBe(fields.length);
      }
    },
  );

  it.each(kinds)('ends %s with delete, marked as dangerous', (kind) => {
    const ops = OPERATIONS[kind];
    const del = ops.at(-1)!;
    expect(del.id).toBe('delete');
    expect(del.tone).toBe('danger');
    expect(fieldsOf(del)).toEqual([]);
    expect(ops.filter((o) => o.tone === 'danger')).toEqual([del]);
  });

  it.each(kinds)('asks nothing to sort or randomise a %s', (kind) => {
    for (const op of OPERATIONS[kind].filter((o) =>
      ['sort', 'random'].includes(o.id),
    ))
      expect(fieldsOf(op)).toEqual([]);
  });

  it('asks for a comma-separated list to set or build a whole structure', () => {
    for (const [kind, id] of [
      ['array', 'set-array'],
      ['list', 'set-list'],
      ['bst', 'insert-in-order'],
    ] as const) {
      const op = OPERATIONS[kind].find((o) => o.id === id)!;
      expect(fieldsOf(op).map((f) => f.kind)).toEqual(['values']);
    }
  });

  it('asks a tree for values only, never an index, since it is ordered by value', () => {
    for (const op of OPERATIONS.bst)
      for (const field of fieldsOf(op)) expect(field.kind).not.toBe('index');
  });
});

describe('fieldsOf', () => {
  it('lists the inputs in sentence order', () => {
    const setAt = OPERATIONS.array.find((o) => o.id === 'set-at')!;
    expect(fieldsOf(setAt).map((f) => f.name)).toEqual(['index', 'value']);
    const insertAfter = OPERATIONS.list.find((o) => o.id === 'insert-after')!;
    expect(fieldsOf(insertAfter).map((f) => f.name)).toEqual([
      'value',
      'after',
    ]);
    expect(fieldsOf(insertAfter).map((f) => f.kind)).toEqual([
      'value',
      'value',
    ]);
  });
});

describe('ALGORITHMS', () => {
  it.each(kinds)(
    'lists algorithms for %s with unique ids and big-O time and space',
    (kind) => {
      const algos = ALGORITHMS[kind];
      expect(algos.length).toBeGreaterThan(0);
      expect(new Set(algos.map((a) => a.id)).size).toBe(algos.length);
      for (const algo of algos) {
        expect(algo.name).not.toBe('');
        expect(algo.description).not.toBe('');
        expect(algo.time).toMatch(/^O\(.+\)$/);
        expect(algo.space).toMatch(/^O\(.+\)$/);
      }
    },
  );
});

describe('readyAlgorithms', () => {
  it('offers only the algorithms that can be stepped through', () => {
    for (const kind of kinds) {
      expect(readyAlgorithms(kind)).toEqual(
        ALGORITHMS[kind].filter((a) => a.ready),
      );
    }
  });

  it('lists the agreed algorithms, in teaching order', () => {
    const ids = (kind: (typeof kinds)[number]) =>
      ALGORITHMS[kind].map((a) => a.id);
    expect(ids('array')).toEqual([
      'linear-search',
      'binary-search',
      'bubble-sort',
      'selection-sort',
      'insertion-sort',
      'merge-sort',
      'quick-sort',
    ]);
    expect(ids('list')).toEqual([
      'search',
      'reverse',
      'insert-head',
      'remove-value',
    ]);
    expect(ids('bst')).toEqual(['search', 'insert', 'remove']);
  });

  it('gives merge sort its time and space', () => {
    expect(ALGORITHMS.array.find((a) => a.id === 'merge-sort')).toMatchObject({
      time: 'O(n log n)',
      space: 'O(n)',
    });
  });

  it.each(['array', 'list', 'bst', 'heap'] as const)(
    'has every %s algorithm ready',
    (kind) => {
      expect(readyAlgorithms(kind)).toEqual(ALGORITHMS[kind]);
    },
  );
});
