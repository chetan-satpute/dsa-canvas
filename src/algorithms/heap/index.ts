import { Heap } from '../../structures/Heap';
import { parseValue } from '../../structures/operations';
import type { Structure } from '../../structures/Structure';
import {
  type AlgorithmProgram,
  type AlgorithmRun,
  type RunStep,
  startRun,
  stepsRun,
} from '../run';
import { callSignature } from '../shared';
import { heapPopSteps, POP_CODE } from './heapPop';
import { heapPushSteps, PUSH_CODE } from './heapPush';
import { renderHeapStep } from './heapScene';
import type { HeapStep } from './heapStep';

/** The heap's algorithms, by id. */
export const HEAP_PROGRAMS: Record<string, AlgorithmProgram> = {
  push: {
    summary:
      'Adds the value at the end of the heap, then swaps it with its parent while the parent is bigger.',
    code: PUSH_CODE,
    inputs: 'Enter the value to add.',
    fields: [{ name: 'value', kind: 'value', label: 'Value to add' }],
    start: (structure, inputs) =>
      startRun(() => startPush(asHeap(structure), inputs.value ?? '')),
  },
  pop: {
    summary:
      'Takes the smallest value from the root, moves the last value up there, then swaps it down with its smaller child.',
    code: POP_CODE,
    inputs: 'No inputs needed: it removes the smallest value.',
    start: (structure) => startRun(() => startPop(asHeap(structure))),
  },
};

function asHeap(structure: Structure<number>): Heap {
  if (!(structure instanceof Heap)) throw new TypeError('This runs on heaps');
  return structure;
}

/** A RunStep for one of a heap run's steps, drawn where the heap is now. */
const toRunStep =
  (heap: Heap) =>
  (step: HeapStep): RunStep => ({
    lines: step.lines,
    message: step.message,
    last: step.line === null,
    calls: step.calls.map(callSignature),
    picture: () => renderHeapStep(step, heap.origin),
  });

/** Pushing `text`'s value onto `heap`; finishing pushes it for real. */
function startPush(heap: Heap, text: string): AlgorithmRun {
  const value = parseValue(text, 'value');
  return stepsRun(heapPushSteps(heap.values(), value), toRunStep(heap), () => {
    heap.push(value);
  });
}

/**
 * Popping `heap`'s smallest value; finishing pops it for real, deleting
 * the heap if that was its last value.
 */
function startPop(heap: Heap): AlgorithmRun {
  if (heap.size === 0)
    throw new RangeError('The heap is empty: there is nothing to pop');
  return stepsRun(heapPopSteps(heap.values()), toRunStep(heap), () => {
    heap.pop();
    return { deleted: heap.size === 0 };
  });
}
