import { describe, expect, it } from 'vitest';

import type { Value } from '../../structures/scene';
import { callSignature } from '../shared';
import { BINARY_SEARCH, binarySearchSteps, isSorted } from './binarySearch';
import type { ArrayStep } from './steps';
import { ascending, collect, labeller, randomArrays } from './testing';

const { code, lineOf, linesOf } = BINARY_SEARCH;
const labelOf = labeller(lineOf, [
  'low',
  'high',
  'loop',
  'middle',
  'equal',
  'found',
  'less',
  'go-right',
  'go-left',
  'missing',
] as const);

const run = (values: readonly Value[], target: number) =>
  collect(binarySearchSteps(values, target));
const pointer = (step: ArrayStep, name: string) =>
  step.pointers.find((p) => p.name === name)?.index;

describe('isSorted', () => {
  it('accepts ascending values, duplicates and missing values last', () => {
    expect(isSorted([])).toBe(true);
    expect(isSorted([5])).toBe(true);
    expect(isSorted([1, 2, 2, 9])).toBe(true);
    expect(isSorted([1, 3, null, null])).toBe(true);
  });

  it('refuses anything out of order', () => {
    expect(isSorted([2, 1])).toBe(false);
    expect(isSorted([1, 3, 2, 4])).toBe(false);
    expect(isSorted([null, 1])).toBe(false);
  });
});

describe('BINARY_SEARCH', () => {
  it('labels the lines steps point at', () => {
    expect(code[lineOf('loop') - 1]).toContain('while (low <= high)');
    expect(code[lineOf('less') - 1]).toContain('array[middle] < target');
    expect(code[lineOf('go-left') - 1]).toContain('high = middle - 1');
  });

  it('shades both lines of the middle statement', () => {
    expect(linesOf('middle').map((n) => code[n - 1].trim())).toEqual([
      'const middle =',
      'Math.floor((low + high) / 2);',
    ]);
  });
});

describe('binarySearchSteps', () => {
  it('halves the range to the target, step by step', () => {
    const { steps, result } = run([1, 3, 5, 7, 9], 7);
    expect(result).toBe(3);
    expect(steps.map(labelOf)).toEqual([
      'low',
      'high',
      'loop',
      'middle',
      'equal',
      'less',
      'go-right',
      'loop',
      'middle',
      'equal',
      'found',
      null,
    ]);
    expect(steps.map((s) => s.message)).toEqual([
      'low starts at the first index, 0',
      'high starts at the last index, 4',
      'low <= high (0 <= 4): true',
      'The middle of 0 to 4 is 2',
      'array[middle] === target (5 === 7): false',
      'array[middle] < target (5 < 7): true',
      'The target is to the right: low is now 3',
      'low <= high (3 <= 4): true',
      'The middle of 3 to 4 is 3',
      'array[middle] === target (7 === 7): true',
      'Found 7: return 3',
      'Done: found 7 at index 3',
    ]);
  });

  it('ends the loop on a false check when the target is missing', () => {
    const { steps, result } = run([1, 3, 5], 0);
    expect(result).toBe(-1);
    const loops = steps.filter((s) => labelOf(s) === 'loop');
    expect(loops.at(-1)!.message).toBe(
      'low <= high (0 <= -1): false, nothing left to search',
    );
    expect(steps.at(-2)!.message).toBe("0 isn't in the array: return -1");
  });

  it('finds every value of sorted random arrays, and misses the rest', () => {
    for (const values of randomArrays(19).map(ascending)) {
      for (let target = -5; target <= 8; target++) {
        const { result } = run(values, target);
        if (values.includes(target)) expect(values[result]).toBe(target);
        else expect(result).toBe(-1);
      }
    }
  });

  it('searches past missing values, which sort last', () => {
    expect(run([1, 4, null, null], 4).result).toBe(1);
    expect(run([1, 4, null, null], 9).result).toBe(-1);
  });

  it('handles an empty array', () => {
    const { steps, result } = run([], 3);
    expect(result).toBe(-1);
    expect(steps.map(labelOf)).toEqual([
      'low',
      'high',
      'loop',
      'missing',
      null,
    ]);
  });

  it('counts the condition checks', () => {
    for (const values of randomArrays(23).map(ascending)) {
      for (const target of [-9, 0, 2, 9]) {
        const { steps, result } = run(values, target);
        const n = (label: string) =>
          steps.filter((s) => labelOf(s) === label).length;
        const found = result !== -1;
        expect(n('loop')).toBe(n('middle') + (found ? 0 : 1));
        expect(n('equal')).toBe(n('middle'));
        expect(n('less')).toBe(n('middle') - (found ? 1 : 0));
        expect(n('go-right') + n('go-left')).toBe(n('less'));
        // At most ⌊log2 n⌋ + 1 middles.
        expect(n('middle')).toBeLessThanOrEqual(
          Math.floor(Math.log2(Math.max(1, values.length))) + 1,
        );
      }
    }
  });

  it('dashes the cells outside low…high, and compares the middle', () => {
    const { steps } = run([1, 3, 5, 7, 9, 11, 13], 4);
    for (const step of steps.slice(1, -1)) {
      const label = labelOf(step);
      // A pointer off the array is past its end (low) or before it (high).
      const low = pointer(step, 'low') ?? step.values.length;
      const high = pointer(step, 'high') ?? -1;
      const middle = pointer(step, 'middle');
      step.states.forEach((state, k) => {
        if (k === middle && (label === 'equal' || label === 'less'))
          expect(state).toBe('comparing');
        else if (k < low || k > high)
          expect(state, `${label} ${k}`).toBe('empty');
        else expect(state).toBe('default');
      });
    }
  });

  it('shows low, middle and high above their cells, middle only in the loop body', () => {
    const { steps } = run([1, 3, 5], 5);
    expect(steps[0].pointers).toEqual([{ name: 'low', index: 0 }]);
    expect(steps[1].pointers).toEqual([
      { name: 'low', index: 0 },
      { name: 'high', index: 2 },
    ]);
    const middle = steps.find((s) => labelOf(s) === 'middle')!;
    expect(middle.pointers).toEqual([
      { name: 'low', index: 0 },
      { name: 'middle', index: 1 },
      { name: 'high', index: 2 },
    ]);
    for (const step of steps.filter((s) => labelOf(s) === 'loop'))
      expect(pointer(step, 'middle')).toBeUndefined();
  });

  it('marks the found cell active', () => {
    const { steps } = run([1, 3, 5], 1);
    const found = steps.find((s) => labelOf(s) === 'found')!;
    expect(found.states[0]).toBe('active');
    expect(steps.at(-1)!.states).toEqual(['active', 'default', 'default']);
  });

  it('shows the call on the stack until done', () => {
    const { steps } = run([1, 3], 3);
    for (const step of steps.slice(0, -1))
      expect(step.calls.map(callSignature)).toEqual([
        'binarySearch(array=[1, 3], target=3)',
      ]);
    expect(steps.at(-1)!.calls).toEqual([]);
  });
  it.each([
    [[1, 4, 7], 9],
    [[5], 2],
    [[1, 3, null], 2],
  ] as [Value[], number][])(
    'turns every cell red on the last step when %j has no %d',
    (values, target) => {
      const last = run(values, target).steps.at(-1)!;
      expect(last.last).toBe(true);
      expect(last.states).toEqual(values.map(() => 'missed'));
    },
  );

  it('leaves no cell red when the target is found', () => {
    const { steps } = run([1, 4, 7], 7);
    expect(steps.flatMap((s) => s.states)).not.toContain('missed');
  });
});
