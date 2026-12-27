import { describe, expect, it } from 'vitest';

import {
  BinarySearchTree,
  type BstNode,
  type BstShape,
} from '../../structures/BinarySearchTree';
import { callSignature } from '../shared';
import { REMOVE_CODE, removeLineOf, removeSteps } from './remove';
import {
  checkLines,
  collect,
  countAt,
  pathTo,
  sampleTrees,
  shapeText,
} from './testing';
import type { TreeStep } from './treeSteps';

const remove = (values: readonly number[], value: number) => {
  const tree = new BinarySearchTree(values);
  return { tree, ...collect(removeSteps(tree.snapshot(), value)) };
};

type Label = Parameters<typeof removeLineOf>[0];
const at = (steps: readonly TreeStep[], label: Label) =>
  countAt(steps, removeLineOf(label));
const stepAt = (steps: readonly TreeStep[], label: Label) =>
  steps.find((s) => s.line === removeLineOf(label));

/** The nodes the root can reach, sorted by id. */
function reachable(shape: BstShape): BstNode[] {
  const byId = new Map(shape.nodes.map((n) => [n.id, n]));
  const found: BstNode[] = [];
  const stack = shape.rootId === null ? [] : [shape.rootId];
  while (stack.length) {
    const node = byId.get(stack.pop()!)!;
    found.push(node);
    for (const child of [node.leftId, node.rightId])
      if (child !== null) stack.push(child);
  }
  return found.sort((a, b) => a.id.localeCompare(b.id));
}

const drawnIds = (step: TreeStep) => reachable(step.shape).map((n) => n.id);

describe('REMOVE_CODE', () => {
  it('labels the lines steps point at, a split condition on every line', () => {
    expect(REMOVE_CODE[removeLineOf('detach') - 1]).toContain(
      'successorParent.left = successor.right',
    );
    const leaf = removeLineOf('leaf-check');
    expect(REMOVE_CODE.slice(leaf - 1, leaf + 3).join(' ')).toMatch(
      /current\.left === null &&\s+current\.right === null/,
    );
  });
});

describe('removeSteps', () => {
  it('ends with the tree BinarySearchTree.remove makes, ids included', () => {
    for (const values of sampleTrees()) {
      for (const value of new Set(values)) {
        const { tree, steps, result } = remove(values, value);
        const done = steps[steps.length - 1];
        tree.remove(value);
        const after = tree.snapshot();
        expect(shapeText(done.shape), `${values} - ${value}`).toBe(
          shapeText(after),
        );
        expect(result).toBe(after.rootId);
        expect(done.shape.rootId).toBe(after.rootId);
        expect(reachable(done.shape)).toEqual(reachable(after));
      }
    }
  });

  it('changes nothing for a value that is not there', () => {
    for (const values of sampleTrees()) {
      for (const value of [-1, 1000, values[0] + 0.5]) {
        const { tree, steps, result } = remove(values, value);
        expect(result).toBeUndefined();
        for (const step of steps)
          expect(step.links).toEqual(tree.snapshot().nodes);
        expect(steps.slice(-2).map((s) => s.message)).toEqual([
          `${value} is not in the tree: return root unchanged`,
          `Done: ${value} is not in the tree`,
        ]);
        expect(at(steps, 'leaf-check')).toBe(0);
      }
    }
  });

  it('takes a step for every check, by case', () => {
    for (const values of sampleTrees()) {
      for (const value of [...new Set(values), -1]) {
        const { tree, steps } = remove(values, value);
        const path = pathTo(values, value).length;
        const there = values.includes(value);
        expect(at(steps, 'loop')).toBe(there ? path : path + 1);
        expect(at(steps, 'found-check')).toBe(path);
        expect(at(steps, 'less-check')).toBe(there ? path - 1 : path);
        expect(at(steps, 'missing-check')).toBe(1);
        if (!there) continue;

        const snapshot = tree.snapshot();
        const byId = new Map(snapshot.nodes.map((n) => [n.id, n]));
        const node = snapshot.nodes.find((n) => n.value === value)!;
        const leaf = node.leftId === null && node.rightId === null;
        const both = node.leftId !== null && node.rightId !== null;
        expect(at(steps, 'leaf-check')).toBe(1);
        expect(at(steps, 'leaf')).toBe(leaf ? 1 : 0);
        expect(at(steps, 'right-only-check')).toBe(leaf ? 0 : 1);
        expect(at(steps, 'left-only-check')).toBe(
          !leaf && node.leftId !== null ? 1 : 0,
        );
        // The successor loop checks once per step left, plus the last.
        let lefts = 0;
        if (both) {
          let id = byId.get(node.rightId!)!.leftId;
          while (id !== null) {
            lefts++;
            id = byId.get(id)!.leftId;
          }
        }
        expect(at(steps, 'successor-loop')).toBe(both ? lefts + 1 : 0);
        expect(at(steps, 'successor-left')).toBe(lefts);
        expect(at(steps, 'far-check')).toBe(both ? 1 : 0);
        expect(at(steps, 'detach')).toBe(lefts > 0 ? 1 : 0);
        expect(at(steps, 'adopt-left')).toBe(both ? 1 : 0);
        expect(at(steps, 'root-check')).toBe(1);
        const isRoot = node.id === snapshot.rootId;
        expect(at(steps, 'side-check')).toBe(isRoot ? 0 : 1);
        expect(at(steps, 'new-root')).toBe(isRoot ? 1 : 0);
      }
    }
  });

  it('draws the node as removed until the function returns, then not at all', () => {
    for (const values of sampleTrees()) {
      for (const value of new Set(values)) {
        const { tree, steps } = remove(values, value);
        const id = tree.snapshot().nodes.find((n) => n.value === value)!.id;
        const found = steps.findIndex((s) => s.line === removeLineOf('found'));
        const back = steps.findIndex(
          (s) =>
            s.line === removeLineOf('return') ||
            s.line === removeLineOf('new-root'),
        );
        steps.forEach((step, k) => {
          const drawn = drawnIds(step).includes(id);
          expect(drawn, `${values} - ${value} @${k}`).toBe(k < back);
          if (k >= found && k < back) expect(step.states[id]).toBe('removed');
          // Until then, the nodes stay where they were.
          if (k < back) expect(step.shape).toEqual(steps[0].shape);
        });
      }
    }
  });

  it('relinks as the code says, step by step', () => {
    // Removing 50 pulls up 60, whose right subtree (65) moves to 70.
    const { tree, steps } = remove([50, 30, 70, 60, 80, 65], 50);
    const id = new Map(tree.snapshot().nodes.map((n) => [n.value, n.id]));
    const linksOf = (step: TreeStep, value: number) => {
      const node = step.links.find((n) => n.id === id.get(value))!;
      const name = (child: string | null) =>
        child === null
          ? null
          : tree.snapshot().nodes.find((n) => n.id === child)!.value;
      return [name(node.leftId), name(node.rightId)];
    };
    expect(linksOf(stepAt(steps, 'detach')!, 70)).toEqual([65, 80]);
    expect(linksOf(stepAt(steps, 'adopt-right')!, 60)).toEqual([null, 70]);
    expect(linksOf(stepAt(steps, 'adopt-left')!, 60)).toEqual([30, 70]);
    expect(stepAt(steps, 'new-root')!.shape.rootId).toBe(id.get(60));
    expect(shapeText(steps[steps.length - 1].shape)).toBe('60(30,70(65,80))');
  });

  it('narrates each case', () => {
    const leaf = remove([50, 30, 70], 30).steps.map((s) => s.message);
    expect(leaf.slice(-9)).toEqual([
      'Found 30: stop looking',
      'current === null (30 === null): false',
      'current.left === null (null === null) and current.right === null (null === null): true',
      'No children: nothing takes its place',
      'parent === null (50 === null): false',
      'parent.left === current (30 === 30): true',
      'parent.left now points to null: 30 is unlinked',
      'return root',
      'Done: removed 30',
    ]);
    const one = remove([50, 30, 20], 30).steps.map((s) => s.message);
    expect(one).toContain('current.left === null (20 === null): false');
    expect(one).toContain('current.right === null (null === null): true');
    expect(one).toContain('Only a left child: 20 takes its place');
    expect(one).toContain(
      'parent.left now points to replacement, 20: 30 is unlinked',
    );
    const right = remove([50, 70, 80], 70).steps.map((s) => s.message);
    expect(right).toContain('Only a right child: 80 takes its place');
    const two = remove([50, 30, 70, 60, 80, 65], 50).steps.map(
      (s) => s.message,
    );
    expect(two).toEqual(
      expect.arrayContaining([
        'Two children: look for the smallest value right of 50, starting at 70',
        'successor.left !== null (60 !== null): true',
        'successorParent moves to 70',
        'successor moves left to 60',
        'successor.left !== null (null !== null): false',
        'successorParent !== current (70 !== 50): true',
        "successorParent.left now points to 65, successor's right child",
        "successor.right now points to current's right child, 70",
        "successor.left now points to current's left child, 30",
        'The successor, 60, takes its place',
        'parent === null (null === null): true',
        'Return replacement: 60 is the new root',
      ]),
    );
  });

  it('shows the pointers the code holds, in scope', () => {
    const { steps } = remove([50, 30, 70, 60, 80], 50);
    const names = (label: Label) =>
      stepAt(steps, label)!.pointers.map((p) => p.name);
    expect(names('init')).toEqual(['current']);
    expect(names('successor-init')).toEqual([
      'current',
      'successorParent',
      'successor',
    ]);
    expect(names('use-successor')).toEqual([
      'current',
      'successorParent',
      'successor',
      'replacement',
    ]);
    // successorParent and successor end with their block.
    expect(names('root-check')).toEqual(['current', 'replacement']);
  });

  it('removes the only node, leaving nothing to draw', () => {
    const { steps, result } = remove([5], 5);
    expect(result).toBeNull();
    const done = steps[steps.length - 1];
    expect(done.shape.rootId).toBeNull();
    expect(stepAt(steps, 'new-root')!.message).toBe(
      'It was the only node: the tree is now empty',
    );
  });

  it('points at real code lines, with the call in progress', () => {
    for (const values of sampleTrees()) {
      for (const value of [...new Set(values), -1]) {
        const { steps } = remove(values, value);
        expect(checkLines(steps, REMOVE_CODE)).toEqual([]);
        expect(steps[steps.length - 1]).toMatchObject({
          lines: [],
          calls: [],
          pointers: [],
          states: {},
        });
        for (const step of steps.slice(0, -1))
          expect(step.calls.map(callSignature)).toEqual([
            `remove(root=${values[0]}, value=${value})`,
          ]);
      }
    }
  });

  it('shades all four lines of the split condition', () => {
    const { steps } = remove([50, 30], 30);
    const leaf = removeLineOf('leaf-check');
    expect(stepAt(steps, 'leaf-check')!.lines).toEqual([
      leaf,
      leaf + 1,
      leaf + 2,
      leaf + 3,
    ]);
  });

  it('never changes a step once made', () => {
    for (const values of sampleTrees().slice(0, 12)) {
      for (const value of new Set(values)) {
        const { steps, frozen } = remove(values, value);
        expect(steps.map((s) => JSON.stringify(s))).toEqual(frozen);
      }
    }
  });

  it('handles an empty tree', () => {
    const { steps, result } = collect(
      removeSteps({ rootId: null, nodes: [] }, 3),
    );
    expect(result).toBeUndefined();
    expect(steps.map((s) => s.message)).toEqual([
      'parent and current start as null: the tree is empty',
      'current !== null (null !== null): false',
      'current === null (null === null): true',
      '3 is not in the tree: return root unchanged',
      'Done: 3 is not in the tree',
    ]);
  });
});
