import { describe, expect, it } from 'vitest';

import { BinarySearchTree } from '../../structures/BinarySearchTree';
import { callSignature } from '../shared';
import { INSERT_CODE, insertLineOf, insertSteps } from './insert';
import {
  checkLines,
  collect,
  countAt,
  pathTo,
  sampleTrees,
  shapeText,
} from './testing';
import type { TreeStep } from './treeSteps';

const insert = (values: readonly number[], value: number) => {
  const tree = new BinarySearchTree(values);
  return { tree, ...collect(insertSteps(tree.snapshot(), value)) };
};

/** Values to insert into `values`: some new, some already there. */
const candidates = (values: readonly number[]) => [
  values[0],
  values[values.length - 1],
  -1,
  1000,
  ...values.slice(0, 4).map((v) => v + 0.5),
];

const at = (
  steps: readonly TreeStep[],
  label: Parameters<typeof insertLineOf>[0],
) => countAt(steps, insertLineOf(label));

const edgesOf = (step: TreeStep) =>
  step.links.flatMap((n) =>
    [n.leftId, n.rightId].flatMap((c) => (c === null ? [] : [`${n.id}>${c}`])),
  );

describe('INSERT_CODE', () => {
  it('labels the lines steps point at', () => {
    expect(INSERT_CODE[insertLineOf('create') - 1]).toContain(
      'new TreeNode(value)',
    );
    expect(INSERT_CODE[insertLineOf('link-right') - 1]).toContain(
      'parent.right = newNode',
    );
  });
});

describe('insertSteps', () => {
  it('ends with the tree BinarySearchTree.insert makes, ids included', () => {
    for (const values of sampleTrees()) {
      for (const value of candidates(values)) {
        const { tree, steps, result } = insert(values, value);
        const done = steps[steps.length - 1];
        expect(result).toBe(!values.includes(value));
        tree.insert(value);
        const after = tree.snapshot();
        expect(shapeText(done.shape), `${values} + ${value}`).toBe(
          shapeText(after),
        );
        expect(done.shape.rootId).toBe(after.rootId);
        expect(
          [...done.links].sort((a, b) => a.id.localeCompare(b.id)),
        ).toEqual([...after.nodes].sort((a, b) => a.id.localeCompare(b.id)));
      }
    }
  });

  it('changes nothing for a value already there', () => {
    const { tree, steps } = insert([50, 30, 70], 30);
    for (const step of steps) expect(step.links).toEqual(tree.snapshot().nodes);
    expect(steps.slice(-2).map((s) => s.message)).toEqual([
      '30 is already in the tree: return root unchanged',
      'Done: 30 was already in the tree',
    ]);
    expect(at(steps, 'create')).toBe(0);
  });

  it('takes a step for every loop check and comparison', () => {
    for (const values of sampleTrees()) {
      for (const value of candidates(values)) {
        const { steps } = insert(values, value);
        const path = pathTo(values, value).length;
        const there = values.includes(value);
        expect(at(steps, 'loop')).toBe(there ? path : path + 1);
        expect(at(steps, 'dup-check')).toBe(path);
        expect(at(steps, 'step-parent')).toBe(there ? path - 1 : path);
        expect(at(steps, 'less-check')).toBe(there ? path - 1 : path);
        expect(at(steps, 'empty-check')).toBe(there ? 0 : 1);
        expect(at(steps, 'side-check')).toBe(there ? 0 : 1);
        expect(at(steps, 'link-left') + at(steps, 'link-right')).toBe(
          there ? 0 : 1,
        );
      }
    }
  });

  it('shows the new node before its parent links to it', () => {
    const { tree, steps } = insert([50, 30, 70], 60);
    const id = tree.snapshot().nextId;
    const create = steps.find((s) => s.line === insertLineOf('create'))!;
    const link = steps.find((s) => s.line === insertLineOf('link-left'))!;
    expect(create.shape.nodes.some((n) => n.id === id)).toBe(true);
    expect(edgesOf(create).some((e) => e.endsWith(`>${id}`))).toBe(false);
    expect(create.states[id]).toBe('active');
    expect(create.pointers.map((p) => p.name)).toEqual(['parent', 'newNode']);
    expect(edgesOf(link).filter((e) => e.endsWith(`>${id}`))).toHaveLength(1);
    // Before it's made, the drawing is the tree as it was.
    const before = steps[steps.indexOf(create) - 1];
    expect(before.shape.nodes).toEqual(tree.snapshot().nodes);
    expect(shapeText(before.shape)).toBe('50(30,70)');
  });

  it('narrates the walk and the link', () => {
    const { steps } = insert([50, 30], 40);
    expect(steps.map((s) => s.message)).toEqual([
      'parent starts as null, current at the root, 50',
      'current !== null (50 !== null): true',
      'value === current.value (40 === 50): false',
      'parent moves to 50',
      'value < current.value (40 < 50): true',
      'Go left: current moves to 30',
      'current !== null (30 !== null): true',
      'value === current.value (40 === 30): false',
      'parent moves to 30',
      'value < current.value (40 < 30): false',
      'Go right: current.right is null, a free spot',
      'current !== null (null !== null): false',
      'Make a new node for 40',
      'parent === null (30 === null): false',
      'value < parent.value (40 < 30): false',
      'parent.right now points to newNode, 40',
      'return root',
      'Done: inserted 40',
    ]);
  });

  it('marks the path visited and compares against current, then parent', () => {
    const { tree, steps } = insert([50, 30], 40);
    const ids = new Map(tree.snapshot().nodes.map((n) => [n.value, n.id]));
    const compare = steps.find((s) => /^value < current/.test(s.message))!;
    expect(compare.states[ids.get(50)!]).toBe('comparing');
    const side = steps.find((s) => /^value < parent/.test(s.message))!;
    expect(side.states[ids.get(30)!]).toBe('comparing');
    expect(side.states[ids.get(50)!]).toBe('visited');
  });

  it('starts an empty tree', () => {
    const { steps, result } = collect(
      insertSteps({ rootId: null, nodes: [], nextId: 'node-0' }, 7),
    );
    expect(result).toBe(true);
    expect(steps.map((s) => s.message)).toEqual([
      'parent and current start as null: the tree is empty',
      'current !== null (null !== null): false',
      'Make a new node for 7',
      'parent === null (null === null): true',
      'The tree was empty: newNode is the root',
      'Done: inserted 7',
    ]);
    expect(shapeText(steps[steps.length - 1].shape)).toBe('7');
    expect(steps[steps.length - 1].shape.rootId).toBe('node-0');
  });

  it('points at real code lines, with the call in progress', () => {
    for (const values of sampleTrees()) {
      for (const value of candidates(values).slice(0, 4)) {
        const { steps } = insert(values, value);
        expect(checkLines(steps, INSERT_CODE)).toEqual([]);
        const done = steps[steps.length - 1];
        expect(done).toMatchObject({ lines: [], calls: [], pointers: [] });
        for (const step of steps.slice(0, -1))
          expect(step.calls.map(callSignature)).toEqual([
            `insert(root=${values[0]}, value=${value})`,
          ]);
      }
    }
  });

  it('never changes a step once made', () => {
    for (const values of sampleTrees().slice(0, 10)) {
      const { steps, frozen } = insert(values, 21.5);
      expect(steps.map((s) => JSON.stringify(s))).toEqual(frozen);
    }
  });
});
