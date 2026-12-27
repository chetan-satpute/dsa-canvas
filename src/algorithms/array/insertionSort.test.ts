import { describe, expect, it } from 'vitest';

import type { Value } from '../../structures/scene';
import { callSignature } from '../shared';
import { INSERTION_SORT, insertionSortSteps } from './insertionSort';
import type { ArrayStep } from './steps';
import { collect, inversions, labeller, randomArrays } from './testing';

const { code, lineOf, linesOf } = INSERTION_SORT;
const labelOf = labeller(lineOf, [
  'index-init',
  'index-check',
  'index-update',
  'hold',
  'previous',
  'shift-check',
  'shift',
  'place',
] as const);

const run = (values: readonly Value[]) => collect(insertionSortSteps(values));
const count = (steps: ArrayStep[], label: string) =>
  steps.filter((s) => labelOf(s) === label).length;
const pointer = (step: ArrayStep, name: string) =>
  step.pointers.find((p) => p.name === name)?.index;

describe('INSERTION_SORT', () => {
  it('labels the lines steps point at', () => {
    expect(code[lineOf('hold') - 1]).toContain('const current = array[index]');
    expect(code[lineOf('place') - 1]).toContain(
      'array[previous + 1] = current',
    );
  });

  it('shades the whole four-line while condition on a check', () => {
    expect(linesOf('shift-check').map((n) => code[n - 1].trim())).toEqual([
      'while (',
      'previous >= 0 &&',
      'array[previous] > current',
      ') {',
    ]);
  });
});

describe('insertionSortSteps', () => {
  it('steps through a small sort', () => {
    const { steps } = run([3, 1]);
    expect(steps.map(labelOf)).toEqual([
      'index-init',
      'index-check',
      'hold',
      'previous',
      'shift-check',
      'shift',
      'shift-check',
      'place',
      'index-update',
      'index-check',
      null,
    ]);
    expect(steps.map((s) => s.message)).toEqual([
      'index starts at 1: one value alone is sorted',
      'index < array.length (1 < 2): true',
      'Hold 1 in current, leaving a gap at index 1',
      'previous starts just before it, at 0',
      'previous >= 0 (0 >= 0) and array[previous] > current (3 > 1): true',
      'Shift 3 right, to index 1',
      'previous >= 0 (-1 >= 0): false',
      'Put 1 in the gap, at index 0',
      'Move on to index 2',
      'index < array.length (2 < 2): false',
      'Done: [1, 3] is sorted',
    ]);
  });

  it('shifts once per pair out of order', () => {
    for (const values of randomArrays(43))
      expect(count(run(values).steps, 'shift')).toBe(inversions(values));
  });

  it('counts the condition checks', () => {
    for (const values of randomArrays(47)) {
      const { steps } = run(values);
      const placed = Math.max(0, values.length - 1);
      expect(count(steps, 'index-check')).toBe(placed + 1);
      expect(count(steps, 'hold')).toBe(placed);
      expect(count(steps, 'place')).toBe(placed);
      // Each while loop checks once per shift, and once to end.
      expect(count(steps, 'shift-check')).toBe(count(steps, 'shift') + placed);
    }
  });

  it('stops at && once previous runs off the front, as JavaScript does', () => {
    const { steps } = run([2, 1]);
    const checks = steps.filter((s) => labelOf(s) === 'shift-check');
    expect(checks.at(-1)!.message).toBe('previous >= 0 (-1 >= 0): false');
    expect(checks.at(-1)!.states).not.toContain('comparing');
  });

  it('holds current in its own cell below the gap, from hold to place', () => {
    const { steps } = run([4, 2, 5, 1]);
    let holding = false;
    for (const step of steps) {
      const label = labelOf(step);
      if (label === 'hold') holding = true;
      if (holding) {
        expect(step.held, label!).not.toBeNull();
        const { name, column, value, state } = step.held!;
        expect(name).toBe('current');
        // The gap is just after previous (a shift has just moved it onto
        // previous, before previous-- runs), and dashed until it's filled.
        if (label === 'shift') expect(column).toBe(pointer(step, 'previous'));
        else if (label !== 'hold')
          expect(column).toBe((pointer(step, 'previous') ?? -1) + 1);
        if (label === 'place') {
          expect(state).toBe('empty');
          expect(step.values[column]).toBe(value);
          expect(step.states[column]).toBe('active');
        } else {
          expect(step.states[column]).toBe('empty');
        }
      } else {
        expect(step.held).toBeNull();
      }
      if (label === 'place') holding = false;
    }
  });

  it('compares the held value with array[previous]', () => {
    const { steps } = run([5, 3]);
    const check = steps.find(
      (s) => labelOf(s) === 'shift-check' && s.message.includes('current'),
    )!;
    expect(check.held!.state).toBe('comparing');
    expect(check.states[0]).toBe('comparing');
  });

  it('marks the shifted cell active and the sorted part visited', () => {
    const { steps } = run([5, 4, 3]);
    for (const step of steps.filter((s) => labelOf(s) === 'shift')) {
      const previous = pointer(step, 'previous')!;
      expect(step.states[previous + 1]).toBe('active');
      // The value just copied right leaves a gap behind it.
      expect(step.states[previous]).toBe('empty');
      expect(step.held!.column).toBe(previous);
    }
    for (const step of steps.filter((s) => labelOf(s) === 'index-check')) {
      const index = pointer(step, 'index') ?? step.values.length;
      step.states.forEach((state, k) =>
        expect(state).toBe(
          k < index || index === step.values.length ? 'visited' : 'default',
        ),
      );
    }
  });

  it('handles empty and single-value arrays without moving anything', () => {
    for (const values of [[], [7]]) {
      const { steps } = run(values);
      expect(steps.map(labelOf)).toEqual(['index-init', 'index-check', null]);
    }
  });

  it('shows the call on the stack until done', () => {
    const { steps } = run([2, 1]);
    expect(steps[0].calls.map(callSignature)).toEqual([
      'insertionSort(array=[2, 1])',
    ]);
    const shift = steps.find((s) => labelOf(s) === 'shift')!;
    expect(shift.calls.map(callSignature)).toEqual([
      'insertionSort(array=[2, 2])',
    ]);
    expect(steps.at(-1)!.calls).toEqual([]);
  });
});
