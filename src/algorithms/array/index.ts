import { ArrayStructure } from '../../structures/ArrayStructure';
import type { OperationField } from '../../structures/capabilities';
import { parseValue } from '../../structures/operations';
import type { Value } from '../../structures/scene';
import type { Structure } from '../../structures/Structure';
import {
  type AlgorithmProgram,
  type AlgorithmRun,
  type RunStep,
  startRun,
  stepsRun,
} from '../run';
import { callSignature } from '../shared';
import { renderArrayStep } from './arrayScene';
import { BINARY_SEARCH, binarySearchSteps, isSorted } from './binarySearch';
import { BUBBLE_SORT, bubbleSortSteps } from './bubbleSort';
import { INSERTION_SORT, insertionSortSteps } from './insertionSort';
import { LINEAR_SEARCH, linearSearchSteps } from './linearSearch';
import { QUICK_SORT, quickSortSteps } from './quickSort';
import { SELECTION_SORT, selectionSortSteps } from './selectionSort';
import type { ArrayStep } from './steps';

const TARGET: OperationField = {
  name: 'target',
  kind: 'value',
  label: 'Value to find',
};

const SORT_INPUTS = 'No inputs needed: it sorts the array as it is.';
const SEARCH_INPUTS = 'Enter the value to find.';

/** The structure as an array, or a TypeError: these only run on arrays. */
function asArray(structure: Structure<number>): ArrayStructure {
  if (!(structure instanceof ArrayStructure))
    throw new TypeError('Array algorithms run on arrays');
  return structure;
}

const valuesOf = (array: ArrayStructure): Value[] =>
  Array.from({ length: array.size }, (_, k) => array.get(k));

/**
 * A run over an array algorithm's steps, drawn where the array is now.
 * Finishing a sort sorts the array; a search changes nothing.
 */
function arrayRun(
  array: ArrayStructure,
  steps: Iterator<ArrayStep>,
  { sorts, heldRow = false }: { sorts: boolean; heldRow?: boolean },
): AlgorithmRun {
  return stepsRun(
    steps,
    (step): RunStep => ({
      lines: step.lines,
      message: step.message,
      last: step.last,
      calls: step.calls.map(callSignature),
      picture: () =>
        renderArrayStep(step, array.origin, array.capacity, { heldRow }),
    }),
    (last) => {
      if (sorts) array.setValues(last.values);
    },
  );
}

/** The value typed into the target field. */
const targetOf = (inputs: Readonly<Record<string, string>>): number =>
  parseValue(inputs.target ?? '', 'target');

/** Every array algorithm that's been built, by algorithm id. */
export const ARRAY_PROGRAMS: Record<string, AlgorithmProgram> = {
  'linear-search': {
    summary:
      'Checks each value in turn, from the first, until it finds the target or runs out of values.',
    code: LINEAR_SEARCH.code,
    inputs: SEARCH_INPUTS,
    fields: [TARGET],
    start: (structure, inputs) =>
      startRun(() => {
        const array = asArray(structure);
        const target = targetOf(inputs);
        return arrayRun(array, linearSearchSteps(valuesOf(array), target), {
          sorts: false,
        });
      }),
  },
  'binary-search': {
    summary:
      'Halves the range that could hold the target at every step, by comparing the target with the middle value. The array must be sorted.',
    code: BINARY_SEARCH.code,
    inputs: `${SEARCH_INPUTS} The array must be sorted.`,
    fields: [TARGET],
    start: (structure, inputs) =>
      startRun(() => {
        const array = asArray(structure);
        const target = targetOf(inputs);
        const values = valuesOf(array);
        if (!isSorted(values))
          throw new RangeError(
            'Binary search needs a sorted array: sort it first',
          );
        return arrayRun(array, binarySearchSteps(values, target), {
          sorts: false,
        });
      }),
  },
  'bubble-sort': {
    summary:
      'Swaps neighbours that are out of order, pass after pass, so the largest values bubble to the end. Stops after a pass with no swaps.',
    code: BUBBLE_SORT.code,
    inputs: SORT_INPUTS,
    start: (structure) =>
      startRun(() => {
        const array = asArray(structure);
        return arrayRun(array, bubbleSortSteps(valuesOf(array)), {
          sorts: true,
        });
      }),
  },
  'selection-sort': {
    summary:
      'Finds the smallest value not yet in place and swaps it to the front of the unsorted part, one position at a time.',
    code: SELECTION_SORT.code,
    inputs: SORT_INPUTS,
    start: (structure) =>
      startRun(() => {
        const array = asArray(structure);
        return arrayRun(array, selectionSortSteps(valuesOf(array)), {
          sorts: true,
        });
      }),
  },
  'insertion-sort': {
    summary:
      'Takes each value in turn and shifts the bigger values before it one place right, then drops it into the gap.',
    code: INSERTION_SORT.code,
    inputs: SORT_INPUTS,
    start: (structure) =>
      startRun(() => {
        const array = asArray(structure);
        return arrayRun(array, insertionSortSteps(valuesOf(array)), {
          sorts: true,
          heldRow: true,
        });
      }),
  },
  'quick-sort': {
    summary:
      'Puts the last value, the pivot, in its final place with smaller values before it, then sorts each side the same way.',
    code: QUICK_SORT.code,
    inputs: SORT_INPUTS,
    start: (structure) =>
      startRun(() => {
        const array = asArray(structure);
        return arrayRun(array, quickSortSteps(valuesOf(array)), {
          sorts: true,
          heldRow: true,
        });
      }),
  },
};
