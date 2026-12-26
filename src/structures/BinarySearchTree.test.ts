import { describe, expect, it } from 'vitest';

import { NODE_SIZE } from '../canvas/style/nodes';
import {
  BinarySearchTree,
  TREE_COLUMN_GAP,
  TREE_LEVEL_HEIGHT,
} from './BinarySearchTree';

describe('BinarySearchTree', () => {
  const tree = () => new BinarySearchTree([50, 30, 70, 20, 40, 60, 80]);

  it('builds by BST insertion', () => {
    const t = tree();
    expect(t.root).toBe(50);
    expect(t.size).toBe(7);
    expect(t.has(60)).toBe(true);
    expect(t.has(65)).toBe(false);
  });

  it('lays nodes out in sorted order by column and by depth in rows', () => {
    const { nodes } = tree().layout();
    expect(nodes.map((n) => n.value)).toEqual([
      '20',
      '30',
      '40',
      '50',
      '60',
      '70',
      '80',
    ]);
    const pitch = NODE_SIZE.w + TREE_COLUMN_GAP;
    expect(nodes.map((n) => n.center.x)).toEqual(
      [0, 1, 2, 3, 4, 5, 6].map((i) => 48 + i * pitch),
    );
    const depth = nodes.map((n) => (n.center.y - 24) / TREE_LEVEL_HEIGHT);
    expect(depth).toEqual([2, 1, 2, 0, 2, 1, 2]);
  });

  it('draws edges from each parent to its children', () => {
    const { nodes, edges } = tree().layout();
    const byId = new Map(nodes.map((n) => [n.id, n.value]));
    const pairs = edges.map((e) => [byId.get(e.from), byId.get(e.to)]);
    expect(pairs).toEqual(
      expect.arrayContaining([
        ['50', '30'],
        ['50', '70'],
        ['30', '20'],
        ['30', '40'],
        ['70', '60'],
        ['70', '80'],
      ]),
    );
    expect(edges).toHaveLength(6);
  });

  it('labels the root and shows states and pointers by value', () => {
    const t = tree();
    t.setState(70, 'active');
    t.point('curr', 70);
    const { nodes } = t.layout();
    expect(nodes.find((n) => n.value === '50')!.above).toEqual(['root']);
    expect(nodes.find((n) => n.value === '70')).toMatchObject({
      state: 'active',
      above: ['curr'],
    });
  });
});

describe('BinarySearchTree edge cases', () => {
  const ids = (t: BinarySearchTree) =>
    t
      .layout()
      .nodes.map((n) => n.id)
      .sort();

  it('ignores duplicates without using up ids', () => {
    const t = new BinarySearchTree([5, 5, 3, 5, 3]);
    expect(t.size).toBe(2);
    expect(ids(t)).toEqual(['node-0', 'node-1']);
    expect(t.layout().edges).toHaveLength(1);
    const u = new BinarySearchTree([5, 5, 8]);
    expect(u.layout().nodes.find((n) => n.value === '8')!.id).toBe('node-1');
  });

  it('reports a root of 0 as 0 and an empty tree as null', () => {
    expect(new BinarySearchTree([0]).root).toBe(0);
    expect(new BinarySearchTree([]).root).toBeNull();
  });

  it('treats -0 and 0 as the same value', () => {
    const t = new BinarySearchTree([0, -0]);
    expect(t.size).toBe(1);
    expect(t.has(-0)).toBe(true);
    t.setState(-0, 'active');
    expect(t.stateOf(0)).toBe('active');
    expect(new BinarySearchTree([-0]).layout().nodes[0].value).toBe('0');
  });

  it('rejects NaN and values not in the tree', () => {
    expect(() => new BinarySearchTree([1, NaN])).toThrow(RangeError);
    const t = new BinarySearchTree([1, 2]);
    expect(t.has(NaN)).toBe(false);
    expect(() => t.setState(NaN, 'active')).toThrow(RangeError);
    expect(() => t.point('p', NaN)).toThrow(RangeError);
    expect(() => t.stateOf(42)).toThrow(RangeError);
  });

  it('orders negatives and infinities', () => {
    const t = new BinarySearchTree([
      0,
      -5,
      Infinity,
      -Infinity,
      Number.MAX_VALUE,
    ]);
    expect(t.layout().nodes.map((n) => n.value)).toEqual([
      '-Infinity',
      '-5',
      '0',
      String(Number.MAX_VALUE),
      'Infinity',
    ]);
    expect(t.layout().edges).toHaveLength(t.size - 1);
  });

  it('lays out a long ascending chain without overflowing the stack', () => {
    const n = 10_000;
    const t = new BinarySearchTree(Array.from({ length: n }, (_, i) => i + 1));
    const { nodes, edges } = t.layout();
    expect(nodes).toHaveLength(n);
    expect(edges).toHaveLength(n - 1);
    nodes.forEach((node, i) => {
      expect(node.center.y).toBe(24 + i * 120);
      if (i > 0) expect(node.center.x).toBeGreaterThan(nodes[i - 1].center.x);
    });
  }, 20_000);

  it('lays out a descending chain right to left by depth', () => {
    const t = new BinarySearchTree([5, 4, 3, 2, 1]);
    const { nodes } = t.layout();
    expect(nodes.map((n) => n.value)).toEqual(['1', '2', '3', '4', '5']);
    expect(nodes.map((n) => (n.center.y - 24) / 120)).toEqual([4, 3, 2, 1, 0]);
  });

  it('lays out empty and single-node trees', () => {
    expect(new BinarySearchTree([]).layout()).toEqual({ nodes: [], edges: [] });
    const one = new BinarySearchTree([42], { origin: { x: 100, y: 200 } });
    one.point('p', 42);
    expect(one.layout()).toEqual({
      nodes: [
        {
          id: 'node-0',
          center: { x: 148, y: 224 },
          value: '42',
          state: 'default',
          above: ['root', 'p'],
          below: [],
        },
      ],
      edges: [],
    });
  });

  it('always has size − 1 edges between nodes it contains', () => {
    // A small deterministic pseudo-random sequence with duplicates.
    let seed = 7;
    const values = Array.from({ length: 200 }, () => {
      seed = (seed * 1103515245 + 12345) % 2 ** 31;
      return seed % 120;
    });
    const t = new BinarySearchTree(values);
    const { nodes, edges } = t.layout();
    expect(t.size).toBe(new Set(values).size);
    expect(edges).toHaveLength(t.size - 1);
    const nodeIds = new Set(nodes.map((n) => n.id));
    for (const e of edges) {
      expect(nodeIds.has(e.from) && nodeIds.has(e.to)).toBe(true);
    }
    expect([...nodeIds].sort()).toEqual(
      Array.from({ length: t.size }, (_, i) => `node-${i}`).sort(),
    );
  });
});
