import { describe, expect, it } from 'vitest';

import type { Value } from '../../structures/scene';
import { callSignature } from '../shared';
import { SELECTION_SORT, selectionSortSteps } from './selectionSort';
import type { ArrayStep } from './steps';
import { collect, labeller, randomArrays } from './testing';

const { code, lineOf, linesOf } = SELECTION_SORT;
const labelOf = labeller(lineOf, [
  'start-init',
  'start-check',
  'start-update',
  'smallest',
  'index-init',
  'index-check',
  'index-update',
  'compare',
  'new-smallest',
  'moved',
  'swap',
] as const);

const run = (values: readonly Value[]) => collect(selectionSortSteps(values));
const count = (steps: ArrayStep[], label: string) =>
  steps.filter((s) => labelOf(s) === label).length;
const pointer = (step: ArrayStep, name: string) =>
  step.pointers.find((p) => p.name === name)?.index;

describe('SELECTION_SORT', () => {
  it('labels the lines steps point at', () => {
    expect(code[lineOf('compare') - 1]).toContain(
      'array[index] < array[smallest]',
    );
    expect(code[lineOf('moved') - 1]).toContain('smallest !== start');
    expect(linesOf('swap')).toHaveLength(2);
  });
});

describe('selectionSortSteps', () => {
  it('steps through a small sort', () => {
    const { steps } = run([3, 1]);
    expect(steps.map(labelOf)).toEqual([
      'start-init',
      'start-check',
      'smallest',
      'index-init',
      'index-check',
      'compare',
      'new-smallest',
      'index-update',
      'index-check',
      'moved',
      'swap',
      'start-update',
      'start-check',
      null,
    ]);
    expect(steps.map((s) => s.message)).toEqual([
      'start begins at index 0',
      'start < array.length - 1 (0 < 1): true',
      'The smallest so far is 3, at index 0',
      'Look for a smaller value from index 1',
      'index < array.length (1 < 2): true',
      'array[index] < array[smallest] (1 < 3): true',
      '1 is the smallest so far: smallest is now 1',
      'Move on to index 2',
      'index < array.length (2 < 2): false',
      'smallest !== start (1 !== 0): true',
      'Swap 1 into place at index 0',
      'Move start on to index 1',
      'start < array.length - 1 (1 < 1): false, so every value is in place',
      'Done: [1, 3] is sorted',
    ]);
  });

  it('always compares n(n-1)/2 times, and swaps at most n-1 times', () => {
    for (const values of randomArrays(37)) {
      const { steps } = run(values);
      const n = values.length;
      expect(count(steps, 'compare')).toBe((n * Math.max(0, n - 1)) / 2);
      expect(count(steps, 'swap')).toBeLessThanOrEqual(Math.max(0, n - 1));
    }
  });

  it('counts the condition checks', () => {
    for (const values of randomArrays(41)) {
      const { steps } = run(values);
      const passes = Math.max(0, values.length - 1);
      expect(count(steps, 'start-check')).toBe(passes + 1);
      expect(count(steps, 'index-check')).toBe(
        count(steps, 'compare') + passes,
      );
      expect(count(steps, 'moved')).toBe(passes);
      expect(count(steps, 'new-smallest')).toBeLessThanOrEqual(
        count(steps, 'compare'),
      );
    }
  });

  it('skips the swap when the smallest is already in place', () => {
    const { steps } = run([1, 2]);
    const moved = steps.find((s) => labelOf(s) === 'moved')!;
    expect(moved.message).toBe(
      'smallest !== start (0 !== 0): false, 1 is already in place',
    );
    expect(count(steps, 'swap')).toBe(0);
  });

  it('marks the sorted part, the compared pair and the new smallest', () => {
    const { steps } = run([5, 2, 4, 1, 3]);
    for (const step of steps.slice(0, -1)) {
      const start = pointer(step, 'start');
      const label = labelOf(step);
      if (start === undefined) continue;
      step.states.slice(0, start).forEach((s) => expect(s).toBe('visited'));
      if (label === 'compare') {
        expect(step.states[pointer(step, 'index')!]).toBe('comparing');
        expect(step.states[pointer(step, 'smallest')!]).toBe('comparing');
      }
      if (label === 'new-smallest') {
        expect(pointer(step, 'smallest')).toBe(pointer(step, 'index'));
        expect(step.states[pointer(step, 'smallest')!]).toBe('active');
      }
    }
  });

  it('shows smallest only inside a pass, and index only while scanning', () => {
    const { steps } = run([2, 1, 3]);
    for (const step of steps) {
      const label = labelOf(step);
      if (label === 'start-check' || label === 'start-update')
        expect(pointer(step, 'smallest')).toBeUndefined();
      if (label === 'moved' || label === 'swap')
        expect(pointer(step, 'index')).toBeUndefined();
    }
  });

  it('shows the call on the stack until done', () => {
    const { steps } = run([2, 1]);
    expect(steps[0].calls.map(callSignature)).toEqual([
      'selectionSort(array=[2, 1])',
    ]);
    expect(steps.at(-1)!.calls).toEqual([]);
  });
});
