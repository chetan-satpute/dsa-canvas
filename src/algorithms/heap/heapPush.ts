import { parentOf } from '../../structures/Heap';
import { type Call, defineCode, type LabelOf, list } from '../shared';
import {
  type HeapMarks,
  type HeapPointer,
  type HeapStep,
  heapStep,
} from './heapStep';

/**
 * Pushing onto a min-heap as the page shows it: add the value at the end,
 * then sift it up, swapping with its parent while the parent is bigger.
 */
const LINES = [
  ['', 'function push(heap, value) {'],
  ['push', '  heap.push(value);'],
  ['', ''],
  ['', '  let index = heap.length - 1;'],
  ['', '  let parentIndex = Math.floor('],
  ['', '    (index - 1) / 2,'],
  ['', '  );'],
  ['', ''],
  ['loop', '  while ('],
  ['loop', '    index > 0 &&'],
  ['loop', '    heap[parentIndex] > heap[index]'],
  ['loop', '  ) {'],
  ['swap', '    [heap[parentIndex], heap[index]] = ['],
  ['swap', '      heap[index],'],
  ['swap', '      heap[parentIndex],'],
  ['swap', '    ];'],
  ['', '    index = parentIndex;'],
  ['', '    parentIndex = Math.floor((index - 1) / 2);'],
  ['', '  }'],
  ['', '}'],
] as const;

const CODE = defineCode(LINES);

/** The code, one string per line. */
export const PUSH_CODE = CODE.code;

/** A line a push step can point at. */
export type PushLine = LabelOf<typeof LINES>;

export const pushLineOf = CODE.lineOf;
export const pushLinesOf = CODE.linesOf;

/**
 * Steps through pushing `value` onto a copy of `heap` (an array in heap
 * order). Each step is a snapshot. Returns the heap's array once it's done.
 */
export function* heapPushSteps(
  heap: readonly number[],
  value: number,
): Generator<HeapStep, number[]> {
  const array = [...heap];
  const calls = (): Call[] => [
    {
      name: 'push',
      args: [
        { name: 'heap', value: array },
        { name: 'value', value },
      ],
    },
  ];
  const step = (line: PushLine | null, message: string, marks: HeapMarks) =>
    heapStep(CODE, line, message, array, marks, line ? calls() : []);

  array.push(value);
  let index = array.length - 1;
  let parentIndex = parentOf(index);
  yield step('push', `Add ${value} at the end, at index ${index}`, {
    states: [[index, 'active']],
    focus: [index],
  });

  const pointers = (): HeapPointer[] => [
    { name: 'index', index },
    { name: 'parentIndex', index: parentIndex },
  ];
  for (;;) {
    const hasParent = index > 0;
    const first = `index > 0 (${index} > 0)`;
    if (!hasParent) {
      yield step('loop', `${first}: false`, {
        states: [[index, 'active']],
        pointers: pointers(),
        focus: [index],
      });
      break;
    }
    const parentValue = array[parentIndex];
    const go = parentValue > array[index];
    yield step(
      'loop',
      `${first} and heap[parentIndex] > heap[index] (${parentValue} > ${array[index]}): ${go}`,
      {
        states: [
          [parentIndex, 'comparing'],
          [index, 'comparing'],
        ],
        pointers: pointers(),
        focus: [parentIndex, index],
      },
    );
    if (!go) break;

    [array[parentIndex], array[index]] = [array[index], array[parentIndex]];
    yield step(
      'swap',
      `${value} is smaller than its parent ${parentValue}: swap them`,
      {
        states: [
          [parentIndex, 'active'],
          [index, 'active'],
        ],
        pointers: pointers(),
        focus: [parentIndex, index],
      },
    );
    index = parentIndex;
    parentIndex = parentOf(index);
  }

  yield step(
    null,
    `Done: ${value} is in place at index ${index}: ${list(array)}`,
    { states: [[index, 'active']] },
  );
  return [...array];
}
