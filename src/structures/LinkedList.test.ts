import { describe, expect, it } from 'vitest';

import { NODE_SIZE } from '../canvas/style/nodes';
import { LinkedList, LIST_GAP } from './LinkedList';

describe('LinkedList', () => {
  it('holds its values in order', () => {
    const list = new LinkedList([3, 8, 5]);
    expect(list.size).toBe(3);
    expect([0, 1, 2].map((i) => list.get(i))).toEqual([3, 8, 5]);
  });

  it('lays out left to right with an edge to each next node', () => {
    const scene = new LinkedList([3, 8, 5], {
      origin: { x: 0, y: 0 },
    }).layout();
    const pitch = NODE_SIZE.w + LIST_GAP;
    expect(scene.nodes.map((n) => n.center.x)).toEqual([
      48,
      48 + pitch,
      48 + 2 * pitch,
    ]);
    expect(scene.edges).toEqual([
      { from: scene.nodes[0].id, to: scene.nodes[1].id },
      { from: scene.nodes[1].id, to: scene.nodes[2].id },
    ]);
  });

  it('labels head and tail, then pointers', () => {
    const list = new LinkedList([3, 8, 5]);
    list.point('curr', 2);
    const { nodes } = list.layout();
    expect(nodes.map((n) => n.above)).toEqual([['head'], [], ['tail', 'curr']]);
  });

  it('keeps metadata on the node by id', () => {
    const list = new LinkedList([3, 8]);
    list.setState(1, 'visited');
    expect(list.stateOf(1)).toBe('visited');
    expect(list.layout().nodes[1].state).toBe('visited');
  });
});

describe('LinkedList edge cases', () => {
  it('lays out nothing for an empty list, and has no index to address', () => {
    const list = new LinkedList([]);
    expect(list.size).toBe(0);
    expect(list.layout()).toEqual({ nodes: [], edges: [] });
    expect(() => list.get(0)).toThrow(/empty/);
    expect(() => list.setState(0, 'active')).toThrow(RangeError);
    expect(() => list.point('p', 0)).toThrow(RangeError);
    expect(() => list.stateOf(0)).toThrow(RangeError);
  });

  it('labels a one-node list head, then tail, then pointers', () => {
    const list = new LinkedList([7]);
    list.point('a', 0);
    list.point('b', 0);
    const scene = list.layout();
    expect(scene.nodes[0].above).toEqual(['head', 'tail', 'a', 'b']);
    expect(scene.edges).toEqual([]);
  });

  it.each([2, -1, 0.5, NaN])('rejects index %s', (i) => {
    const list = new LinkedList([3, 8]);
    expect(() => list.get(i)).toThrow(RangeError);
    expect(() => list.setState(i, 'active')).toThrow(RangeError);
    expect(() => list.point('p', i)).toThrow(RangeError);
  });

  it('treats -0 as index 0', () => {
    expect(new LinkedList([3, 8]).get(-0)).toBe(3);
  });

  it('gives every node a unique id that stays the same across layouts', () => {
    const list = new LinkedList([1, 1, null, 1]);
    const first = list.layout();
    const ids = first.nodes.map((n) => n.id);
    expect(new Set(ids).size).toBe(4);
    expect(list.layout().nodes.map((n) => n.id)).toEqual(ids);
    for (const e of first.edges) {
      expect(ids).toContain(e.from);
      expect(ids).toContain(e.to);
    }
  });

  it('copies its values and keeps nulls as missing values, not empty slots', () => {
    const values: (number | null)[] = [1, null];
    const list = new LinkedList(values);
    values[0] = 99;
    values.push(3);
    expect(list.get(0)).toBe(1);
    expect(list.size).toBe(2);
    expect(list.layout().nodes[1]).toMatchObject({
      value: null,
      state: 'default',
    });
  });
});

describe('LinkedList operations', () => {
  const values = (list: LinkedList) => list.layout().nodes.map((n) => n.value);
  const labelsOf = (list: LinkedList) =>
    list.layout().nodes.map((n) => n.above.join(' '));

  describe('insertHead', () => {
    it('adds the new head', () => {
      const list = new LinkedList([2, 3]);
      list.insertHead(1);
      expect(values(list)).toEqual(['1', '2', '3']);
      expect(labelsOf(list)).toEqual(['head', '', 'tail']);
    });

    it('starts an empty list', () => {
      const list = new LinkedList([]);
      list.insertHead(5);
      expect(list.size).toBe(1);
      expect(labelsOf(list)).toEqual(['head tail']);
    });
  });

  describe('insertAfter', () => {
    it('links the new node after the target', () => {
      const list = new LinkedList([1, 3]);
      list.insertAfter(1, 2);
      expect(values(list)).toEqual(['1', '2', '3']);
      expect(list.layout().edges).toHaveLength(2);
    });

    it('after the tail, becomes the tail', () => {
      const list = new LinkedList([1, 2]);
      list.insertAfter(2, 3);
      expect(labelsOf(list)).toEqual(['head', '', 'tail']);
    });

    it('goes after the first match when values repeat', () => {
      const list = new LinkedList([7, 7]);
      list.insertAfter(7, 1);
      expect(values(list)).toEqual(['7', '1', '7']);
    });

    it('throws for a missing target, changing nothing', () => {
      const list = new LinkedList([1, 2]);
      expect(() => list.insertAfter(9, 3)).toThrow('9 is not in the list');
      expect(list.size).toBe(2);
    });
  });

  describe('removeValue', () => {
    it.each([
      [1, ['2', '3']],
      [2, ['1', '3']],
      [3, ['1', '2']],
    ])('unlinks %s', (value, rest) => {
      const list = new LinkedList([1, 2, 3]);
      list.removeValue(value);
      expect(values(list)).toEqual(rest);
      expect(list.size).toBe(2);
      expect(labelsOf(list)).toEqual(['head', 'tail']);
    });

    it('removes only the first match', () => {
      const list = new LinkedList([4, 5, 4]);
      list.removeValue(4);
      expect(values(list)).toEqual(['5', '4']);
    });

    it('can empty the list (deleting it is up to the caller)', () => {
      const list = new LinkedList([1]);
      list.removeValue(1);
      expect(list.size).toBe(0);
      expect(list.layout()).toEqual({ nodes: [], edges: [] });
    });

    it('throws for a missing value, changing nothing', () => {
      const list = new LinkedList([1]);
      expect(() => list.removeValue(2)).toThrow('2 is not in the list');
      expect(list.size).toBe(1);
    });

    it('drops pointers to the removed node, even when a value comes back', () => {
      const list = new LinkedList([1, 2]);
      list.point('curr', 1);
      list.removeValue(2);
      list.insertAfter(1, 2);
      expect(labelsOf(list)).toEqual(['head', 'tail']);
    });

    it('keeps metadata on the nodes that stay', () => {
      const list = new LinkedList([1, 2, 3]);
      list.setState(2, 'active');
      list.removeValue(1);
      expect(list.stateOf(1)).toBe('active');
    });
  });

  describe('setValues', () => {
    it('replaces every node with new ones', () => {
      const list = new LinkedList([1, 2]);
      const before = list.layout().nodes.map((n) => n.id);
      list.point('p', 0);
      list.setValues([5, 6, 7]);
      const after = list.layout().nodes.map((n) => n.id);
      expect(values(list)).toEqual(['5', '6', '7']);
      expect(after.some((id) => before.includes(id))).toBe(false);
      expect(labelsOf(list)).toEqual(['head', '', 'tail']);
    });
  });

  it('never reuses a node id', () => {
    const list = new LinkedList([1, 2, 3]);
    const seen = new Set(list.layout().nodes.map((n) => n.id));
    list.removeValue(2);
    list.insertHead(8);
    list.insertAfter(8, 9);
    list.setValues([4]);
    for (const { id } of list.layout().nodes) {
      expect(seen.has(id)).toBe(false);
      seen.add(id);
    }
  });
});

describe('LinkedList reverse', () => {
  const values = (list: LinkedList) => list.nodes().map((n) => n.value);
  const ids = (list: LinkedList) => list.nodes().map((n) => n.id);

  it.each([[[]], [[7]], [[1, 2]], [[1, 2, 3, 4]], [[5, 5, null]]])(
    'reverses %j in place',
    (start) => {
      const list = new LinkedList(start);
      const before = ids(list);
      list.reverse();
      expect(values(list)).toEqual([...start].reverse());
      expect(ids(list)).toEqual([...before].reverse());
      expect(list.size).toBe(start.length);
    },
  );

  it('relabels head and tail and turns every edge around', () => {
    const list = new LinkedList([1, 2, 3]);
    const [a, b, c] = ids(list);
    list.reverse();
    const scene = list.layout();
    expect(scene.nodes.map((n) => n.above)).toEqual([['head'], [], ['tail']]);
    expect(scene.edges).toEqual([
      { from: c, to: b },
      { from: b, to: a },
    ]);
  });

  it('keeps states and pointers on their nodes', () => {
    const list = new LinkedList([1, 2, 3]);
    list.setState(0, 'visited');
    list.point('p', 0);
    list.reverse();
    expect(list.stateOf(2)).toBe('visited');
    expect(list.layout().nodes[2].above).toEqual(['tail', 'p']);
  });

  it('twice gives back the list it started as', () => {
    const list = new LinkedList([3, 1, 2]);
    const before = list.nodes();
    list.reverse();
    list.reverse();
    expect(list.nodes()).toEqual(before);
  });
});

describe('LinkedList nodes', () => {
  it('lists the nodes in order with their next ids', () => {
    const list = new LinkedList([3, null]);
    const [a, b] = list.layout().nodes.map((n) => n.id);
    expect(list.nodes()).toEqual([
      { id: a, value: 3, nextId: b },
      { id: b, value: null, nextId: null },
    ]);
    expect(new LinkedList([]).nodes()).toEqual([]);
  });

  it('is a copy: changing it or the list leaves the other alone', () => {
    const list = new LinkedList([1, 2]);
    const snapshot = list.nodes();
    snapshot[0].value = 99;
    expect(list.get(0)).toBe(1);
    list.insertHead(0);
    expect(snapshot).toHaveLength(2);
  });

  it('names the id the next new node will get, without using it up', () => {
    const list = new LinkedList([1, 2]);
    const next = list.nextNodeId();
    expect(list.nextNodeId()).toBe(next);
    list.insertHead(0);
    expect(list.nodes()[0].id).toBe(next);
    expect(list.nextNodeId()).not.toBe(next);
    list.removeValue(0);
    list.insertAfter(1, 5);
    expect(ids(list)).not.toContain(next);
  });

  const ids = (list: LinkedList) => list.nodes().map((n) => n.id);
});
