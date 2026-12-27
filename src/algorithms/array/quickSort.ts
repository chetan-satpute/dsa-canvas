import type { NodeState } from '../../canvas/style/nodes';
import { compareValues } from '../../structures/ArrayStructure';
import type { Value } from '../../structures/scene';
import { type Call, defineCode, list, show } from '../shared';
import {
  type ArrayStep,
  arrayStep,
  check,
  type Held,
  type Pointer,
} from './steps';

const LINES = [
  ['', 'function quickSort('],
  ['', '  array,'],
  ['', '  low = 0,'],
  ['', '  high = array.length - 1,'],
  ['', ') {'],
  ['base', '  if (low >= high) return;'],
  ['', ''],
  ['partition', '  const pivotIndex ='],
  ['partition', '    partition(array, low, high);'],
  ['sort-left', '  quickSort(array, low, pivotIndex - 1);'],
  ['sort-right', '  quickSort(array, pivotIndex + 1, high);'],
  ['', '}'],
  ['', ''],
  ['', 'function partition(array, low, high) {'],
  ['pivot', '  const pivot = array[high];'],
  ['', '  // Smaller values go before boundary.'],
  ['boundary', '  let boundary = low;'],
  ['', ''],
  ['', '  for ('],
  ['index-init', '    let index = low;'],
  ['index-check', '    index < high;'],
  ['index-update', '    index++'],
  ['', '  ) {'],
  ['compare', '    if (array[index] < pivot) {'],
  ['swap', '      [array[boundary], array[index]] ='],
  ['swap', '        [array[index], array[boundary]];'],
  ['', '      boundary++;'],
  ['', '    }'],
  ['', '  }'],
  ['', ''],
  ['place', '  [array[boundary], array[high]] ='],
  ['place', '    [array[high], array[boundary]];'],
  ['return', '  return boundary;'],
  ['', '}'],
] as const;

/** Quick sort's code, and lookups from line labels to line numbers. */
export const QUICK_SORT = defineCode(LINES);

type Label = Parameters<typeof QUICK_SORT.linesOf>[0];

/** A quickSort call in progress, and how far it has got. */
type Frame = {
  low: number;
  high: number;
  /** Set once partition has returned. */
  pivotIndex: number | null;
  /** The next recursive call to make, then 'done'. */
  next: 'left' | 'right' | 'done';
};

/** Where a partition has got to. */
type Partition = {
  pivot: Value | null;
  boundary: number | null;
  index: number | null;
};

/**
 * Steps through quick sort on a copy of `values`: recursive and in place,
 * with Lomuto's partition (the last value of each range is the pivot).
 * Cells outside the live `low…high` range are dashed (`empty`), values in
 * their final place `visited`. The pivot, once copied into its variable,
 * is drawn as its own cell under the cell it came from. Missing values
 * sort last.
 *
 * Returns the sorted values.
 */
export function* quickSortSteps(
  values: readonly Value[],
): Generator<ArrayStep, Value[]> {
  const array = [...values];
  const size = array.length;
  const placed = new Set<number>();
  // The quickSort calls in progress, outermost first. The recursion lives
  // here rather than in nested generators, so a deep one (a sorted array
  // recurses once per value) can't overflow the stack.
  const frames: Frame[] = [];
  let partition: Partition | null = null;

  const callsNow = (): Call[] => {
    const calls: Call[] = frames.map(({ low, high }) => ({
      name: 'quickSort',
      args: [
        { name: 'array', value: array },
        { name: 'low', value: low },
        { name: 'high', value: high },
      ],
    }));
    if (partition) calls.push({ ...calls.at(-1)!, name: 'partition' });
    return calls;
  };

  const step = (
    label: Label,
    message: string,
    marks: [number, NodeState][] = [],
    pivotState: NodeState = 'default',
  ): ArrayStep => {
    const top = frames.at(-1)!;
    const { low, high } = top;
    const states = array.map((_, k): NodeState =>
      placed.has(k) ? 'visited' : k < low || k > high ? 'empty' : 'default',
    );
    for (const [k, state] of marks) states[k] = state;
    const pointers: Pointer[] = [{ name: 'low', index: low }];
    if (partition?.boundary != null)
      pointers.push({ name: 'boundary', index: partition.boundary });
    if (partition?.index != null)
      pointers.push({ name: 'index', index: partition.index });
    pointers.push({ name: 'high', index: high });
    const held: Held | null =
      partition && partition.pivot !== null
        ? {
            name: 'pivot',
            value: partition.pivot,
            column: high,
            state: pivotState,
          }
        : null;
    return arrayStep({
      lines: QUICK_SORT.linesOf(label),
      message,
      values: array,
      states,
      pointers,
      held,
      calls: callsNow(),
    });
  };

  /** Starts a quickSort call, from `called` (none for the first). */
  function* enter(
    low: number,
    high: number,
    called: Label | null,
  ): Generator<ArrayStep> {
    frames.push({ low, high, pivotIndex: null, next: 'left' });
    if (called) {
      yield step(
        called,
        low <= high
          ? `Sort indexes ${low} to ${high}`
          : `Sort the empty range ${low} to ${high}`,
      );
    }
    const small = low >= high;
    if (low === high) placed.add(low);
    yield step(
      'base',
      check('low >= high', `${low} >= ${high}`, small) +
        (small
          ? low === high
            ? ', one value is already in place'
            : ', nothing to sort'
          : ', so partition'),
    );
    if (small) {
      frames.pop();
      return;
    }
    yield* partitionSteps(frames.at(-1)!);
  }

  function* partitionSteps(frame: Frame): Generator<ArrayStep> {
    const { low, high } = frame;
    // What the drawing shows, kept in step with the variables below.
    const shown: Partition = { pivot: null, boundary: null, index: null };
    partition = shown;
    yield step(
      'partition',
      `Partition indexes ${low} to ${high} around a pivot`,
    );

    const pivot = array[high];
    shown.pivot = pivot;
    yield step(
      'pivot',
      `The pivot is the last value, ${show(pivot)}`,
      [],
      'active',
    );
    let boundary = low;
    shown.boundary = boundary;
    yield step('boundary', `boundary starts at low, ${low}`);

    let index = low;
    shown.index = index;
    yield step('index-init', `index starts at low, ${low}`);
    for (;;) {
      const inside = index < high;
      yield step(
        'index-check',
        check('index < high', `${index} < ${high}`, inside),
      );
      if (!inside) break;

      const smaller = compareValues(array[index], pivot) < 0;
      yield step(
        'compare',
        check(
          'array[index] < pivot',
          `${show(array[index])} < ${show(pivot)}`,
          smaller,
        ),
        [[index, 'comparing']],
        'comparing',
      );
      if (smaller) {
        const moving = array[index];
        array[index] = array[boundary];
        array[boundary] = moving;
        yield step(
          'swap',
          boundary === index
            ? `${show(moving)} is already before boundary: it swaps with itself`
            : `Swap ${show(moving)} back to index ${boundary}`,
          [
            [boundary, 'active'],
            [index, 'active'],
          ],
        );
        boundary++;
        shown.boundary = boundary;
      }

      index++;
      shown.index = index;
      yield step('index-update', `Move on to index ${index}`);
    }
    shown.index = null;

    array[high] = array[boundary];
    array[boundary] = pivot;
    yield step(
      'place',
      `Swap the pivot ${show(pivot)} into index ${boundary}`,
      [
        [boundary, 'active'],
        [high, 'active'],
      ],
    );
    placed.add(boundary);
    yield step('return', `${show(pivot)} is in place: return ${boundary}`, [
      [boundary, 'active'],
    ]);
    partition = null;
    frame.pivotIndex = boundary;
  }

  yield* enter(0, size - 1, null);
  while (frames.length > 0) {
    const frame = frames.at(-1)!;
    const pivotIndex = frame.pivotIndex!;
    if (frame.next === 'left') {
      frame.next = 'right';
      yield* enter(frame.low, pivotIndex - 1, 'sort-left');
    } else if (frame.next === 'right') {
      frame.next = 'done';
      yield* enter(pivotIndex + 1, frame.high, 'sort-right');
    } else {
      frames.pop();
    }
  }

  yield arrayStep({
    lines: [],
    message: `Done: ${list(array)} is sorted`,
    values: array,
    states: array.map(() => 'visited'),
    last: true,
  });
  return [...array];
}
