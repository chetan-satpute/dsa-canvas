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
