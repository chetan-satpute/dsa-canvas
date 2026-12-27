import { describe, expect, it } from 'vitest';

import { BinarySearchTree } from '../../structures/BinarySearchTree';
import { callSignature } from '../shared';
import { SEARCH_CODE, searchLineOf, searchSteps } from './search';
import { checkLines, collect, countAt, pathTo, sampleTrees } from './testing';
import type { TreeStep } from './treeSteps';

const search = (values: readonly number[], target: number) => {
  const tree = new BinarySearchTree(values);
  return { tree, ...collect(searchSteps(tree.snapshot(), target)) };
};

/** Values to look for in `values`: each of them, and a few that aren't. */
const targets = (values: readonly number[]) => [
  ...new Set(values),
  -1,
  1000,
  ...values.map((v) => v + 0.5),
];

const valueOf = (tree: BinarySearchTree, id: string | null) =>
  id === null ? null : tree.snapshot().nodes.find((n) => n.id === id)!.value;

const currentOf = (step: TreeStep) =>
  step.pointers.find((p) => p.name === 'current')?.id ?? null;

describe('SEARCH_CODE', () => {
  it('labels the lines steps point at', () => {
    expect(SEARCH_CODE[searchLineOf('loop') - 1]).toContain(
      'while (current !== null)',
    );
    expect(SEARCH_CODE[searchLineOf('go-left') - 1]).toContain(
      'current = current.left',
    );
  });
});

describe('searchSteps', () => {
  it('finds every value that is there, and nothing else', () => {
    for (const values of sampleTrees()) {
      for (const target of targets(values)) {
        const { tree, result } = search(values, target);
        expect(valueOf(tree, result), `${values} / ${target}`).toBe(
          values.includes(target) ? target : null,
        );
      }
    }
  });

  it('walks the path BST order picks, marking it visited', () => {
    for (const values of sampleTrees()) {
      for (const target of targets(values)) {
        const { tree, steps } = search(values, target);
        const walked = steps
          .map(currentOf)
          .filter((id, k, all) => id !== null && id !== all[k - 1])
          .map((id) => valueOf(tree, id));
        expect(walked).toEqual(pathTo(values, target));
        // Behind current, the path so far is visited.
        const before = steps[steps.length - 2];
        const visited = Object.entries(before.states)
          .filter(([, state]) => state === 'visited')
          .map(([id]) => valueOf(tree, id));
        const path = pathTo(values, target);
        expect(visited.sort()).toEqual(
          (values.includes(target) ? path.slice(0, -1) : path).sort(),
        );
      }
    }
  });

  it('takes a step for every loop check and comparison', () => {
    for (const values of sampleTrees()) {
      for (const target of targets(values)) {
        const { steps } = search(values, target);
        const path = pathTo(values, target).length;
        const found = values.includes(target);
        const at = (label: Parameters<typeof searchLineOf>[0]) =>
          countAt(steps, searchLineOf(label));
        expect(at('loop')).toBe(found ? path : path + 1);
        expect(at('found-check')).toBe(path);
        expect(at('less-check')).toBe(found ? path - 1 : path);
        expect(at('go-left') + at('go-right')).toBe(at('less-check'));
        expect(at('found')).toBe(found ? 1 : 0);
        expect(at('missing')).toBe(found ? 0 : 1);
      }
    }
  });

  it('narrates checks with their values', () => {
    const { steps } = search([50, 30, 70], 30);
    const messages = steps.map((s) => s.message);
    expect(messages).toEqual([
      'current starts at the root, 50',
      'current !== null (50 !== null): true',
      'target === current.value (30 === 50): false',
      'target < current.value (30 < 50): true',
      'Go left: current moves to 30',
      'current !== null (30 !== null): true',
      'target === current.value (30 === 30): true',
      'Found 30: return current',
      'Done: found 30',
    ]);
    const missing = search([50, 30], 40).steps.map((s) => s.message);
    expect(missing.slice(-5)).toEqual([
      'target < current.value (40 < 30): false',
      'Go right: current.right is null',
      'current !== null (null !== null): false',
      '40 is not in the tree: return null',
      'Done: 40 is not in the tree',
    ]);
  });

  it('marks the current node active, and comparing while compared', () => {
    const { tree, steps } = search([50, 30, 70], 70);
    const root = tree.snapshot().rootId!;
    expect(steps[0].states[root]).toBe('active');
    const compare = steps.find((s) => /^target ===/.test(s.message))!;
    expect(compare.states[root]).toBe('comparing');
    const done = steps[steps.length - 1];
    expect(Object.values(done.states)).toEqual(['active']);
  });

  it('points at real code lines and ends with a done step', () => {
    for (const values of sampleTrees()) {
      for (const target of targets(values).slice(0, 4)) {
        const { steps } = search(values, target);
        expect(checkLines(steps, SEARCH_CODE)).toEqual([]);
        expect(steps[steps.length - 1]).toMatchObject({
          lines: [],
          calls: [],
          pointers: [],
        });
        expect(steps[steps.length - 1].message).toMatch(/^Done: /);
      }
    }
  });

  it('shows the one call in progress', () => {
    const { steps } = search([50, 30, 70], 30);
    for (const step of steps.slice(0, -1))
      expect(step.calls.map(callSignature)).toEqual([
        'search(root=50, target=30)',
      ]);
  });

  it('never changes a step once made', () => {
    for (const values of sampleTrees().slice(0, 10)) {
      const { steps, frozen } = search(values, values[values.length - 1]);
      expect(steps.map((s) => JSON.stringify(s))).toEqual(frozen);
    }
  });

  it('never changes the tree, and focuses on the nodes involved', () => {
    const { tree, steps } = search([50, 30, 70, 20], 20);
    for (const step of steps) {
      expect(step.links).toEqual(tree.snapshot().nodes);
      expect(step.shape.rootId).toBe(tree.snapshot().rootId);
      const current = currentOf(step);
      if (current && step.line !== null) expect(step.focus).toContain(current);
    }
  });

  it('handles an empty tree', () => {
    const { steps, result } = collect(
      searchSteps({ rootId: null, nodes: [] }, 5),
    );
    expect(result).toBeNull();
    expect(steps.map((s) => s.message)).toEqual([
      'The tree is empty: current starts as null',
      'current !== null (null !== null): false',
      '5 is not in the tree: return null',
      'Done: 5 is not in the tree',
    ]);
    expect(steps[0].calls.map(callSignature)).toEqual([
      'search(root=-, target=5)',
    ]);
  });

  it('runs lazily on a long chain', () => {
    const values = Array.from({ length: 2000 }, (_, i) => i);
    const tree = new BinarySearchTree(values);
    const steps = searchSteps(tree.snapshot(), 1999);
    expect(steps.next().value).toMatchObject({
      pointers: [{ name: 'current' }],
    });
    let count = 1;
    while (!steps.next().done) count++;
    // start, 2000 loop checks and comparisons, 1999 of each to go
    // right, then found and done.
    expect(count).toBe(1 + 2000 * 2 + 1999 * 2 + 2);
  });

  it('turns every node red on the last step when the target is missing', () => {
    for (const values of [[50, 30, 70, 20, 40], [5]]) {
      const { tree, steps } = search(values, 45);
      const ids = tree.snapshot().nodes.map((n) => n.id);
      expect(steps.at(-1)!.states).toEqual(
        Object.fromEntries(ids.map((id) => [id, 'missed'])),
      );
    }
  });

  it('leaves no node red when the target is found', () => {
    const { steps } = search([50, 30, 70], 70);
    expect(steps.flatMap((s) => Object.values(s.states))).not.toContain(
      'missed',
    );
  });
});
