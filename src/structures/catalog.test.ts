import { describe, expect, it } from 'vitest';

import { ArrayStructure } from './ArrayStructure';
import { BinarySearchTree } from './BinarySearchTree';
import { kindOf, STRUCTURE_CATALOG } from './catalog';
import { Heap } from './Heap';
import { LinkedList } from './LinkedList';

describe('STRUCTURE_CATALOG', () => {
  it('lists the array, linked list, tree and heap, in that order', () => {
    expect(STRUCTURE_CATALOG.map((e) => e.kind)).toEqual([
      'array',
      'list',
      'bst',
      'heap',
    ]);
  });

  it('creates the matching class', () => {
    const [array, list, tree, heap] = STRUCTURE_CATALOG.map((e) => e.create());
    expect(array).toBeInstanceOf(ArrayStructure);
    expect(list).toBeInstanceOf(LinkedList);
    expect(tree).toBeInstanceOf(BinarySearchTree);
    expect(heap).toBeInstanceOf(Heap);
    expect(kindOf(heap)).toBe('heap');
  });

  it('creates a fresh structure every time', () => {
    for (const entry of STRUCTURE_CATALOG) {
      expect(entry.create()).not.toBe(entry.create());
    }
  });

  it('places it at the origin it is given', () => {
    for (const entry of STRUCTURE_CATALOG) {
      expect(entry.create({ x: 10, y: 20 }).origin).toEqual({ x: 10, y: 20 });
    }
  });

  it('gives every structure something to draw', () => {
    for (const entry of STRUCTURE_CATALOG) {
      expect(entry.create().layout().nodes.length).toBeGreaterThan(0);
      expect(entry.name).not.toBe('');
      expect(entry.description).not.toBe('');
    }
  });
});

describe('kindOf', () => {
  it('names each kind of structure', () => {
    const [array, list, tree] = STRUCTURE_CATALOG.map((e) => e.create());
    expect([kindOf(array), kindOf(list), kindOf(tree)]).toEqual([
      'array',
      'list',
      'bst',
    ]);
  });

  it('is null for anything else', () => {
    expect(kindOf(null)).toBeNull();
    expect(kindOf({ origin: { x: 0, y: 0 } })).toBeNull();
  });
});
