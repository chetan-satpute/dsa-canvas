import { describe, expect, it } from 'vitest';

import { ALGORITHMS, fieldsOf, OPERATIONS } from './capabilities';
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

  it.each(kinds)(
    'writes every %s operation as a sentence with at least one input',
    (kind) => {
      for (const op of OPERATIONS[kind]) {
        expect(op.phrases.length).toBeGreaterThan(0);
        expect(op.phrases.every((p) => p.text.trim() !== '')).toBe(true);
        const fields = fieldsOf(op);
        expect(fields.length).toBeGreaterThan(0);
        expect(new Set(fields.map((f) => f.name)).size).toBe(fields.length);
      }
    },
  );

  it('starts every sentence with words, so each input follows the words it belongs to', () => {
    for (const kind of kinds) {
      for (const op of OPERATIONS[kind])
        expect(op.phrases[0].text).not.toBe('');
    }
  });

  it('asks a tree for values only, since it is ordered by value', () => {
    for (const op of OPERATIONS.bst) {
      expect(fieldsOf(op).map((f) => f.name)).toEqual(['value']);
    }
  });
});

describe('fieldsOf', () => {
  it('lists the inputs in sentence order', () => {
    const set = OPERATIONS.array.find((o) => o.id === 'set')!;
    expect(fieldsOf(set).map((f) => f.name)).toEqual(['index', 'value']);
    const pushFront = OPERATIONS.list.find((o) => o.id === 'push-front')!;
    expect(fieldsOf(pushFront).map((f) => f.name)).toEqual(['value']);
  });
});

describe('ALGORITHMS', () => {
  it.each(kinds)(
    'lists algorithms for %s with unique ids and a big-O complexity',
    (kind) => {
      const algos = ALGORITHMS[kind];
      expect(algos.length).toBeGreaterThan(0);
      expect(new Set(algos.map((a) => a.id)).size).toBe(algos.length);
      for (const algo of algos) {
        expect(algo.name).not.toBe('');
        expect(algo.description).not.toBe('');
        expect(algo.complexity).toMatch(/^O\(.+\)$/);
      }
    },
  );
});
