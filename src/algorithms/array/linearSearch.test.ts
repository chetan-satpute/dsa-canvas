import { describe, expect, it } from 'vitest';

import type { Value } from '../../structures/scene';
import { callSignature } from '../shared';
import { LINEAR_SEARCH, linearSearchSteps } from './linearSearch';
import { collect, labeller, randomArrays } from './testing';

const { code, lineOf, linesOf } = LINEAR_SEARCH;
const labelOf = labeller(lineOf, [
  'init',
  'check',
  'update',
  'compare',
  'found',
  'missing',
] as const);

const run = (values: readonly Value[], target: number) =>
  collect(linearSearchSteps(values, target));
const count = (values: readonly Value[], target: number, label: string) =>
  run(values, target).steps.filter((s) => labelOf(s) === label).length;

describe('LINEAR_SEARCH', () => {
  it('labels the lines steps point at', () => {
    expect(code[lineOf('check') - 1]).toContain('index < array.length');
    expect(code[lineOf('compare') - 1]).toContain('array[index] === target');
    expect(code[lineOf('missing') - 1]).toContain('return -1');
    expect(linesOf('init')).toEqual([lineOf('init')]);
  });
});

describe('linearSearchSteps', () => {
  it('walks to the target, step by step', () => {
    const { steps, result } = run([4, 7, 1], 7);
    expect(result).toBe(1);
    expect(steps.map(labelOf)).toEqual([
      'init',
      'check',
      'compare',
      'update',
      'check',
      'compare',
      'found',
      null,
    ]);
    expect(steps.map((s) => s.message)).toEqual([
      'Start at index 0',
      'index < array.length (0 < 3): true',
      'array[index] === target (4 === 7): false',
      'Move on to index 1',
      'index < array.length (1 < 3): true',
      'array[index] === target (7 === 7): true',
      'Found 7: return 1',
      'Done: found 7 at index 1',
    ]);
  });

  it('checks every value, then the loop once more, when the target is missing', () => {
    const { steps, result } = run([4, 7], 9);
    expect(result).toBe(-1);
    expect(steps.map(labelOf)).toEqual([
      'init',
      'check',
      'compare',
      'update',
      'check',
      'compare',
      'update',
      'check',
      'missing',
      null,
    ]);
    expect(steps.at(-3)!.message).toBe('index < array.length (2 < 2): false');
  });

  it('returns the first match among duplicates', () => {
    expect(run([3, 5, 5, 5], 5).result).toBe(1);
    for (const values of randomArrays(13)) {
      for (const target of [-2, 0, 3])
        expect(run(values, target).result).toBe(values.indexOf(target));
    }
  });

  it('handles an empty array', () => {
    const { steps, result } = run([], 1);
    expect(result).toBe(-1);
    expect(steps.map(labelOf)).toEqual(['init', 'check', 'missing', null]);
    expect(steps[0].pointers).toEqual([]);
  });

  it('counts the condition checks: one per value looked at, plus the last', () => {
    for (const values of randomArrays(17)) {
      for (const target of [1, 50]) {
        const found = values.indexOf(target);
        const looked = found === -1 ? values.length : found + 1;
        expect(count(values, target, 'compare')).toBe(looked);
        expect(count(values, target, 'check')).toBe(
          found === -1 ? looked + 1 : looked,
        );
        expect(count(values, target, 'update')).toBe(
          count(values, target, 'check') - 1,
        );
      }
    }
  });

  it('marks checked cells visited and the one compared comparing', () => {
    const { steps } = run([4, 7, 1, 9], 1);
    const compares = steps.filter((s) => labelOf(s) === 'compare');
    compares.forEach((step, index) => {
      expect(step.pointers).toEqual([{ name: 'index', index }]);
      expect(step.states).toEqual(
        step.values.map((_, k) =>
          k < index ? 'visited' : k === index ? 'comparing' : 'default',
        ),
      );
    });
    const found = steps.find((s) => labelOf(s) === 'found')!;
    expect(found.states[2]).toBe('active');
  });

  it('drops the index pointer once it runs past the end', () => {
    const { steps } = run([4], 9);
    const lastCheck = steps.filter((s) => labelOf(s) === 'check').at(-1)!;
    expect(lastCheck.pointers).toEqual([]);
    expect(lastCheck.states).toEqual(['visited']);
  });

  it('shows the call on the stack until done', () => {
    const { steps } = run([4, null], 4);
    expect(steps[0].calls.map(callSignature)).toEqual([
      'linearSearch(array=[4, -], target=4)',
    ]);
    expect(steps.at(-1)!.calls).toEqual([]);
  });
  it.each([
    [[4, 7, 1], 9],
    [[5], 2],
    [[1, null, 3], 2],
  ] as [Value[], number][])(
    'turns every cell red on the last step when %j has no %d',
    (values, target) => {
      const last = run(values, target).steps.at(-1)!;
      expect(last.last).toBe(true);
      expect(last.states).toEqual(values.map(() => 'missed'));
    },
  );

  it('leaves no cell red when the target is found', () => {
    const { steps } = run([4, 7, 1], 7);
    expect(steps.flatMap((s) => s.states)).not.toContain('missed');
  });
});
