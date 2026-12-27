import { describe, expect, it } from 'vitest';

import type { Value } from '../../structures/scene';
import { callSignature } from '../shared';
import { QUICK_SORT, quickSortSteps } from './quickSort';
import type { ArrayStep } from './steps';
import { collect, labeller, randomArrays } from './testing';

const { code, lineOf, linesOf } = QUICK_SORT;
const PARTITION_LABELS = [
  'pivot',
  'boundary',
  'index-init',
  'index-check',
  'index-update',
  'compare',
  'swap',
  'place',
  'return',
] as const;
const labelOf = labeller(lineOf, [
  'base',
  'partition',
  'sort-left',
  'sort-right',
  ...PARTITION_LABELS,
] as const);

const run = (values: readonly Value[]) => collect(quickSortSteps(values));
const count = (steps: ArrayStep[], label: string) =>
  steps.filter((s) => labelOf(s) === label).length;
const pointer = (step: ArrayStep, name: string) =>
  step.pointers.find((p) => p.name === name)?.index;
/** The innermost call's low and high, from the stack. */
const range = (step: ArrayStep) => {
  const args = step.calls.at(-1)!.args;
  return {
    low: args[1].value as number,
    high: args[2].value as number,
  };
};
const inPartition = (step: ArrayStep) =>
  step.calls.at(-1)?.name === 'partition';

describe('QUICK_SORT', () => {
  it('labels the lines steps point at', () => {
    expect(code[lineOf('base') - 1]).toContain('if (low >= high) return;');
    expect(code[lineOf('compare') - 1]).toContain('array[index] < pivot');
    expect(code[lineOf('pivot') - 1]).toContain('const pivot = array[high]');
    expect(code[lineOf('return') - 1]).toContain('return boundary;');
  });

  it('shades every line of statements that span two', () => {
    for (const label of ['partition', 'swap', 'place'] as const)
      expect(linesOf(label), label).toHaveLength(2);
  });
});

describe('quickSortSteps', () => {
  it('steps through a small sort', () => {
    const { steps } = run([2, 1]);
    expect(steps.map(labelOf)).toEqual([
      'base',
      'partition',
      'pivot',
      'boundary',
      'index-init',
      'index-check',
      'compare',
      'index-update',
      'index-check',
      'place',
      'return',
      'sort-left',
      'base',
      'sort-right',
      'base',
      null,
    ]);
    expect(steps.map((s) => s.message)).toEqual([
      'low >= high (0 >= 1): false, so partition',
      'Partition indexes 0 to 1 around a pivot',
      'The pivot is the last value, 1',
      'boundary starts at low, 0',
      'index starts at low, 0',
      'index < high (0 < 1): true',
      'array[index] < pivot (2 < 1): false',
      'Move on to index 1',
      'index < high (1 < 1): false',
      'Swap the pivot 1 into index 0',
      '1 is in place: return 0',
      'Sort the empty range 0 to -1',
      'low >= high (0 >= -1): true, nothing to sort',
      'Sort indexes 1 to 1',
      'low >= high (1 >= 1): true, one value is already in place',
      'Done: [1, 2] is sorted',
    ]);
  });

  it('checks the base case on every call: two per partition, plus the first', () => {
    for (const values of randomArrays(53)) {
      const { steps } = run(values);
      const partitions = count(steps, 'partition');
      expect(count(steps, 'base')).toBe(2 * partitions + 1);
      expect(count(steps, 'sort-left')).toBe(partitions);
      expect(count(steps, 'sort-right')).toBe(partitions);
      expect(count(steps, 'return')).toBe(partitions);
    }
  });

  it('compares each value of a range with its pivot, once', () => {
    for (const values of randomArrays(59)) {
      const { steps } = run(values);
      let expected = 0;
      for (const step of steps.filter((s) => labelOf(s) === 'partition')) {
        const { low, high } = range(step);
        expected += high - low;
      }
      expect(count(steps, 'compare')).toBe(expected);
      // The index loop checks once per compare, and once to end.
      expect(count(steps, 'index-check')).toBe(
        expected + count(steps, 'partition'),
      );
    }
  });

  it('compares n(n-1)/2 times on a sorted array, recursing once per value', () => {
    const n = 6;
    const { steps } = run(Array.from({ length: n }, (_, k) => k));
    expect(count(steps, 'compare')).toBe((n * (n - 1)) / 2);
    const deepest = Math.max(...steps.map((s) => s.calls.length));
    // n - 1 partitions deep, then a base call, plus partition on top.
    expect(deepest).toBe(n);
  });

  it('grows the call stack with the recursion, partition on top while partitioning', () => {
    const { steps } = run([3, 1, 2]);
    expect(steps[0].calls.map(callSignature)).toEqual([
      'quickSort(array=[3, 1, 2], low=0, high=2)',
    ]);
    for (const step of steps.slice(0, -1)) {
      const label = labelOf(step)!;
      const partitioning = (PARTITION_LABELS as readonly string[]).includes(
        label,
      );
      expect(inPartition(step), label).toBe(
        partitioning || label === 'partition',
      );
      const names = step.calls.map((c) => c.name);
      expect(names.slice(0, inPartition(step) ? -1 : undefined)).toEqual(
        new Array(names.length - (inPartition(step) ? 1 : 0)).fill('quickSort'),
      );
    }
    const left = steps.find((s) => labelOf(s) === 'sort-left')!;
    expect(left.calls.map(callSignature)).toEqual([
      'quickSort(array=[1, 2, 3], low=0, high=2)',
      'quickSort(array=[1, 2, 3], low=0, high=0)',
    ]);
    expect(steps.at(-1)!.calls).toEqual([]);
  });

  it('dashes the cells outside low…high, unless they are in place', () => {
    for (const values of randomArrays(61)) {
      const { steps } = run(values);
      const placed = new Set<number>();
      for (const step of steps.slice(0, -1)) {
        const { low, high } = range(step);
        step.states.forEach((state, k) => {
          if (state === 'visited') placed.add(k);
          if (k < low || k > high)
            expect(state).toBe(placed.has(k) ? 'visited' : 'empty');
        });
      }
    }
  });

  it('keeps values in place once placed: visited from then on', () => {
    const { steps } = run([5, 2, 8, 1, 9, 3]);
    const placed = new Set<number>();
    for (const step of steps) {
      for (const k of placed) {
        expect(step.states[k], step.message).toBe('visited');
      }
      step.states.forEach((state, k) => {
        if (state === 'visited') placed.add(k);
      });
      if (labelOf(step) === 'return') {
        // Active for the step that returns it, visited after.
        const boundary = pointer(step, 'boundary')!;
        expect(step.states[boundary]).toBe('active');
        placed.add(boundary);
      }
    }
    expect(placed.size).toBe(6);
  });

  it('holds the pivot below the high cell while partitioning', () => {
    const { steps } = run([4, 7, 2, 6, 5]);
    for (const step of steps) {
      const label = labelOf(step);
      if (!inPartition(step) || label === 'partition') {
        expect(step.held).toBeNull();
        continue;
      }
      const { low, high } = range(step);
      expect(step.held).toMatchObject({ name: 'pivot', column: high });
      expect(pointer(step, 'low')).toBe(low);
      expect(pointer(step, 'high')).toBe(high);
      if (label === 'compare') {
        expect(step.held!.state).toBe('comparing');
        expect(step.states[pointer(step, 'index')!]).toBe('comparing');
      }
    }
  });

  it('shows boundary and index between low and high', () => {
    const { steps } = run([4, 1, 3, 2]);
    for (const step of steps.filter(inPartition)) {
      const { low, high } = range(step);
      for (const name of ['boundary', 'index']) {
        const at = pointer(step, name);
        if (at === undefined) continue;
        expect(at).toBeGreaterThanOrEqual(low);
        expect(at).toBeLessThanOrEqual(high);
      }
    }
    const compare = steps.find((s) => labelOf(s) === 'compare')!;
    expect(compare.pointers.map((p) => p.name)).toEqual([
      'low',
      'boundary',
      'index',
      'high',
    ]);
  });

  it('swaps smaller values back to boundary, then the pivot into place', () => {
    const { steps } = run([1, 5, 2, 4, 3]);
    const swaps = steps.filter((s) => labelOf(s) === 'swap');
    expect(swaps[0].message).toBe(
      '1 is already before boundary: it swaps with itself',
    );
    expect(swaps[1].message).toBe('Swap 2 back to index 1');
    const place = steps.find((s) => labelOf(s) === 'place')!;
    expect(place.values).toEqual([1, 2, 3, 4, 5]);
    expect(place.states[2]).toBe('active');
    expect(place.states[4]).toBe('active');
  });

  it('handles empty and single-value arrays with one base check', () => {
    expect(run([]).steps.map((s) => s.message)).toEqual([
      'low >= high (0 >= -1): true, nothing to sort',
      'Done: [] is sorted',
    ]);
    expect(run([7]).steps.map(labelOf)).toEqual(['base', null]);
  });
});
