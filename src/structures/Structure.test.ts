import { describe, expect, it } from 'vitest';

import { ArrayStructure } from './ArrayStructure';
import { BinarySearchTree } from './BinarySearchTree';
import { LinkedList } from './LinkedList';

/** Shared metadata behaviour, exercised through the concrete classes. */
const array = () => new ArrayStructure([1, 2, 3], { capacity: 5 });
const above = (a: ArrayStructure, i: number) => a.layout().nodes[i].above;

describe('Structure metadata', () => {
  describe('states', () => {
    it('agrees with what is drawn for a spare slot', () => {
      const a = array();
      expect(a.stateOf(4)).toBe('empty');
      expect(a.layout().nodes[4].state).toBe('empty');
    });

    it('lets a spare slot be set to any state, default included', () => {
      const a = array();
      a.setState(4, 'active');
      expect(a.stateOf(4)).toBe('active');
      a.setState(4, 'default');
      expect(a.stateOf(4)).toBe('default');
      expect(a.layout().nodes[4].state).toBe('default');
    });

    it('treats setting default on a used slot as clearing it', () => {
      const a = array();
      a.setState(0, 'default');
      expect(a.stateOf(0)).toBe('default');
      a.setState(0, 'visited');
      a.setState(0, 'default');
      expect(a.layout().nodes[0].state).toBe('default');
    });

    it('resets every state but keeps pointers', () => {
      const a = array();
      a.setState(0, 'active');
      a.setState(4, 'default');
      a.point('i', 0);
      a.resetStates();
      expect(a.stateOf(0)).toBe('default');
      expect(a.stateOf(4)).toBe('empty');
      expect(above(a, 0)).toEqual(['i']);
      expect(() => new ArrayStructure([]).resetStates()).not.toThrow();
    });

    it('checks the target even when setting default', () => {
      expect(() => array().setState(99, 'default')).toThrow(RangeError);
    });
  });

  describe('pointers', () => {
    it('stacks pointers on one node in the order they were placed', () => {
      const a = array();
      a.point('i', 1);
      a.point('j', 1);
      expect(above(a, 1)).toEqual(['i', 'j']);
    });

    it('moves a pointer, stacking it above those already on its new node', () => {
      const a = array();
      a.point('i', 0);
      a.point('j', 1);
      a.point('i', 1);
      expect(above(a, 0)).toEqual([]);
      expect(above(a, 1)).toEqual(['j', 'i']);
    });

    it('keeps the order when a pointer is placed on the node it is already on', () => {
      const a = array();
      a.point('i', 0);
      a.point('j', 0);
      a.point('i', 0);
      expect(above(a, 0)).toEqual(['i', 'j']);
    });

    it('leaves a pointer where it was when the new target is invalid', () => {
      const a = array();
      a.point('i', 1);
      expect(() => a.point('i', 99)).toThrow(RangeError);
      expect(above(a, 1)).toEqual(['i']);
    });

    it.each(['', ' ', '\t'])('rejects the blank name %j', (name) => {
      const a = array();
      expect(() => a.point(name, 0)).toThrow(RangeError);
      expect(above(a, 0)).toEqual([]);
    });

    it('removes pointers, reporting whether they existed', () => {
      const a = array();
      expect(a.unpoint('nope')).toBe(false);
      expect(a.unpoint('')).toBe(false);
      a.point('i', 0);
      expect(a.unpoint('i')).toBe(true);
      expect(a.unpoint('i')).toBe(false);
      expect(above(a, 0)).toEqual([]);
    });

    it('does not repeat a pointer named like an automatic label', () => {
      const list = new LinkedList([7]);
      list.point('head', 0);
      expect(list.layout().nodes[0].above).toEqual(['head', 'tail']);
      const tree = new BinarySearchTree([5]);
      tree.point('root', 5);
      expect(tree.layout().nodes[0].above).toEqual(['root']);
    });
  });

  describe('origin', () => {
    it.each([
      [
        'ArrayStructure',
        (o: { x: number; y: number }) => new ArrayStructure([1], { origin: o }),
      ],
      [
        'LinkedList',
        (o: { x: number; y: number }) => new LinkedList([1], { origin: o }),
      ],
      [
        'BinarySearchTree',
        (o: { x: number; y: number }) =>
          new BinarySearchTree([1], { origin: o }),
      ],
    ])('%s copies its origin', (_, make) => {
      const o = { x: 10, y: 0 };
      const s = make(o);
      o.x = 999;
      expect(s.layout().nodes[0].center.x).toBe(10 + 48);
    });

    it('defaults to the world origin', () => {
      expect(new ArrayStructure([1]).layout().nodes[0].center).toEqual({
        x: 48,
        y: 24,
      });
    });
  });

  describe('scenes are snapshots', () => {
    it.each([
      ['ArrayStructure', () => new ArrayStructure([1, 2], { capacity: 3 })],
      ['LinkedList', () => new LinkedList([1, 2])],
      ['BinarySearchTree', () => new BinarySearchTree([2, 1])],
    ])('%s returns fresh objects from layout()', (_, make) => {
      const s = make();
      const first = s.layout();
      const before = structuredClone(first);
      first.nodes[0].above.push('x');
      first.nodes[0].below.push('z');
      first.nodes[0].center.x = -1;
      first.edges.push({ from: 'a', to: 'b' });
      expect(s.layout()).toEqual(before);
      expect(s.origin).toEqual({ x: 0, y: 0 });
    });
  });
});
