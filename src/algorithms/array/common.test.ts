import { describe, expect, it } from 'vitest';

import { compareValues } from '../../structures/ArrayStructure';
import type { Value } from '../../structures/scene';
import { callSignature } from '../shared';
import { BINARY_SEARCH, binarySearchSteps } from './binarySearch';
import { BUBBLE_SORT, bubbleSortSteps } from './bubbleSort';
import { INSERTION_SORT, insertionSortSteps } from './insertionSort';
import { LINEAR_SEARCH, linearSearchSteps } from './linearSearch';
import { QUICK_SORT, quickSortSteps } from './quickSort';
import { SELECTION_SORT, selectionSortSteps } from './selectionSort';
import type { ArrayStep } from './steps';
import { ascending, collect, randomArrays } from './testing';

type Entry = {
  id: string;
  /** The function the code defines first, and the run calls. */
  name: string;
  code: readonly string[];
  kind: 'sort' | 'search';
  steps: (values: readonly Value[], target: number) => Generator<ArrayStep>;
  /** Lines of every `if`, `while` and `for` condition. */
  checks: number[];
};

const ENTRIES: Entry[] = [
  {
    id: 'linear-search',
    name: 'linearSearch',
    code: LINEAR_SEARCH.code,
    kind: 'search',
    steps: linearSearchSteps,
    checks: [
      LINEAR_SEARCH.linesOf('check'),
      LINEAR_SEARCH.linesOf('compare'),
    ].flat(),
  },
  {
    id: 'binary-search',
    name: 'binarySearch',
    code: BINARY_SEARCH.code,
    kind: 'search',
    // Binary search needs sorted values.
    steps: (values, target) =>
      binarySearchSteps([...values].sort(compareValues), target),
    checks: (['loop', 'equal', 'less'] as const).flatMap(BINARY_SEARCH.linesOf),
  },
  {
    id: 'bubble-sort',
    name: 'bubbleSort',
    code: BUBBLE_SORT.code,
    kind: 'sort',
    steps: bubbleSortSteps,
    checks: (['end-check', 'index-check', 'compare', 'stop'] as const).flatMap(
      BUBBLE_SORT.linesOf,
    ),
  },
  {
    id: 'selection-sort',
    name: 'selectionSort',
    code: SELECTION_SORT.code,
    kind: 'sort',
    steps: selectionSortSteps,
    checks: (
      ['start-check', 'index-check', 'compare', 'moved'] as const
    ).flatMap(SELECTION_SORT.linesOf),
  },
  {
    id: 'insertion-sort',
    name: 'insertionSort',
    code: INSERTION_SORT.code,
    kind: 'sort',
    steps: insertionSortSteps,
    checks: (['index-check', 'shift-check'] as const).flatMap(
      INSERTION_SORT.linesOf,
    ),
  },
  {
    id: 'quick-sort',
    name: 'quickSort',
    code: QUICK_SORT.code,
    kind: 'sort',
    steps: quickSortSteps,
    checks: (['base', 'index-check', 'compare'] as const).flatMap(
      QUICK_SORT.linesOf,
    ),
  },
];

const EDGE_CASES: Value[][] = [
  [],
  [5],
  [2, 1],
  [1, 2],
  [3, 3, 3],
  [5, 4, 3, 2, 1],
  [1, 2, 3, 4, 5, 6],
  [4, null, 2, null, 1],
];

const inputs = (): Value[][] => [...EDGE_CASES, ...randomArrays()];

/** The step snapshots of a run, each copied the moment it was made. */
function copiedAsMade(entry: Entry, values: readonly Value[], target = 2) {
  const live: ArrayStep[] = [];
  const copies: ArrayStep[] = [];
  for (const step of entry.steps(values, target)) {
    live.push(step);
    copies.push(structuredClone(step));
  }
  return { live, copies };
}

describe.each(ENTRIES)('$id', (entry) => {
  const all = (values: readonly Value[], target = 2) =>
    collect(entry.steps(values, target));

  it('points every step at real, non-blank code, then ends on none', () => {
    for (const values of inputs()) {
      const { steps } = all(values);
      for (const step of steps.slice(0, -1)) {
        expect(step.lines.length).toBeGreaterThan(0);
        for (const line of step.lines) {
          expect(line).toBeGreaterThanOrEqual(1);
          expect(entry.code[line - 1]?.trim(), `line ${line}`).toBeTruthy();
        }
        expect(step.last).toBe(false);
      }
      expect(steps.at(-1)).toMatchObject({
        lines: [],
        last: true,
        calls: [],
        held: null,
        message: expect.stringMatching(/^Done: /),
      });
    }
  });

  it('explains every step', () => {
    for (const values of inputs())
      for (const step of all(values).steps) expect(step.message).not.toBe('');
  });

  it('narrates each condition check as true or false', () => {
    for (const values of inputs()) {
      for (const step of all(values).steps) {
        if (step.lines.some((line) => entry.checks.includes(line)))
          expect(step.message, step.message).toMatch(
            /^\S.* \(.*\): (true|false)/,
          );
      }
    }
  });

  it('keeps earlier steps as they were (snapshots)', () => {
    for (const values of inputs()) {
      const { live, copies } = copiedAsMade(entry, values);
      expect(live).toEqual(copies);
    }
  });

  it("doesn't change the values it was given", () => {
    const values = [3, 1, 2];
    all(values);
    expect(values).toEqual([3, 1, 2]);
  });

  it('is lazy: nothing runs until asked', () => {
    const iterator = entry.steps([2, 1], 1);
    const first = iterator.next();
    expect(first.done).toBe(false);
    expect(first.value.calls).toHaveLength(1);
  });

  it('keeps states, pointers and held values on cells that exist', () => {
    for (const values of inputs()) {
      for (const step of all(values).steps) {
        expect(step.states).toHaveLength(step.values.length);
        for (const { index } of step.pointers) {
          expect(index).toBeGreaterThanOrEqual(0);
          expect(index).toBeLessThan(step.values.length);
        }
        if (step.held) {
          expect(step.held.column).toBeGreaterThanOrEqual(0);
          expect(step.held.column).toBeLessThan(step.values.length);
        }
      }
    }
  });

  it('names pointers as the code does', () => {
    const code = entry.code.join('\n');
    for (const values of inputs()) {
      for (const step of all(values).steps) {
        for (const { name } of step.pointers)
          expect(code).toMatch(new RegExp(`\\b${name}\\b`));
        if (step.held) expect(code).toContain(`const ${step.held.name} =`);
      }
    }
  });

  it('starts inside its function, which shows the array as it is now', () => {
    for (const values of inputs()) {
      const { steps } = all(values);
      expect(steps[0].calls[0].name).toBe(entry.name);
      for (const step of steps.slice(0, -1)) {
        expect(step.calls[0].name).toBe(entry.name);
        expect(step.calls[0].args[0]).toEqual({
          name: 'array',
          value: step.values,
        });
      }
    }
  });

  if (entry.kind === 'sort') {
    it('sorts edge cases and random arrays, duplicates included', () => {
      for (const values of inputs()) {
        const { steps, result } = all(values);
        const sorted = [...values].sort(compareValues);
        expect(result).toEqual(sorted);
        expect(steps.at(-1)!.values).toEqual(sorted);
      }
    });

    it('puts missing values last', () => {
      expect(all([3, null, 1, null, 2]).result).toEqual([1, 2, 3, null, null]);
    });

    it('ends with every value in place', () => {
      for (const values of inputs()) {
        const last = all(values).steps.at(-1)!;
        expect(last.states.every((s) => s === 'visited')).toBe(true);
      }
    });

    it('only ever rearranges the values', () => {
      for (const values of randomArrays(3)) {
        for (const step of all(values).steps) {
          const now = [...(step.values as number[])];
          // Insertion sort's held value belongs in the gap it left, until
          // it's put back (then it's drawn dashed).
          const { held } = step;
          if (entry.id === 'insertion-sort' && held && held.state !== 'empty')
            now[held.column] = held.value as number;
          expect(ascending(now)).toEqual(ascending(values));
        }
      }
    });
  } else {
    it('finds the target, or returns -1 when it is missing', () => {
      for (const values of randomArrays(11)) {
        const searched =
          entry.id === 'binary-search' ? ascending(values) : values;
        for (const target of [-4, 0, 2, 6, 9]) {
          const { steps, result } = all(values, target);
          if (searched.includes(target)) {
            expect(searched[result as number]).toBe(target);
            expect(steps.at(-1)!.message).toBe(
              `Done: found ${target} at index ${result}`,
            );
            expect(steps.at(-1)!.states[result as number]).toBe('active');
          } else {
            expect(result).toBe(-1);
            expect(steps.at(-1)!.message).toBe(
              `Done: ${target} isn't in the array`,
            );
          }
        }
      }
    });

    it('changes no value on the way', () => {
      for (const values of randomArrays(5)) {
        const { steps } = all(values, 1);
        for (const step of steps) expect(step.values).toEqual(steps[0].values);
      }
    });

    it('never finds a missing value', () => {
      expect(all([1, null, null], 5).result).toBe(-1);
    });
  }

  it('signs every call with its current arguments', () => {
    const [step] = all([2, 1]).steps;
    expect(callSignature(step.calls[0])).toMatch(
      new RegExp(`^${entry.name}\\(array=\\[`),
    );
  });
});
