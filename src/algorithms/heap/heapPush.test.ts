import { describe, expect, it } from 'vitest';

import { Heap } from '../../structures/Heap';
import { callSignature } from '../shared';
import {
  heapPushSteps,
  PUSH_CODE,
  type PushLine,
  pushLineOf,
  pushLinesOf,
} from './heapPush';
import type { HeapStep } from './heapStep';
import { collect, isHeap, randomHeaps, seeded } from './testing';

const run = (heap: readonly number[], value: number) =>
  collect(heapPushSteps(heap, value));

const count = (steps: HeapStep[], label: PushLine) =>
  steps.filter((s) => s.line === pushLineOf(label)).length;

/** Random heaps, each with a value to push. */
const cases = () => {
  const random = seeded(3);
  return randomHeaps().map(
    (heap) => [heap, Math.floor(random() * 25) - 12] as const,
  );
};

const pushed = (heap: readonly number[], value: number) => {
  const expected = new Heap(heap);
  expected.push(value);
  return expected.values();
};

describe('push code', () => {
  it('labels the lines steps point at', () => {
    expect(PUSH_CODE[pushLineOf('push') - 1]).toContain('heap.push(value)');
    expect(pushLinesOf('loop').map((n) => PUSH_CODE[n - 1].trim())).toEqual([
      'while (',
      'index > 0 &&',
      'heap[parentIndex] > heap[index]',
      ') {',
    ]);
    expect(pushLinesOf('swap')).toHaveLength(4);
  });
});

describe('heapPushSteps', () => {
  it.each([
    [[], 5],
    [[1], 0],
    [[1], 4],
    [[1, 3, 2], 1],
    [[1, 2, 3, 4, 5, 6, 7], -1],
    [[2, 2, 2], 2],
  ])('pushes onto %j the value %i, as Heap.push does', (heap, value) => {
    const { steps, result } = run(heap, value);
    expect(result).toEqual(pushed(heap, value));
    expect(steps.at(-1)!.values).toEqual(result);
  });

  it('matches Heap.push on random heaps, keeping heap order', () => {
    for (const [heap, value] of cases()) {
      const { result } = run(heap, value);
      expect(result).toEqual(pushed(heap, value));
      expect(isHeap(result)).toBe(true);
    }
  });

  it("doesn't change the heap it was given", () => {
    const heap = [1, 3, 2];
    run(heap, 0);
    expect(heap).toEqual([1, 3, 2]);
  });

  it('is lazy: nothing runs until asked', () => {
    const iterator = heapPushSteps([1, 2], 0);
    expect(iterator.next().value).toMatchObject({ line: pushLineOf('push') });
  });

  it('keeps earlier steps as they were (snapshots)', () => {
    const { steps } = run([1, 3, 2], 0);
    expect(steps[0].values).toEqual([1, 3, 2, 0]);
    expect(steps[0].states).toEqual([
      'default',
      'default',
      'default',
      'active',
    ]);
    expect(steps[0].calls[0].args[0].value).toEqual([1, 3, 2, 0]);
  });

  it('points every step at a line of code, then ends on none', () => {
    for (const [heap, value] of cases()) {
      const { steps } = run(heap, value);
      for (const step of steps.slice(0, -1)) {
        expect(step.lines.length).toBeGreaterThan(0);
        expect(step.lines).toContain(step.line);
        for (const line of step.lines)
          expect(PUSH_CODE[line - 1]?.trim()).toBeTruthy();
        expect(step.message).not.toBe('');
      }
      expect(steps.at(-1)).toMatchObject({
        line: null,
        lines: [],
        message: expect.stringMatching(/^Done/),
        calls: [],
      });
    }
  });

  it('adds the value at the end first', () => {
    const { steps } = run([1, 3], 2);
    expect(steps[0]).toMatchObject({
      values: [1, 3, 2],
      states: ['default', 'default', 'active'],
      focus: [2],
    });
  });

  it('keeps one state per drawn value and pointers on drawn values', () => {
    for (const [heap, value] of cases()) {
      for (const step of run(heap, value).steps) {
        expect(step.states).toHaveLength(step.values.length);
        for (const { index } of step.pointers) {
          expect(index).toBeGreaterThanOrEqual(0);
          expect(index).toBeLessThan(step.values.length);
        }
      }
    }
  });

  it('swaps the value up while its parent is bigger', () => {
    const { steps } = run([1, 3, 2, 5, 4], 0);
    const swaps = steps.filter((s) => s.line === pushLineOf('swap'));
    expect(swaps.map((s) => s.values)).toEqual([
      [1, 3, 0, 5, 4, 2],
      [0, 3, 1, 5, 4, 2],
    ]);
    for (const step of swaps) {
      const active = step.states.flatMap((s, k) => (s === 'active' ? [k] : []));
      expect(active).toHaveLength(2);
      expect(step.pointers.map((p) => p.index).sort()).toEqual(active);
    }
    expect(steps.at(-1)!.states[0]).toBe('active');
  });

  it('compares the value with its parent at each check', () => {
    const { steps } = run([1, 3, 2, 5, 4], 2);
    const checks = steps.filter((s) => s.line === pushLineOf('loop'));
    for (const step of checks) {
      const index = step.pointers.find((p) => p.name === 'index')!.index;
      const parent = step.pointers.find((p) => p.name === 'parentIndex');
      if (!parent) continue;
      expect(step.states[index]).toBe('comparing');
      expect(step.states[parent.index]).toBe('comparing');
      expect(parent.index).toBe(Math.floor((index - 1) / 2));
    }
  });
});

describe('push condition checks', () => {
  it('checks the loop before each swap, and once more to end it', () => {
    for (const [heap, value] of cases()) {
      const { steps } = run(heap, value);
      expect(count(steps, 'loop')).toBe(count(steps, 'swap') + 1);
      const loops = steps.filter((s) => s.line === pushLineOf('loop'));
      expect(loops.at(-1)!.message).toMatch(/: false$/);
      for (const step of loops.slice(0, -1))
        expect(step.message).toMatch(/: true$/);
    }
  });

  it('stops at index > 0 when the value reaches the root', () => {
    const { steps } = run([1, 2, 3], 0);
    const last = steps.filter((s) => s.line === pushLineOf('loop')).at(-1)!;
    expect(last.message).toBe('index > 0 (0 > 0): false');
    // No parent above the root: parentIndex is -1, so it isn't shown.
    expect(last.pointers).toEqual([{ name: 'index', index: 0 }]);
  });

  it('reads out both sides of && when the first is true', () => {
    const { steps } = run([1, 2, 3], 5);
    const check = steps.find((s) => s.line === pushLineOf('loop'))!;
    expect(check.message).toBe(
      'index > 0 (3 > 0) and heap[parentIndex] > heap[index] (2 > 5): false',
    );
  });
});

describe('push call stack', () => {
  it('shows push with the heap as it is now', () => {
    const { steps } = run([1, 3], 0);
    expect(callSignature(steps[0].calls[0])).toBe(
      'push(heap=[1, 3, 0], value=0)',
    );
    const swap = steps.find((s) => s.line === pushLineOf('swap'))!;
    expect(swap.calls.map(callSignature)).toEqual([
      'push(heap=[0, 3, 1], value=0)',
    ]);
    for (const step of steps.slice(0, -1)) expect(step.calls).toHaveLength(1);
  });
});
