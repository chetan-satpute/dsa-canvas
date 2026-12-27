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
  ['', 'function insertionSort(array) {'],
  ['', '  for ('],
  ['index-init', '    let index = 1;'],
  ['index-check', '    index < array.length;'],
  ['index-update', '    index++'],
  ['', '  ) {'],
  ['hold', '    const current = array[index];'],
  ['previous', '    let previous = index - 1;'],
  ['', ''],
  ['shift-check', '    while ('],
  ['shift-check', '      previous >= 0 &&'],
  ['shift-check', '      array[previous] > current'],
  ['shift-check', '    ) {'],
  ['shift', '      array[previous + 1] = array[previous];'],
  ['', '      previous--;'],
  ['', '    }'],
  ['', ''],
  ['place', '    array[previous + 1] = current;'],
  ['', '  }'],
  ['', '}'],
] as const;

/** Insertion sort's code, and lookups from line labels to line numbers. */
export const INSERTION_SORT = defineCode(LINES);

type Label = Parameters<typeof INSERTION_SORT.linesOf>[0];

/**
 * Steps through insertion sort on a copy of `values`: each value in turn
 * is held in `current` while bigger values before it shift one cell
 * right, then dropped into the gap. The held value is drawn as its own
 * cell below the gap it will fill; the gap itself (`previous + 1`) is
 * dashed, keeping its old value. The sorted part before `index` is
 * `visited`. Missing values sort last.
 *
 * Returns the sorted values.
 */
export function* insertionSortSteps(
  values: readonly Value[],
): Generator<ArrayStep, Value[]> {
  const array = [...values];
  const size = array.length;
  const calls: Call[] = [
    { name: 'insertionSort', args: [{ name: 'array', value: array }] },
  ];

  let index = 1;
  /** The held value, while it's in scope. */
  let current: { value: Value; state: NodeState } | null = null;
  let previous: number | null = null;
  /** Where the held value will go (just after previous), while held. */
  let gap: number | null = null;
  let sorted = false;

  const step = (
    label: Label,
    message: string,
    marks: [number, NodeState][] = [],
  ): ArrayStep => {
    const states = array.map((_, k): NodeState =>
      sorted || k < index || (current !== null && k <= index)
        ? 'visited'
        : 'default',
    );
    if (gap !== null) states[gap] = 'empty';
    for (const [k, state] of marks) states[k] = state;
    const pointers: Pointer[] = [{ name: 'index', index }];
    if (previous !== null) pointers.push({ name: 'previous', index: previous });
    const held: Held | null =
      current && gap !== null
        ? {
            name: 'current',
            value: current.value,
            column: gap,
            state: current.state,
          }
        : null;
    return arrayStep({
      lines: INSERTION_SORT.linesOf(label),
      message,
      values: array,
      states,
      pointers,
      held,
      calls,
    });
  };

  yield step('index-init', 'index starts at 1: one value alone is sorted');
  for (;;) {
    const going = index < size;
    if (!going) sorted = true;
    yield step(
      'index-check',
      check('index < array.length', `${index} < ${size}`, going),
    );
    if (!going) break;

    current = { value: array[index], state: 'active' };
    gap = index;
    yield step(
      'hold',
      `Hold ${show(current.value)} in current, leaving a gap at index ${index}`,
    );
    current.state = 'default';
    previous = index - 1;
    yield step('previous', `previous starts just before it, at ${previous}`);

    for (;;) {
      const before = previous >= 0;
      const bigger =
        before && compareValues(array[previous], current.value) > 0;
      if (before) current.state = 'comparing';
      yield step(
        'shift-check',
        before
          ? `previous >= 0 (${previous} >= 0) and ` +
              check(
                'array[previous] > current',
                `${show(array[previous])} > ${show(current.value)}`,
                bigger,
              )
          : check('previous >= 0', `${previous} >= 0`, false),
        before ? [[previous, 'comparing']] : [],
      );
      current.state = 'default';
      if (!bigger) break;

      array[previous + 1] = array[previous];
      gap = previous;
      yield step(
        'shift',
        `Shift ${show(array[previous])} right, to index ${previous + 1}`,
        [[previous + 1, 'active']],
      );
      previous--;
    }

    // The gap is always just after previous.
    array[previous + 1] = current.value;
    current.state = 'empty';
    yield step(
      'place',
      `Put ${show(current.value)} in the gap, at index ${previous + 1}`,
      [[previous + 1, 'active']],
    );
    current = null;
    previous = null;
    gap = null;

    index++;
    yield step('index-update', `Move on to index ${index}`);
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
