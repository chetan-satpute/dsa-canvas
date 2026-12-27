import type { NodeState } from '../../canvas/style/nodes';
import { compareValues } from '../../structures/ArrayStructure';
import type { Value } from '../../structures/scene';
import { type Call, defineCode, show } from '../shared';
import { type ArrayStep, arrayStep, check, type Pointer } from './steps';

const LINES = [
  ['', 'function binarySearch(array, target) {'],
  ['low', '  let low = 0;'],
  ['high', '  let high = array.length - 1;'],
  ['', ''],
  ['loop', '  while (low <= high) {'],
  ['middle', '    const middle ='],
  ['middle', '      Math.floor((low + high) / 2);'],
  ['', ''],
  ['equal', '    if (array[middle] === target) {'],
  ['found', '      return middle;'],
  ['', '    }'],
  ['', ''],
  ['less', '    if (array[middle] < target) {'],
  ['go-right', '      low = middle + 1;'],
  ['', '    } else {'],
  ['go-left', '      high = middle - 1;'],
  ['', '    }'],
  ['', '  }'],
  ['', ''],
  ['missing', '  return -1;'],
  ['', '}'],
] as const;

/** Binary search's code, and lookups from line labels to line numbers. */
export const BINARY_SEARCH = defineCode(LINES);

/** Whether `values` are in ascending order (missing values last). */
export function isSorted(values: readonly Value[]): boolean {
  return values.every(
    (value, k) => k === 0 || compareValues(values[k - 1], value) <= 0,
  );
}

/**
 * Steps through binary search for `target` in a copy of `values`, which
 * must be sorted ascending (see compareValues). Cells outside the live
 * `low…high` range are drawn `empty`: they can't hold the target. The
 * middle cell is `comparing` while compared, `active` once found.
 *
 * Returns the index found, or -1.
 */
export function* binarySearchSteps(
  values: readonly Value[],
  target: Value,
): Generator<ArrayStep, number> {
  const array = [...values];
  const size = array.length;
  const { linesOf } = BINARY_SEARCH;
  const calls: Call[] = [
    {
      name: 'binarySearch',
      args: [
        { name: 'array', value: array },
        { name: 'target', value: target },
      ],
    },
  ];

  let low = 0;
  let high = size - 1;
  let middle: number | null = null;

  /** Outside low…high dashed; the middle cell in `state`, if given. */
  const statesNow = (state?: NodeState) =>
    array.map((_, k): NodeState =>
      k === middle && state ? state : k < low || k > high ? 'empty' : 'default',
    );
  const pointersNow = (withHigh = true): Pointer[] => [
    { name: 'low', index: low },
    ...(middle === null ? [] : [{ name: 'middle', index: middle }]),
    ...(withHigh ? [{ name: 'high', index: high }] : []),
  ];
  const step = (
    label: Parameters<typeof linesOf>[0],
    message: string,
    state?: NodeState,
  ) =>
    arrayStep({
      lines: linesOf(label),
      message,
      values: array,
      states: statesNow(state),
      pointers: pointersNow(),
      calls,
    });

  yield arrayStep({
    lines: linesOf('low'),
    message: 'low starts at the first index, 0',
    values: array,
    pointers: pointersNow(false),
    calls,
  });
  yield step('high', `high starts at the last index, ${high}`);

  let found = -1;
  for (;;) {
    middle = null;
    const going = low <= high;
    yield step(
      'loop',
      check('low <= high', `${low} <= ${high}`, going) +
        (going ? '' : ', nothing left to search'),
    );
    if (!going) break;

    middle = Math.floor((low + high) / 2);
    yield step('middle', `The middle of ${low} to ${high} is ${middle}`);

    const order = compareValues(array[middle], target);
    const shown = show(array[middle]);
    yield step(
      'equal',
      check(
        'array[middle] === target',
        `${shown} === ${show(target)}`,
        order === 0,
      ),
      'comparing',
    );
    if (order === 0) {
      found = middle;
      yield step('found', `Found ${show(target)}: return ${middle}`, 'active');
      break;
    }

    yield step(
      'less',
      check('array[middle] < target', `${shown} < ${show(target)}`, order < 0),
      'comparing',
    );
    if (order < 0) {
      low = middle + 1;
      yield step('go-right', `The target is to the right: low is now ${low}`);
    } else {
      high = middle - 1;
      yield step('go-left', `The target is to the left: high is now ${high}`);
    }
  }

  if (found === -1) {
    yield step('missing', `${show(target)} isn't in the array: return -1`);
  }

  yield arrayStep({
    lines: [],
    message:
      found === -1
        ? `Done: ${show(target)} isn't in the array`
        : `Done: found ${show(target)} at index ${found}`,
    values: array,
    states: array.map((_, k): NodeState =>
      found === -1 ? 'missed' : k === found ? 'active' : 'default',
    ),
    last: true,
  });
  return found;
}
