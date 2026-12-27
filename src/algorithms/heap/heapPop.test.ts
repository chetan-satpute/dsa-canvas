import { describe, expect, it } from 'vitest';

import { Heap } from '../../structures/Heap';
import { callSignature } from '../shared';
import {
  heapPopSteps,
  POP_CODE,
  type PopLine,
  popLineOf,
  popLinesOf,
} from './heapPop';
import type { HeapStep } from './heapStep';
import { collect, isHeap, randomHeaps } from './testing';

const run = (heap: readonly number[]) => collect(heapPopSteps(heap));

const count = (steps: HeapStep[], label: PopLine) =>
  steps.filter((s) => s.line === popLineOf(label)).length;

const nonEmpty = () => randomHeaps(60, 9).filter((heap) => heap.length > 0);

const popped = (heap: readonly number[]) => {
  const expected = new Heap(heap);
  const smallest = expected.pop();
  return { smallest, heap: expected.values() };
};

describe('pop code', () => {
  it('labels the lines steps point at', () => {
    expect(POP_CODE[popLineOf('save') - 1]).toContain('heap[0]');
    expect(POP_CODE[popLineOf('move') - 1]).toContain('heap[0] = last');
    expect(popLinesOf('pick').map((n) => POP_CODE[n - 1].trim())).toEqual([
      'if (',
      'rightChild < heap.length &&',
      'heap[rightChild] < heap[leftChild]',
      ') {',
    ]);
    expect(popLinesOf('swap')).toHaveLength(4);
  });
});

describe('heapPopSteps', () => {
  it.each([
    [[4]],
    [[1, 2]],
    [[1, 3, 2]],
    [[1, 5, 5, 6, 7]],
    [[1, 2, 3, 4, 5, 6, 7]],
    [[2, 2, 2, 2]],
  ])('pops %j as Heap.pop does', (heap) => {
    const { steps, result } = run(heap);
    expect(result).toEqual(popped(heap));
    if (heap.length > 1) expect(steps.at(-1)!.values).toEqual(result.heap);
  });

  it('matches Heap.pop on random heaps, keeping heap order', () => {
    for (const heap of nonEmpty()) {
      const { result } = run(heap);
      expect(result).toEqual(popped(heap));
      expect(isHeap(result.heap)).toBe(true);
    }
  });

  it('refuses an empty heap', () => {
    expect(() => heapPopSteps([]).next()).toThrow(RangeError);
  });

  it("doesn't change the heap it was given", () => {
    const heap = [1, 3, 2];
    run(heap);
    expect(heap).toEqual([1, 3, 2]);
  });

  it('keeps earlier steps as they were (snapshots)', () => {
    const { steps } = run([1, 3, 2]);
    expect(steps[0]).toMatchObject({
      values: [1, 3, 2],
      states: ['active', 'default', 'default'],
    });
    expect(steps[0].calls[0].args[0].value).toEqual([1, 3, 2]);
  });

  it('points every step at a line of code, then ends on none', () => {
    for (const heap of nonEmpty()) {
      const { steps } = run(heap);
      for (const step of steps.slice(0, -1)) {
        expect(step.lines.length).toBeGreaterThan(0);
        expect(step.lines).toContain(step.line);
        for (const line of step.lines)
          expect(POP_CODE[line - 1]?.trim()).toBeTruthy();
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

  it('keeps one state per drawn value and pointers on drawn values', () => {
    for (const heap of nonEmpty()) {
      for (const step of run(heap).steps) {
        expect(step.states).toHaveLength(step.values.length);
        for (const { index } of step.pointers) {
          expect(index).toBeGreaterThanOrEqual(0);
          expect(index).toBeLessThan(step.values.length);
        }
        for (const k of step.focus) expect(k).toBeLessThan(step.values.length);
      }
    }
  });

  it('draws the last value past the end until it moves to the root', () => {
    const { steps } = run([1, 3, 2, 5]);
    const take = steps.find((s) => s.line === popLineOf('take-last'))!;
    expect(take.values).toEqual([1, 3, 2, 5]);
    expect(take.states[3]).toBe('removed');
    expect(take.calls[0].args[0].value).toEqual([1, 3, 2]);
    const move = steps.find((s) => s.line === popLineOf('move'))!;
    expect(move.values).toEqual([5, 3, 2]);
    expect(move.states).toEqual(['active', 'default', 'default']);
  });

  it('pops the only value, drawing it removed to the end', () => {
    const { steps, result } = run([4]);
    expect(result).toEqual({ smallest: 4, heap: [] });
    expect(steps.map((s) => s.line)).toEqual([
      popLineOf('save'),
      popLineOf('take-last'),
      popLineOf('empty-check'),
      popLineOf('return-early'),
      null,
    ]);
    expect(steps[2].message).toBe('heap.length === 0 (0 === 0): true');
    for (const step of steps.slice(1)) {
      expect(step.values).toEqual([4]);
      expect(step.states).toEqual(['removed']);
    }
  });

  it('sifts down to the smaller child, swapping while it is smaller', () => {
    const { steps } = run([1, 3, 2, 5, 4, 6]);
    // 6 moves to the root, swaps with 2, then has no children.
    const swaps = steps.filter((s) => s.line === popLineOf('swap'));
    expect(swaps.map((s) => s.values)).toEqual([[2, 3, 6, 5, 4]]);
    expect(count(steps, 'take-right')).toBe(1);
    for (const step of swaps) {
      const active = step.states.flatMap((s, k) => (s === 'active' ? [k] : []));
      expect(active).toEqual([0, 2]);
    }
  });

  it('runs to a leaf when the value is bigger than all below it', () => {
    const { steps, result } = run([1, 2, 3, 4, 5, 6, 7]);
    // 7 moves to the root, swaps with 2, then with 4, landing on a leaf.
    expect(count(steps, 'swap')).toBe(2);
    expect(count(steps, 'stop')).toBe(0);
    expect(result.heap).toEqual([2, 4, 3, 7, 5, 6]);
  });

  it('stops when the value is no bigger than its smaller child', () => {
    const { steps, result } = run([1, 2, 3, 9, 8, 5]);
    // 5 moves to the root, swaps with 2, then its children 9 and 8 are
    // both bigger.
    expect(count(steps, 'swap')).toBe(1);
    expect(count(steps, 'stop')).toBe(1);
    const stop = steps.find((s) => s.line === popLineOf('stop'))!;
    expect(stop.message).toBe('5 is no bigger than its children: stop');
    expect(stop.states[1]).toBe('active');
    expect(steps[steps.indexOf(stop) + 1].line).toBe(popLineOf('return'));
    expect(result.heap).toEqual([2, 5, 3, 9, 8]);
  });

  it('marks the children compared and names them in pointers', () => {
    for (const heap of nonEmpty()) {
      for (const step of run(heap).steps) {
        if (step.line !== popLineOf('pick')) continue;
        const at = (name: string) =>
          step.pointers.find((p) => p.name === name)?.index;
        const index = at('index')!;
        expect(at('leftChild')).toBe(2 * index + 1);
        expect(at('smallestChild')).toBe(2 * index + 1);
        const right = at('rightChild');
        if (right === undefined) {
          expect(step.message).toMatch(/^rightChild < heap.length .*: false$/);
          expect(step.states).not.toContain('comparing');
        } else {
          expect(right).toBe(2 * index + 2);
          expect(step.states[right]).toBe('comparing');
          expect(step.states[right - 1]).toBe('comparing');
        }
      }
    }
  });
});

describe('pop condition checks', () => {
  it('checks the loop before each round, and the last round ends it', () => {
    for (const heap of nonEmpty().filter((h) => h.length > 1)) {
      const { steps } = run(heap);
      expect(count(steps, 'loop')).toBe(count(steps, 'swap') + 1);
      expect(count(steps, 'pick')).toBe(count(steps, 'stop-check'));
      expect(count(steps, 'stop-check')).toBe(
        count(steps, 'swap') + count(steps, 'stop'),
      );
      expect(count(steps, 'stop')).toBeLessThanOrEqual(1);
      // The loop ends on a false check or on a stop, never both.
      const loops = steps.filter((s) => s.line === popLineOf('loop'));
      const endedByCheck = /: false$/.test(loops.at(-1)!.message);
      expect(endedByCheck).toBe(count(steps, 'stop') === 0);
      expect(count(steps, 'empty-check')).toBe(1);
      expect(count(steps, 'return')).toBe(1);
    }
  });

  it('assigns smallestChild only when the right child is smaller', () => {
    for (const heap of nonEmpty()) {
      const { steps } = run(heap);
      const picks = steps.filter((s) => s.line === popLineOf('pick'));
      const trues = picks.filter((s) => /: true$/.test(s.message)).length;
      expect(count(steps, 'take-right')).toBe(trues);
    }
  });

  it('says whether each check is true or false', () => {
    const { steps } = run([1, 3, 2, 5, 4, 6]);
    for (const label of ['empty-check', 'loop', 'pick', 'stop-check'] as const)
      for (const step of steps.filter((s) => s.line === popLineOf(label)))
        expect(step.message).toMatch(/: (true|false)$/);
    expect(steps.find((s) => s.line === popLineOf('stop-check'))!.message).toBe(
      'heap[smallestChild] >= heap[index] (2 >= 6): false',
    );
  });
});

describe('pop call stack', () => {
  it('shows pop with the heap as it is now, and no calls once done', () => {
    const { steps } = run([1, 3, 2]);
    expect(steps.map((s) => s.calls.map(callSignature))).toEqual([
      ['pop(heap=[1, 3, 2])'],
      ['pop(heap=[1, 3])'],
      ['pop(heap=[1, 3])'],
      ['pop(heap=[2, 3])'],
      ['pop(heap=[2, 3])'],
      ['pop(heap=[2, 3])'],
      ['pop(heap=[2, 3])'],
      ['pop(heap=[2, 3])'],
      ['pop(heap=[2, 3])'],
      [],
    ]);
  });
});
