import { describe, expect, it } from 'vitest';

import { compareValues } from '../structures/ArrayStructure';
import type { Value } from '../structures/scene';
import {
  callSignature,
  lineOf,
  linesOf,
  MERGE_SORT_CODE,
  type MergeSortStep,
  mergeSortSteps,
} from './mergeSort';

/** Every step, and what the generator returned. */
function run(values: readonly Value[]) {
  const steps: MergeSortStep[] = [];
  const iterator = mergeSortSteps(values);
  for (;;) {
    const next = iterator.next();
    if (next.done) return { steps, result: next.value };
    steps.push(next.value);
  }
}

/** A deterministic pseudo-random sequence (so failures repeat). */
function seeded(seed: number) {
  return () => {
    seed = (seed * 1103515245 + 12345) % 2 ** 31;
    return seed / 2 ** 31;
  };
}

const randomArrays = () => {
  const random = seeded(7);
  return Array.from({ length: 40 }, (_, i) =>
    Array.from({ length: i % 13 }, () => Math.floor(random() * 10) - 3),
  );
};

const lineText = (step: MergeSortStep) =>
  step.line === null ? null : MERGE_SORT_CODE[step.line - 1];

describe('lineOf', () => {
  it('finds labelled lines', () => {
    expect(MERGE_SORT_CODE[lineOf('base') - 1]).toContain('array.length < 2');
    expect(MERGE_SORT_CODE[lineOf('compare') - 1]).toContain(
      'left[leftIndex] <= right[rightIndex]',
    );
    expect(MERGE_SORT_CODE[lineOf('rest-right') - 1]).toContain(
      'array[arrayIndex] = right[rightIndex]',
    );
  });
});

describe('mergeSortSteps', () => {
  it.each([
    [[]],
    [[5]],
    [[2, 1]],
    [[3, 3, 1]],
    [[5, 4, 3, 2, 1]],
    [[1, 2, 3, 4, 5, 6]],
    [[4, 9, 2, 6, 7, 1, 5, 3]],
  ])('sorts %j', (values) => {
    const { steps, result } = run(values);
    const sorted = [...values].sort((a, b) => a - b);
    expect(result).toEqual(sorted);
    expect(steps.at(-1)!.arrays[0].values).toEqual(sorted);
  });

  it('sorts random arrays, duplicates included', () => {
    for (const values of randomArrays()) {
      expect(run(values).result).toEqual([...values].sort((a, b) => a - b));
    }
  });

  it('puts missing values last', () => {
    expect(run([3, null, 1, null]).result).toEqual([1, 3, null, null]);
  });

  it("doesn't change the values it was given", () => {
    const values = [3, 1, 2];
    run(values);
    expect(values).toEqual([3, 1, 2]);
  });

  it('is lazy: nothing runs until asked', () => {
    const iterator = mergeSortSteps([2, 1]);
    expect(iterator.next().value).toMatchObject({ line: lineOf('base') });
  });

  it('points every step at a line of code, then ends on none', () => {
    for (const values of randomArrays()) {
      const { steps } = run(values);
      for (const step of steps.slice(0, -1)) {
        expect(step.line).toBeGreaterThanOrEqual(1);
        expect(lineText(step)?.trim()).not.toBe('');
      }
      expect(steps.at(-1)).toMatchObject({
        line: null,
        message: expect.stringMatching(/^Done/),
      });
    }
  });

  it('explains every step', () => {
    for (const step of run([4, 1, 3, 2]).steps)
      expect(step.message).not.toBe('');
  });

  it('keeps earlier steps as they were (snapshots)', () => {
    const values = [4, 1, 3, 2];
    const { steps } = run(values);
    expect(steps[0].arrays).toHaveLength(1);
    expect(steps[0].arrays[0].values).toEqual(values);
    expect(steps[0].arrays[0].states).toEqual(new Array(4).fill('default'));
  });

  it('makes halves one level down, under where they came from', () => {
    for (const values of randomArrays()) {
      for (const step of run(values).steps) {
        const byId = new Map(step.arrays.map((a) => [a.id, a]));
        expect(step.arrays[0].id).toBe('array');
        for (const array of step.arrays.slice(1)) {
          const parent = byId.get(array.id.slice(0, -2))!;
          expect(parent, array.id).toBeDefined();
          expect(array.depth).toBe(parent.depth + 1);
          expect(array.name).toBe(array.id.endsWith('L') ? 'left' : 'right');
          expect(array.offset).toBeGreaterThanOrEqual(parent.offset);
          expect(array.offset + array.values.length).toBeLessThanOrEqual(
            parent.offset + parent.values.length,
          );
          // Parents come first.
          expect(step.arrays.indexOf(parent)).toBeLessThan(
            step.arrays.indexOf(array),
          );
        }
      }
    }
  });

  it('drops the halves once merged back, ending with only the array', () => {
    const { steps } = run([4, 1, 3, 2]);
    expect(steps.at(-1)!.arrays.map((a) => a.id)).toEqual(['array']);
    const merged = steps.filter((s) => /is sorted:/.test(s.message));
    for (const step of merged) {
      const ids = step.arrays.map((a) => a.id);
      const done = step.focus[0];
      expect(ids.some((id) => id.startsWith(`${done}.`))).toBe(false);
    }
  });

  it('keeps pointers on cells that exist', () => {
    for (const values of randomArrays()) {
      for (const step of run(values).steps) {
        for (const array of step.arrays) {
          expect(array.states).toHaveLength(array.values.length);
          for (const { index } of array.pointers) {
            expect(index).toBeGreaterThanOrEqual(0);
            expect(index).toBeLessThan(array.values.length);
          }
        }
      }
    }
  });

  it('compares the two cells under leftIndex and rightIndex', () => {
    const { steps } = run([4, 9, 2, 6, 7, 1, 5, 3]);
    const compares = steps.filter((s) => s.line === lineOf('compare'));
    expect(compares.length).toBeGreaterThan(0);
    for (const step of compares) {
      const comparing = step.arrays.flatMap((a) =>
        a.states.flatMap((s, i) => (s === 'comparing' ? [{ a, i }] : [])),
      );
      expect(comparing.map(({ a }) => a.name).sort()).toEqual([
        'left',
        'right',
      ]);
      for (const { a, i } of comparing) {
        expect(a.pointers).toContainEqual({ name: `${a.name}Index`, index: i });
      }
    }
  });

  it('marks the cell just written, with the not-yet-written ones dashed', () => {
    const { steps } = run([4, 9, 2, 6, 7, 1, 5, 3]);
    const writes = steps.filter((s) =>
      [
        lineOf('take-left'),
        lineOf('take-right'),
        lineOf('rest-left'),
        lineOf('rest-right'),
      ].includes(s.line!),
    );
    expect(writes).toHaveLength(8 * 3); // n values at each of log2(8) levels
    for (const step of writes) {
      const target = step.arrays.find((a) => a.id === step.focus[0])!;
      const active = target.states.indexOf('active');
      expect(active).toBeGreaterThanOrEqual(0);
      expect(target.states.slice(0, active).every((s) => s === 'default')).toBe(
        true,
      );
      expect(target.states.slice(active + 1).every((s) => s === 'empty')).toBe(
        true,
      );
    }
  });

  it('writes values in sorted order within each merge', () => {
    const { steps } = run([4, 9, 2, 6, 7, 1, 5, 3]);
    let last: Value | undefined;
    let target: string | undefined;
    for (const step of steps) {
      if (step.line === lineOf('merge')) last = undefined;
      const array = step.arrays.find((a) => a.id === step.focus[0])!;
      const i = array.states.indexOf('active');
      if (i === -1) continue;
      if (array.id !== target) {
        target = array.id;
        last = undefined;
      }
      if (last !== undefined)
        expect(compareValues(last, array.values[i])).toBeLessThanOrEqual(0);
      last = array.values[i];
    }
  });

  it('compares at most n log2 n times', () => {
    for (const n of [2, 5, 8, 16, 31]) {
      const values = Array.from({ length: n }, (_, i) => (i * 7) % n);
      const compares = run(values).steps.filter(
        (s) => s.line === lineOf('compare'),
      );
      expect(compares.length).toBeLessThanOrEqual(n * Math.ceil(Math.log2(n)));
    }
  });

  it('keeps every step in view: focus names live arrays', () => {
    for (const step of run([3, 1, 2, 5, 4]).steps) {
      const ids = new Set(step.arrays.map((a) => a.id));
      expect(step.focus.length).toBeGreaterThan(0);
      for (const id of step.focus) expect(ids.has(id)).toBe(true);
    }
  });
});

describe('call stack', () => {
  it('formats a call like its signature, with current values', () => {
    expect(
      callSignature({
        name: 'merge',
        args: [
          { name: 'array', value: [4, null] },
          { name: 'left', value: [4] },
          { name: 'right', value: [] },
        ],
      }),
    ).toBe('merge(array=[4, -], left=[4], right=[])');
  });

  it('starts inside mergeSort on the whole array and ends with no calls', () => {
    const { steps } = run([3, 1, 2]);
    expect(steps[0].calls.map(callSignature)).toEqual([
      'mergeSort(array=[3, 1, 2])',
    ]);
    expect(steps.at(-1)!.calls).toEqual([]);
  });

  it('grows with the recursion, merge on top while merging', () => {
    const { steps } = run([4, 9, 2, 6]);
    const sortLeft = steps.find((s) => s.message === 'Sort left [4]')!;
    expect(sortLeft.calls.map(callSignature)).toEqual([
      'mergeSort(array=[4, 9, 2, 6])',
      'mergeSort(array=[4, 9])',
      'mergeSort(array=[4])',
    ]);
    const compare = steps.find((s) => s.line === lineOf('compare'))!;
    expect(compare.calls.map((c) => c.name)).toEqual([
      'mergeSort',
      'mergeSort',
      'merge',
    ]);
  });

  it('shows arrays as they are at each step, as a debugger would', () => {
    const { steps } = run([2, 1]);
    const written = steps.find((s) => s.line === lineOf('take-right'))!;
    expect(callSignature(written.calls.at(-1)!)).toBe(
      'merge(array=[1, 1], left=[2], right=[1])',
    );
  });

  it('is as deep as the recursion, never deeper', () => {
    for (const values of randomArrays()) {
      const depth = Math.ceil(Math.log2(Math.max(1, values.length))) + 2;
      for (const step of run(values).steps)
        expect(step.calls.length).toBeLessThanOrEqual(depth);
    }
  });
});

describe('condition checks', () => {
  const count = (steps: MergeSortStep[], label: Parameters<typeof lineOf>[0]) =>
    steps.filter((s) => s.line === lineOf(label)).length;

  it('checks the base case on every call, true or false', () => {
    for (const n of [1, 2, 5, 8]) {
      const values = Array.from({ length: n }, (_, i) => n - i);
      const { steps } = run(values);
      // A split tree of n leaves has 2n - 1 calls.
      expect(count(steps, 'base'), `n=${n}`).toBe(2 * n - 1);
    }
    const { steps } = run([2, 1]);
    const checks = steps.filter((s) => s.line === lineOf('base'));
    expect(checks[0].message).toMatch(/false/);
    expect(checks[1].message).toMatch(/true/);
  });

  it('checks the merge loop before each comparison, and once more to end it', () => {
    for (const values of randomArrays()) {
      const { steps } = run(values);
      const merges = steps.filter((s) =>
        /^Merge left and right/.test(s.message),
      ).length;
      expect(count(steps, 'loop')).toBe(count(steps, 'compare') + merges);
    }
  });

  it('checks each leftover loop before each copy, and once more to end it', () => {
    for (const values of randomArrays()) {
      const { steps } = run(values);
      const merges = steps.filter((s) =>
        /^Merge left and right/.test(s.message),
      ).length;
      expect(count(steps, 'rest-left-check')).toBe(
        count(steps, 'rest-left') + merges,
      );
      expect(count(steps, 'rest-right-check')).toBe(
        count(steps, 'rest-right') + merges,
      );
    }
  });

  it('says whether each check is true or false', () => {
    const { steps } = run([4, 9, 2, 6]);
    for (const label of [
      'loop',
      'rest-left-check',
      'rest-right-check',
    ] as const) {
      for (const step of steps.filter((s) => s.line === lineOf(label)))
        expect(step.message).toMatch(/: (true|false)/);
    }
  });

  it('ends the merge loop on a false check, right before the leftovers', () => {
    const { steps } = run([1, 2, 3, 4]);
    const loops = steps.filter((s) => s.line === lineOf('loop'));
    const last = steps.indexOf(loops.at(-1)!);
    expect(loops.at(-1)!.message).toMatch(/false/);
    expect(steps[last + 1].line).toBe(lineOf('rest-left-check'));
  });
});

describe('lines a step covers', () => {
  it('covers the whole four-line loop condition on a loop check', () => {
    const loop = linesOf('loop');
    expect(loop.map((n) => MERGE_SORT_CODE[n - 1].trim())).toEqual([
      'while (',
      'leftIndex < left.length &&',
      'rightIndex < right.length',
      ') {',
    ]);
    const checks = run([2, 1]).steps.filter((s) => s.line === lineOf('loop'));
    expect(checks.length).toBeGreaterThan(0);
    for (const step of checks) expect(step.lines).toEqual(loop);
  });

  it('covers just its own line otherwise, and none once done', () => {
    const { steps } = run([3, 1, 2]);
    for (const step of steps) {
      if (step.line === null) expect(step.lines).toEqual([]);
      else if (step.line !== lineOf('loop'))
        expect(step.lines).toEqual([step.line]);
    }
  });
});
