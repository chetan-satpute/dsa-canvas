import { describe, expect, it } from 'vitest';

import type { Rect } from '../canvas/style/geometry';
import { LABEL_GAP, LABEL_LINE_HEIGHT } from '../canvas/style/labels';
import { NODE_SIZE } from '../canvas/style/nodes';
import { ArrayStructure } from './ArrayStructure';
import {
  depthOf,
  Heap,
  HEAP_LEVEL_HEIGHT,
  HEAP_SLOT_GAP,
  HEAP_TREE_GAP,
  heapScene,
  parentOf,
} from './Heap';
import { nodeBounds, nodeRect, type SceneNode } from './scene';

/** A deterministic pseudo-random sequence (so failures repeat). */
function seeded(seed: number) {
  return () => {
    seed = (seed * 1103515245 + 12345) % 2 ** 31;
    return seed / 2 ** 31;
  };
}

const randomLists = (count = 60) => {
  const random = seeded(11);
  return Array.from({ length: count }, (_, i) =>
    Array.from({ length: i % 23 }, () => Math.floor(random() * 21) - 10),
  );
};

/** Whether no value is smaller than its parent. */
const isHeap = (values: readonly number[]) =>
  values.every((value, k) => k === 0 || values[parentOf(k)] <= value);

const sorted = (values: readonly number[]) => [...values].sort((a, b) => a - b);

const overlaps = (a: Rect, b: Rect) =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

const byId = (nodes: SceneNode[]) => new Map(nodes.map((n) => [n.id, n]));

const origin = { x: 40, y: -30 };

describe('parentOf and depthOf', () => {
  it('find the parent index and the level of an index', () => {
    expect([1, 2, 3, 4, 5, 6].map(parentOf)).toEqual([0, 0, 1, 1, 2, 2]);
    expect([0, 1, 2, 3, 6, 7, 14, 15].map(depthOf)).toEqual([
      0, 1, 1, 2, 2, 3, 3, 4,
    ]);
  });
});

describe('Heap', () => {
  it('builds by pushing each value in order', () => {
    // 5 → [5]; 3 → [3, 5]; 8 → [3, 5, 8]; 1 sifts up twice.
    expect(new Heap([5, 3, 8, 1]).values()).toEqual([1, 3, 8, 5]);
    expect(new Heap([]).size).toBe(0);
  });

  it('keeps heap order after every push and pop, on random inputs', () => {
    for (const values of randomLists()) {
      const heap = new Heap([]);
      for (const value of values) {
        heap.push(value);
        expect(isHeap(heap.values()), `${values}`).toBe(true);
      }
      expect(heap.size).toBe(values.length);
      const popped: number[] = [];
      while (heap.size > 0) {
        expect(heap.peek()).toBe(Math.min(...heap.values()));
        popped.push(heap.pop());
        expect(isHeap(heap.values()), `${values}`).toBe(true);
      }
      expect(popped).toEqual(sorted(values));
    }
  });

  it('keeps every value: the same values, rearranged', () => {
    for (const values of randomLists()) {
      expect(sorted(new Heap(values).values())).toEqual(sorted(values));
    }
  });

  it('handles duplicates, sorted and reversed input', () => {
    expect(new Heap([1, 2, 3, 4]).values()).toEqual([1, 2, 3, 4]);
    expect(new Heap([4, 3, 2, 1]).values()).toEqual([1, 2, 3, 4]);
    const heap = new Heap([2, 2, 1, 1]);
    expect(isHeap(heap.values())).toBe(true);
    expect([heap.pop(), heap.pop(), heap.pop(), heap.pop()]).toEqual([
      1, 1, 2, 2,
    ]);
  });

  it('sifts down to the smaller child, the left one on a tie', () => {
    const heap = new Heap([1, 5, 5, 6, 7]);
    expect(heap.values()).toEqual([1, 5, 5, 6, 7]);
    expect(heap.pop()).toBe(1);
    // 7 moves to the root, then swaps with the left 5.
    expect(heap.values()).toEqual([5, 6, 5, 7]);
  });

  it('pops the only value, leaving it empty', () => {
    const heap = new Heap([4]);
    expect(heap.pop()).toBe(4);
    expect(heap.size).toBe(0);
    expect(heap.peek()).toBeNull();
  });

  it('refuses to pop an empty heap', () => {
    expect(() => new Heap([]).pop()).toThrow(RangeError);
  });

  it('gets values by index, refusing indexes outside it', () => {
    const heap = new Heap([3, 1, 2]);
    expect(heap.get(0)).toBe(1);
    expect(() => heap.get(3)).toThrow(RangeError);
    expect(() => heap.get(-1)).toThrow(RangeError);
    expect(() => new Heap([]).get(0)).toThrow(/empty/);
  });

  it('returns a copy of its values', () => {
    const heap = new Heap([2, 1]);
    heap.values().push(0);
    expect(heap.values()).toEqual([1, 2]);
  });

  it('refuses NaN', () => {
    expect(() => new Heap([Number.NaN])).toThrow(RangeError);
    const heap = new Heap([1]);
    expect(() => heap.setValues([2, Number.NaN])).toThrow(RangeError);
    expect(heap.values()).toEqual([1]);
  });

  it('rebuilds on setValues by pushing in order', () => {
    const heap = new Heap([9, 8]);
    heap.setValues([5, 3, 8, 1]);
    expect(heap.values()).toEqual(new Heap([5, 3, 8, 1]).values());
  });
});

describe('Heap metadata', () => {
  it('shows a state on both views of an index', () => {
    const heap = new Heap([3, 1, 2], { origin });
    heap.setState(1, 'comparing');
    expect(heap.stateOf(1)).toBe('comparing');
    const nodes = byId(heap.layout().nodes);
    expect(nodes.get('cell-1')!.state).toBe('comparing');
    expect(nodes.get('tree-1')!.state).toBe('comparing');
    expect(nodes.get('cell-0')!.state).toBe('default');
    expect(nodes.get('tree-0')!.state).toBe('default');
  });

  it('shows a pointer on both views, after root on the root', () => {
    const heap = new Heap([3, 1, 2]);
    heap.point('index', 0);
    heap.point('child', 2);
    const nodes = byId(heap.layout().nodes);
    expect(nodes.get('cell-0')!.above).toEqual(['index']);
    expect(nodes.get('tree-0')!.above).toEqual(['root', 'index']);
    expect(nodes.get('cell-2')!.above).toEqual(['child']);
    expect(nodes.get('tree-2')!.above).toEqual(['child']);
  });

  it('refuses metadata on indexes outside the heap', () => {
    const heap = new Heap([1]);
    expect(() => heap.setState(1, 'active')).toThrow(RangeError);
    expect(() => heap.point('index', 1)).toThrow(RangeError);
  });

  it('drops the metadata of the index a pop removes', () => {
    const heap = new Heap([1, 2, 3]);
    heap.setState(2, 'active');
    heap.point('last', 2);
    heap.pop();
    heap.push(9);
    const nodes = byId(heap.layout().nodes);
    expect(nodes.get('cell-2')!.state).toBe('default');
    expect(nodes.get('cell-2')!.above).toEqual([]);
  });

  it('drops all metadata on setValues', () => {
    const heap = new Heap([1, 2, 3]);
    heap.setState(0, 'visited');
    heap.point('index', 1);
    heap.setValues([4, 5, 6]);
    for (const node of heap.layout().nodes) {
      expect(node.state).toBe('default');
      expect(node.above.filter((l) => l !== 'root')).toEqual([]);
    }
  });
});

describe('Heap layout', () => {
  it('draws the array row exactly as an array would, then the tree', () => {
    for (const n of [1, 2, 5, 12]) {
      const values = Array.from({ length: n }, (_, k) => (k * 7) % 10);
      const heap = new Heap(values, { origin });
      const nodes = heap.layout().nodes;
      expect(nodes.map((node) => node.id)).toEqual([
        ...values.map((_, k) => `cell-${k}`),
        ...values.map((_, k) => `tree-${k}`),
      ]);
      const array = new ArrayStructure(heap.values(), { origin });
      const pick = ({ id, center, value, state, above, below }: SceneNode) => ({
        id,
        center,
        value,
        state,
        above,
        below,
      });
      expect(nodes.slice(0, n).map(pick)).toEqual(
        array.layout().nodes.map(pick),
      );
    }
  });

  it('gives each tree node its index value, no index label', () => {
    const heap = new Heap([4, 1, 3, 2]);
    const nodes = byId(heap.layout().nodes);
    heap.values().forEach((value, k) => {
      expect(nodes.get(`tree-${k}`)!.value).toBe(String(value));
      expect(nodes.get(`tree-${k}`)!.below).toEqual([]);
    });
    expect(nodes.get('tree-0')!.above).toEqual(['root']);
    expect(nodes.get('tree-1')!.above).toEqual([]);
  });

  it('links every tree node to its children', () => {
    const scene = new Heap([6, 5, 4, 3, 2, 1]).layout();
    expect(scene.edges).toEqual([
      { from: 'tree-0', to: 'tree-1' },
      { from: 'tree-0', to: 'tree-2' },
      { from: 'tree-1', to: 'tree-3' },
      { from: 'tree-1', to: 'tree-4' },
      { from: 'tree-2', to: 'tree-5' },
    ]);
    expect(new Heap([1]).layout().edges).toEqual([]);
  });

  it('puts each level a level height lower, by depth', () => {
    const nodes = byId(new Heap([1, 2, 3, 4, 5, 6, 7, 8]).layout().nodes);
    const y = (k: number) => nodes.get(`tree-${k}`)!.center.y;
    for (let k = 1; k < 8; k++)
      expect(y(k)).toBe(y(0) + depthOf(k) * HEAP_LEVEL_HEIGHT);
  });

  it('spaces the deepest level evenly and centres parents over children', () => {
    const nodes = byId(new Heap([1, 2, 3, 4, 5, 6, 7, 8]).layout().nodes);
    const x = (k: number) => nodes.get(`tree-${k}`)!.center.x;
    // Depth 3 has 8 slots, though only one is used.
    const slot = NODE_SIZE.w + HEAP_SLOT_GAP;
    expect(x(4) - x(3)).toBe(2 * slot);
    expect(x(1)).toBe((x(3) + x(4)) / 2);
    expect(x(0)).toBe((x(1) + x(2)) / 2);
    expect(x(7)).toBe(x(3) - slot / 2);
  });

  it('centres the tree under the array row', () => {
    for (const n of [1, 3, 6, 9, 20]) {
      const values = Array.from({ length: n }, (_, k) => k);
      const nodes = byId(new Heap(values, { origin }).layout().nodes);
      const rowMiddle =
        (nodes.get('cell-0')!.center.x + nodes.get(`cell-${n - 1}`)!.center.x) /
        2;
      expect(nodes.get('tree-0')!.center.x).toBeCloseTo(rowMiddle);
    }
  });

  it('leaves a clear gap between the row labels and the top of the tree', () => {
    const heap = new Heap([1, 2, 3]);
    heap.point('index', 0);
    heap.point('parentIndex', 0);
    const nodes = byId(heap.layout().nodes);
    const row = nodeBounds(nodes.get('cell-0')!);
    const tree = nodeBounds(nodes.get('tree-0')!);
    // root, index and parentIndex above the root, and still a gap.
    expect(tree.y - (row.y + row.h)).toBeGreaterThanOrEqual(
      HEAP_TREE_GAP - (LABEL_GAP + 3 * LABEL_LINE_HEIGHT),
    );
    expect(tree.y - (row.y + row.h)).toBeGreaterThan(LABEL_LINE_HEIGHT);
  });

  it('never overlaps nodes, for sizes 1 to 40', () => {
    for (let n = 1; n <= 40; n++) {
      const values = Array.from({ length: n }, (_, k) => (k * 13) % 17);
      const rects = new Heap(values, { origin }).layout().nodes.map(nodeRect);
      for (let i = 0; i < rects.length; i++)
        for (let j = i + 1; j < rects.length; j++)
          expect(overlaps(rects[i], rects[j]), `n=${n}`).toBe(false);
    }
  });

  it('gives every node its own id', () => {
    for (let n = 1; n <= 20; n++) {
      const ids = new Heap(Array.from({ length: n }, (_, k) => k))
        .layout()
        .nodes.map((node) => node.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });

  it('follows the origin', () => {
    const heap = new Heap([3, 1, 2], { origin: { x: 0, y: 0 } });
    const before = heap.layout().nodes;
    heap.origin = { x: 50, y: 20 };
    heap.layout().nodes.forEach((node, k) => {
      expect(node.center).toEqual({
        x: before[k].center.x + 50,
        y: before[k].center.y + 20,
      });
    });
  });

  it('draws an empty heap as nothing', () => {
    expect(new Heap([]).layout()).toEqual({ nodes: [], edges: [] });
  });

  it('is what heapScene draws for the same cells', () => {
    const heap = new Heap([5, 2, 7], { origin });
    expect(heap.layout()).toEqual(
      heapScene(
        heap
          .values()
          .map((value) => ({ value, state: 'default', pointers: [] })),
        origin,
      ),
    );
  });
});
