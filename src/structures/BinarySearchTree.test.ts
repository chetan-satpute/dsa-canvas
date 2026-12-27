import { describe, expect, it } from 'vitest';

import { NODE_SIZE } from '../canvas/style/nodes';
import {
  BinarySearchTree,
  layoutTree,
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

/**
 * The tree's shape read back from its layout, e.g. `50(30,70(-,80))`: each
 * node's value, then its left and right subtrees (`-` for none).
 */
function shape(t: BinarySearchTree): string {
  const { nodes, edges } = t.layout();
  if (!nodes.length) return '';
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const walk = (id: string): string => {
    const n = byId.get(id)!;
    const kids = edges.filter((e) => e.from === id).map((e) => byId.get(e.to)!);
    const left = kids.find((k) => k.center.x < n.center.x);
    const right = kids.find((k) => k.center.x > n.center.x);
    if (!left && !right) return n.value!;
    return `${n.value}(${left ? walk(left.id) : '-'},${right ? walk(right.id) : '-'})`;
  };
  return walk(nodes.find((n) => n.above.includes('root'))!.id);
}

describe('BinarySearchTree operations', () => {
  const idOf = (t: BinarySearchTree, value: number) =>
    t.layout().nodes.find((n) => n.value === String(value))!.id;

  describe('insert', () => {
    it('adds a value where BST order puts it', () => {
      const t = new BinarySearchTree([50, 30, 70]);
      expect(t.insert(60)).toBe(true);
      expect(shape(t)).toBe('50(30,70(60,-))');
      expect(t.size).toBe(4);
    });

    it('returns false for a duplicate, changing nothing', () => {
      const t = new BinarySearchTree([50, 30]);
      expect(t.insert(30)).toBe(false);
      expect(t.size).toBe(2);
      expect(shape(t)).toBe('50(30,-)');
    });

    it('starts an empty tree', () => {
      const t = new BinarySearchTree([]);
      t.insert(5);
      expect(t.root).toBe(5);
    });
  });

  describe('remove', () => {
    const full = () => new BinarySearchTree([50, 30, 70, 20, 40, 60, 80]);

    it('removes a leaf', () => {
      const t = full();
      t.remove(20);
      expect(shape(t)).toBe('50(30(-,40),70(60,80))');
    });

    it('lifts the only child (left or right)', () => {
      const t = new BinarySearchTree([50, 30, 20, 70, 80]);
      t.remove(30);
      expect(shape(t)).toBe('50(20,70(-,80))');
      t.remove(70);
      expect(shape(t)).toBe('50(20,80)');
    });

    it('with two children, uses the right child when it is the successor', () => {
      const t = new BinarySearchTree([50, 30, 70, 80]);
      t.remove(70);
      expect(shape(t)).toBe('50(30,80)');
      const u = full();
      u.remove(30);
      expect(shape(u)).toBe('50(40(20,-),70(60,80))');
    });

    it('with two children, pulls up a deeper successor and keeps its right subtree', () => {
      const t = new BinarySearchTree([50, 30, 70, 60, 80, 65]);
      t.remove(50);
      expect(shape(t)).toBe('60(30,70(65,80))');
      expect(t.root).toBe(60);
    });

    it('keeps every remaining value on its own node (same id)', () => {
      const t = full();
      const before = [30, 40, 60, 70, 80, 20].map((v) => idOf(t, v));
      t.remove(50);
      expect([30, 40, 60, 70, 80, 20].map((v) => idOf(t, v))).toEqual(before);
    });

    it('keeps metadata on the nodes that stay and drops the removed one', () => {
      const t = full();
      t.setState(60, 'active');
      t.point('p', 50);
      t.remove(50);
      expect(t.stateOf(60)).toBe('active');
      expect(t.layout().nodes.flatMap((n) => n.above)).toEqual(['root']);
    });

    it('can empty the tree (deleting it is up to the caller)', () => {
      const t = new BinarySearchTree([1]);
      t.remove(1);
      expect(t.size).toBe(0);
      expect(t.root).toBeNull();
    });

    it('throws for a missing value, changing nothing', () => {
      const t = full();
      expect(() => t.remove(55)).toThrow('55 is not in the tree');
      expect(t.size).toBe(7);
    });
  });

  describe('setValues', () => {
    it('rebuilds from empty, inserting in the order given', () => {
      const t = new BinarySearchTree([1, 2, 3]);
      t.setValues([2, 1, 3]);
      expect(shape(t)).toBe('2(1,3)');
      t.setValues([1, 2, 3]);
      expect(shape(t)).toBe('1(-,2(-,3))');
    });

    it('skips repeated values', () => {
      const t = new BinarySearchTree([]);
      t.setValues([5, 5, 3]);
      expect(t.size).toBe(2);
    });

    it('rejects NaN before changing anything', () => {
      const t = new BinarySearchTree([5]);
      expect(() => t.setValues([1, NaN])).toThrow(RangeError);
      expect(shape(t)).toBe('5');
    });

    it('drops the old pointers', () => {
      const t = new BinarySearchTree([5]);
      t.point('p', 5);
      t.setValues([5]);
      expect(t.layout().nodes[0].above).toEqual(['root']);
    });
  });
});

describe('BinarySearchTree snapshot', () => {
  it('lists every node with its children by id, in pre-order', () => {
    const t = new BinarySearchTree([50, 30, 70, 40]);
    expect(t.snapshot()).toEqual({
      rootId: 'node-0',
      nodes: [
        { id: 'node-0', value: 50, leftId: 'node-1', rightId: 'node-2' },
        { id: 'node-1', value: 30, leftId: null, rightId: 'node-3' },
        { id: 'node-3', value: 40, leftId: null, rightId: null },
        { id: 'node-2', value: 70, leftId: null, rightId: null },
      ],
      nextId: 'node-4',
    });
  });

  it('gives the id the next inserted node gets, skipping none', () => {
    const t = new BinarySearchTree([5, 5, 3]);
    expect(t.snapshot().nextId).toBe('node-2');
    t.remove(3);
    const next = t.snapshot().nextId;
    t.insert(9);
    expect(t.snapshot().nodes.find((n) => n.value === 9)!.id).toBe(next);
  });

  it('is plain data that later changes leave alone', () => {
    const t = new BinarySearchTree([2, 1, 3]);
    const before = t.snapshot();
    const copy = JSON.parse(JSON.stringify(before));
    t.remove(2);
    t.insert(7);
    expect(before).toEqual(copy);
  });

  it('is empty for an empty tree', () => {
    expect(new BinarySearchTree([]).snapshot()).toEqual({
      rootId: null,
      nodes: [],
      nextId: 'node-0',
    });
  });
});

describe('layoutTree', () => {
  const look = () => ({ state: 'default' as const, above: [] });

  it('lays a snapshot out as the tree lays itself out', () => {
    const t = new BinarySearchTree([50, 30, 70, 20, 40, 60, 80], {
      origin: { x: 10, y: 20 },
    });
    t.point('p', 40);
    t.setState(70, 'visited');
    const ids = new Map(t.snapshot().nodes.map((n) => [n.id, n.value]));
    const scene = layoutTree(t.snapshot(), t.origin, (id, isRoot) => ({
      state: ids.get(id) === 70 ? 'visited' : 'default',
      above: [
        ...(isRoot ? ['root'] : []),
        ...(ids.get(id) === 40 ? ['p'] : []),
      ],
    }));
    expect(scene).toEqual(t.layout());
  });

  it('only draws what the root reaches, whatever the node order', () => {
    const scene = layoutTree(
      {
        rootId: 'b',
        nodes: [
          { id: 'x', value: 9, leftId: null, rightId: null },
          { id: 'a', value: 1, leftId: null, rightId: null },
          { id: 'b', value: 2, leftId: 'a', rightId: null },
        ],
      },
      { x: 0, y: 0 },
      look,
    );
    expect(scene.nodes.map((n) => n.id)).toEqual(['a', 'b']);
    expect(scene.edges).toEqual([{ from: 'b', to: 'a' }]);
  });

  it('tells look which node is the root', () => {
    const roots: string[] = [];
    layoutTree(
      new BinarySearchTree([2, 1, 3]).snapshot(),
      { x: 0, y: 0 },
      (id, isRoot) => {
        if (isRoot) roots.push(id);
        return look();
      },
    );
    expect(roots).toEqual(['node-0']);
  });
});
