import { type Call, defineCode, type LabelOf, list } from '../shared';
import {
  type HeapMarks,
  type HeapPointer,
  type HeapStep,
  heapStep,
} from './heapStep';

/**
 * Popping a min-heap as the page shows it: save the root, move the last
 * value to the root, then sift it down, swapping with its smaller child
 * while that child is smaller.
 */
const LINES = [
  ['', 'function pop(heap) {'],
  ['save', '  const smallest = heap[0];'],
  ['take-last', '  const last = heap.pop();'],
  ['', ''],
  ['empty-check', '  if (heap.length === 0) {'],
  ['return-early', '    return smallest;'],
  ['', '  }'],
  ['', ''],
  ['move', '  heap[0] = last;'],
  ['', '  let index = 0;'],
  ['', ''],
  ['loop', '  while (2 * index + 1 < heap.length) {'],
  ['', '    const leftChild = 2 * index + 1;'],
  ['', '    const rightChild = 2 * index + 2;'],
  ['', '    let smallestChild = leftChild;'],
  ['', ''],
  ['pick', '    if ('],
  ['pick', '      rightChild < heap.length &&'],
  ['pick', '      heap[rightChild] < heap[leftChild]'],
  ['pick', '    ) {'],
  ['take-right', '      smallestChild = rightChild;'],
  ['', '    }'],
  ['', ''],
  ['stop-check', '    if (heap[smallestChild] >= heap[index]) {'],
  ['stop', '      break;'],
  ['', '    }'],
  ['', ''],
  ['swap', '    [heap[index], heap[smallestChild]] = ['],
  ['swap', '      heap[smallestChild],'],
  ['swap', '      heap[index],'],
  ['swap', '    ];'],
  ['', '    index = smallestChild;'],
  ['', '  }'],
  ['', ''],
  ['return', '  return smallest;'],
  ['', '}'],
] as const;

const CODE = defineCode(LINES);

/** The code, one string per line. */
export const POP_CODE = CODE.code;

/** A line a pop step can point at. */
export type PopLine = LabelOf<typeof LINES>;

export const popLineOf = CODE.lineOf;
export const popLinesOf = CODE.linesOf;

/** What a pop run ends with. */
export type PopResult = { smallest: number; heap: number[] };

/**
 * Steps through popping the smallest value off a copy of `heap` (an array
 * in heap order, with at least one value). Each step is a snapshot. Until
 * it's moved to the root, the value taken off the end is still drawn past
 * the end, as `removed`; if it was the only value, it stays drawn that
 * way to the end, as the heap is about to go.
 */
export function* heapPopSteps(
  heap: readonly number[],
): Generator<HeapStep, PopResult> {
  if (heap.length === 0)
    throw new RangeError('The heap is empty: there is nothing to pop');
  const array = [...heap];
  const calls = (): Call[] => [
    { name: 'pop', args: [{ name: 'heap', value: array }] },
  ];
  // Drawn values: the heap, plus the value taken off the end while it's
  // still on its way to the root.
  let ghost: number | null = null;
  const step = (line: PopLine | null, message: string, marks: HeapMarks) => {
    const drawn = ghost === null ? array : [...array, ghost];
    const states = [
      ...(marks.states ?? []),
      ...(ghost === null ? [] : [[array.length, 'removed'] as const]),
    ];
    return heapStep(
      CODE,
      line,
      message,
      drawn,
      { ...marks, states },
      line ? calls() : [],
    );
  };

  const smallest = array[0];
  yield step('save', `Save the smallest value, ${smallest}, as smallest`, {
    states: [[0, 'active']],
    focus: [0],
  });

  const last = array.pop()!;
  ghost = last;
  const end = array.length;
  yield step('take-last', `Take the last value, ${last}, off the end`, {
    focus: [end],
  });

  const empty = array.length === 0;
  yield step(
    'empty-check',
    `heap.length === 0 (${array.length} === 0): ${empty}`,
    { focus: [end] },
  );
  if (empty) {
    yield step('return-early', `Return ${smallest}: the heap is now empty`, {});
    yield step(null, `Done: popped ${smallest}, leaving the heap empty`, {});
    return { smallest, heap: [] };
  }

  ghost = null;
  array[0] = last;
  yield step('move', `Move ${last} to the root`, {
    states: [[0, 'active']],
    focus: [0, end],
  });

  let index = 0;
  for (;;) {
    const leftChild = 2 * index + 1;
    const hasChild = leftChild < array.length;
    yield step(
      'loop',
      `2 * index + 1 < heap.length (${leftChild} < ${array.length}): ${hasChild}`,
      {
        states: [[index, 'active']],
        pointers: [{ name: 'index', index }],
        focus: [index, leftChild],
      },
    );
    if (!hasChild) break;

    const rightChild = 2 * index + 2;
    let smallestChild = leftChild;
    const pointers = (): HeapPointer[] => [
      { name: 'index', index },
      { name: 'leftChild', index: leftChild },
      { name: 'rightChild', index: rightChild },
      { name: 'smallestChild', index: smallestChild },
    ];
    const family = [index, leftChild, rightChild];

    const hasRight = rightChild < array.length;
    const rightCheck = `rightChild < heap.length (${rightChild} < ${array.length})`;
    const rightSmaller = hasRight && array[rightChild] < array[leftChild];
    yield step(
      'pick',
      hasRight
        ? `${rightCheck} and heap[rightChild] < heap[leftChild] (${array[rightChild]} < ${array[leftChild]}): ${rightSmaller}`
        : `${rightCheck}: false`,
      {
        states: hasRight
          ? [
              [leftChild, 'comparing'],
              [rightChild, 'comparing'],
            ]
          : [],
        pointers: pointers(),
        focus: family,
      },
    );
    if (rightSmaller) {
      smallestChild = rightChild;
      yield step(
        'take-right',
        `The right child, ${array[rightChild]}, is smaller: smallestChild is ${rightChild}`,
        {
          states: [[smallestChild, 'active']],
          pointers: pointers(),
          focus: family,
        },
      );
    }

    const stop = array[smallestChild] >= array[index];
    yield step(
      'stop-check',
      `heap[smallestChild] >= heap[index] (${array[smallestChild]} >= ${array[index]}): ${stop}`,
      {
        states: [
          [index, 'comparing'],
          [smallestChild, 'comparing'],
        ],
        pointers: pointers(),
        focus: family,
      },
    );
    if (stop) {
      yield step(
        'stop',
        `${array[index]} is no bigger than its children: stop`,
        {
          states: [[index, 'active']],
          pointers: pointers(),
          focus: family,
        },
      );
      break;
    }

    const moving = array[index];
    [array[index], array[smallestChild]] = [array[smallestChild], array[index]];
    yield step(
      'swap',
      `Swap ${moving} down with its smaller child ${array[index]}`,
      {
        states: [
          [index, 'active'],
          [smallestChild, 'active'],
        ],
        pointers: pointers(),
        focus: family,
      },
    );
    index = smallestChild;
  }

  yield step('return', `Return ${smallest}, the smallest value`, {});
  yield step(null, `Done: popped ${smallest}, leaving ${list(array)}`, {});
  return { smallest, heap: [...array] };
}
