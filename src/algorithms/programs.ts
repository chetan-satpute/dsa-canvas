import { ArrayStructure } from '../structures/ArrayStructure';
import type { StructureKind } from '../structures/catalog';
import { ARRAY_PROGRAMS } from './array';
import { BST_PROGRAMS } from './bst';
import { HEAP_PROGRAMS } from './heap';
import { LIST_PROGRAMS } from './list';
import {
  callSignature,
  MERGE_SORT_CODE,
  type MergeSortStep,
  mergeSortSteps,
} from './mergeSort';
import { renderMergeSortStep } from './mergeSortScene';
import {
  type AlgorithmProgram,
  type AlgorithmRun,
  type RunStep,
  startRun,
  stepsRun,
} from './run';

export type {
  AlgorithmProgram,
  AlgorithmRun,
  FinishResult,
  RunStep,
  StartResult,
} from './run';

/**
 * Every algorithm that's been built, by structure kind and algorithm id
 * (ids repeat across kinds, like `search`).
 */
export const PROGRAMS: Partial<
  Record<StructureKind, Readonly<Record<string, AlgorithmProgram>>>
> = {
  array: {
    ...ARRAY_PROGRAMS,
    'merge-sort': {
      summary:
        'Copies each half of the array into a new array, sorts both the same way, then merges them back into the array.',
      code: MERGE_SORT_CODE,
      inputs: 'No inputs needed: it sorts the array as it is.',
      start: (structure) =>
        startRun(() => startMergeSort(structure as ArrayStructure)),
    },
  },
  list: LIST_PROGRAMS,
  bst: BST_PROGRAMS,
  heap: HEAP_PROGRAMS,
};

/** The program for `kind`'s algorithm `id`, or null if it isn't built. */
export function programFor(
  kind: StructureKind,
  id: string,
): AlgorithmProgram | null {
  return PROGRAMS[kind]?.[id] ?? null;
}

/** Merge sort on `array`'s values; finishing sorts the array. */
function startMergeSort(array: ArrayStructure): AlgorithmRun {
  if (!(array instanceof ArrayStructure))
    throw new TypeError('Merge sort runs on arrays');
  const values = Array.from({ length: array.size }, (_, i) => array.get(i));
  return stepsRun(
    mergeSortSteps(values),
    (step: MergeSortStep): RunStep => ({
      lines: step.lines,
      message: step.message,
      last: step.line === null,
      calls: step.calls.map(callSignature),
      picture: () => renderMergeSortStep(step, array.origin, array.capacity),
    }),
    (last) => {
      array.setValues(last.arrays[0].values);
    },
  );
}
