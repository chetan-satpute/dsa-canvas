import { describe, expect, it } from 'vitest';

import type { Value } from '../../structures/scene';
import { callSignature } from '../shared';
import { BUBBLE_SORT, bubbleSortSteps } from './bubbleSort';
import type { ArrayStep } from './steps';
import { collect, inversions, labeller, randomArrays } from './testing';

const { code, lineOf, linesOf } = BUBBLE_SORT;
const labelOf = labeller(lineOf, [
  'end-init',
  'end-check',
  'end-update',
  'index-init',
  'index-check',
  'index-update',
  'compare',
  'swap',
  'stop',
] as const);

const run = (values: readonly Value[]) => collect(bubbleSortSteps(values));
const counts = (steps: ArrayStep[]) => {
  const n = (label: string) => steps.filter((s) => labelOf(s) === label).length;
  return {
    endChecks: n('end-check'),
    indexChecks: n('index-check'),
    compares: n('compare'),
    swaps: n('swap'),
    stops: n('stop'),
    passes: n('index-init'),
  };
};
const pointer = (step: ArrayStep, name: string) =>
  step.pointers.find((p) => p.name === name)?.index;

describe('BUBBLE_SORT', () => {
  it('labels the lines steps point at', () => {
    expect(code[lineOf('compare') - 1]).toContain('array[index] > array[next]');
    expect(code[lineOf('stop') - 1]).toContain('if (!swapped) return;');
    expect(linesOf('swap').map((n) => code[n - 1].trim())).toEqual([
      '[array[index], array[next]] =',
      '[array[next], array[index]];',
    ]);
  });
});

describe('bubbleSortSteps', () => {
  it('steps through a small sort', () => {
    const { steps } = run([2, 1]);
    expect(steps.map(labelOf)).toEqual([
      'end-init',
      'end-check',
      'index-init',
      'index-check',
      'compare',
      'swap',
      'index-update',
      'index-check',
      'stop',
      'end-update',
      'end-check',
      null,
    ]);
    expect(steps.map((s) => s.message)).toEqual([
      'end starts at the last index, 1',
      'end > 0 (1 > 0): true',
      'Start a pass at index 0',
      'index < end (0 < 1): true',
      'array[index] > array[next] (2 > 1): true',
      'Swap 2 and 1',
      'Move on to index 1',
      'index < end (1 < 1): false',
      '!swapped (!true): false',
      '2 is in place: end moves back to 0',
      'end > 0 (0 > 0): false, so every value is in place',
      'Done: [1, 2] is sorted',
    ]);
  });

  it('stops after the first pass with no swaps', () => {
    const { steps } = run([1, 2, 3, 4]);
    const { compares, swaps, stops, passes } = counts(steps);
    expect([compares, swaps, stops, passes]).toEqual([3, 0, 1, 1]);
    const stop = steps.find((s) => labelOf(s) === 'stop')!;
    expect(stop.message).toBe(
      '!swapped (!false): true, no swaps this pass, so stop: it is sorted',
    );
    expect(stop.states.every((s) => s === 'visited')).toBe(true);
    expect(steps[steps.indexOf(stop) + 1].last).toBe(true);
  });

  it('makes every pass on a reversed array: n(n-1)/2 compares and swaps', () => {
    for (const n of [2, 3, 5, 8]) {
      const values = Array.from({ length: n }, (_, k) => n - k);
      const { compares, swaps, passes } = counts(run(values).steps);
      expect(compares).toBe((n * (n - 1)) / 2);
      expect(swaps).toBe((n * (n - 1)) / 2);
      expect(passes).toBe(n - 1);
    }
  });

  it('swaps once per pair out of order', () => {
    for (const values of randomArrays(29))
      expect(counts(run(values).steps).swaps).toBe(inversions(values));
  });

  it('counts the condition checks', () => {
    for (const values of randomArrays(31)) {
      const c = counts(run(values).steps);
      // Each pass checks its index once per compare, and once to end.
      expect(c.indexChecks).toBe(c.compares + c.passes);
      expect(c.stops).toBe(c.passes);
      // The outer loop checks before each pass; a full run checks once more.
      const early = c.passes > 0 && c.endChecks === c.passes;
      expect(c.endChecks).toBe(c.passes + (early ? 0 : 1));
    }
  });

  it('compares and swaps index with next, the cells past end in place', () => {
    const { steps } = run([4, 3, 2, 1]);
    for (const step of steps.slice(0, -1)) {
      const end = pointer(step, 'end')!;
      const label = labelOf(step);
      step.states.forEach((state, k) => {
        if (k > end) expect(state).toBe('visited');
      });
      if (label === 'compare' || label === 'swap') {
        const index = pointer(step, 'index')!;
        expect(pointer(step, 'next')).toBe(index + 1);
        const mark = label === 'compare' ? 'comparing' : 'active';
        expect(step.states[index]).toBe(mark);
        expect(step.states[index + 1]).toBe(mark);
      } else {
        expect(pointer(step, 'next')).toBeUndefined();
      }
    }
  });

  it('handles empty and single-value arrays without a pass', () => {
    for (const values of [[], [7]]) {
      const { steps } = run(values);
      expect(steps.map(labelOf)).toEqual(['end-init', 'end-check', null]);
    }
  });

  it('shows the call on the stack until done', () => {
    const { steps } = run([2, 1]);
    expect(steps[0].calls.map(callSignature)).toEqual([
      'bubbleSort(array=[2, 1])',
    ]);
    const swap = steps.find((s) => labelOf(s) === 'swap')!;
    expect(swap.calls.map(callSignature)).toEqual(['bubbleSort(array=[1, 2])']);
    expect(steps.at(-1)!.calls).toEqual([]);
  });
});
