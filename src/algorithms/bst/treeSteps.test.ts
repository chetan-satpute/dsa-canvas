import { describe, expect, it } from 'vitest';

import { BinarySearchTree } from '../../structures/BinarySearchTree';
import { nodeText, treeStep, WorkingTree } from './treeSteps';

const sample = () => new BinarySearchTree([50, 30, 70]).snapshot();

describe('WorkingTree', () => {
  it('reads values and children by id', () => {
    const shape = sample();
    const work = new WorkingTree(shape);
    const root = shape.rootId!;
    const left = work.child(root, 'left')!;
    expect(work.value(root)).toBe(50);
    expect(work.value(left)).toBe(30);
    expect(work.value(null)).toBeNull();
    expect(work.child(left, 'right')).toBeNull();
    expect(nodeText(work, left)).toBe('30');
    expect(nodeText(work, null)).toBe('null');
    expect(() => work.node('nope')).toThrow();
  });

  it('relinks by replacing nodes, leaving earlier ones as they were', () => {
    const shape = sample();
    const work = new WorkingTree(shape);
    const before = work.links();
    work.link(shape.rootId!, 'left', null);
    expect(work.child(shape.rootId!, 'left')).toBeNull();
    expect(before).toEqual(shape.nodes);
    expect(shape.nodes.find((n) => n.id === shape.rootId)!.leftId).not.toBe(
      null,
    );
  });

  it('clones into a copy that changes on its own', () => {
    const work = new WorkingTree(sample());
    const copy = work.clone();
    copy.add({ id: 'x', value: 1, leftId: null, rightId: null });
    copy.rootId = 'x';
    expect(work.links()).toHaveLength(3);
    expect(work.rootId).not.toBe('x');
  });
});

describe('treeStep', () => {
  const shape = sample();
  const base = () => ({
    lines: [2],
    message: 'm',
    calls: [{ name: 'search', args: [{ name: 'target', value: 4 }] }],
    shape,
    links: shape.nodes,
  });

  it('gives each node its strongest state', () => {
    const [a, b, c] = shape.nodes.map((n) => n.id);
    const step = treeStep({
      ...base(),
      visited: [a, b, c],
      active: a,
      comparing: b,
      removed: c,
      focus: [],
    });
    expect(step.states).toEqual({
      [a]: 'active',
      [b]: 'comparing',
      [c]: 'removed',
    });
    expect(
      treeStep({ ...base(), visited: [a], active: a, focus: [] }).states,
    ).toEqual({ [a]: 'active' });
    expect(
      treeStep({ ...base(), active: a, comparing: a, removed: a, focus: [] })
        .states,
    ).toEqual({ [a]: 'removed' });
  });

  it('leaves out null pointers and focus, and copies what can change', () => {
    const lines = [3, 4];
    const visited = [shape.rootId!];
    const draft = base();
    const step = treeStep({
      ...draft,
      lines,
      visited,
      pointers: [
        ['parent', null],
        ['current', shape.rootId],
      ],
      focus: [null, shape.rootId],
    });
    expect(step.line).toBe(3);
    expect(step.pointers).toEqual([{ name: 'current', id: shape.rootId }]);
    expect(step.focus).toEqual([shape.rootId]);
    lines.push(5);
    visited.push('later');
    draft.calls[0].args[0].value = 9;
    expect(step.lines).toEqual([3, 4]);
    expect(Object.keys(step.states)).toEqual([shape.rootId]);
    expect(step.calls[0].args[0].value).toBe(4);
  });

  it('has no line for a done step', () => {
    expect(treeStep({ ...base(), lines: [], focus: [] }).line).toBeNull();
  });
});
