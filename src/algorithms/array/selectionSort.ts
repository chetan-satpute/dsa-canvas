import type { NodeState } from '../../canvas/style/nodes';
import { compareValues } from '../../structures/ArrayStructure';
import type { Value } from '../../structures/scene';
import { type Call, defineCode, list, show } from '../shared';
import { type ArrayStep, arrayStep, check, type Pointer } from './steps';

const LINES = [
  ['', 'function selectionSort(array) {'],
  ['', '  for ('],
  ['start-init', '    let start = 0;'],
  ['start-check', '    start < array.length - 1;'],
  ['start-update', '    start++'],
  ['', '  ) {'],
  ['smallest', '    let smallest = start;'],
  ['', ''],
  ['', '    for ('],
  ['index-init', '      let index = start + 1;'],
  ['index-check', '      index < array.length;'],
  ['index-update', '      index++'],
  ['', '    ) {'],
  ['compare', '      if (array[index] < array[smallest]) {'],
  ['new-smallest', '        smallest = index;'],
  ['', '      }'],
  ['', '    }'],
  ['', ''],
  ['moved', '    if (smallest !== start) {'],
  ['swap', '      [array[start], array[smallest]] ='],
  ['swap', '        [array[smallest], array[start]];'],
  ['', '    }'],
  ['', '  }'],
  ['', '}'],
] as const;

/** Selection sort's code, and lookups from line labels to line numbers. */
export const SELECTION_SORT = defineCode(LINES);

type Label = Parameters<typeof SELECTION_SORT.linesOf>[0];

/**
 * Steps through selection sort on a copy of `values`: for each `start`,
 * find the smallest value from there on and swap it into place. Cells
 * before `start` are in place (`visited`). Missing values sort last.
 *
 * Returns the sorted values.
 */
export function* selectionSortSteps(
  values: readonly Value[],
): Generator<ArrayStep, Value[]> {
  const array = [...values];
  const size = array.length;
  const calls: Call[] = [
    { name: 'selectionSort', args: [{ name: 'array', value: array }] },
  ];

  let start = 0;
  let smallest: number | null = null;
  let index: number | null = null;
  let sorted = false;

  const step = (
    label: Label,
    message: string,
    marks: [number, NodeState][] = [],
  ): ArrayStep => {
    const states = array.map((_, k): NodeState =>
      sorted || k < start ? 'visited' : 'default',
    );
    for (const [k, state] of marks) states[k] = state;
    const pointers: Pointer[] = [{ name: 'start', index: start }];
    if (smallest !== null) pointers.push({ name: 'smallest', index: smallest });
    if (index !== null) pointers.push({ name: 'index', index });
    return arrayStep({
      lines: SELECTION_SORT.linesOf(label),
      message,
      values: array,
      states,
      pointers,
      calls,
    });
  };

  yield step('start-init', 'start begins at index 0');
  for (;;) {
    const going = start < size - 1;
    if (!going) sorted = true;
    yield step(
      'start-check',
      check('start < array.length - 1', `${start} < ${size - 1}`, going) +
        (going ? '' : ', so every value is in place'),
    );
    if (!going) break;

    smallest = start;
    yield step(
      'smallest',
      `The smallest so far is ${show(array[start])}, at index ${start}`,
    );

    index = start + 1;
    yield step('index-init', `Look for a smaller value from index ${index}`);
    for (;;) {
      const inside = index < size;
      yield step(
        'index-check',
        check('index < array.length', `${index} < ${size}`, inside),
      );
      if (!inside) break;

      const smaller = compareValues(array[index], array[smallest]) < 0;
      yield step(
        'compare',
        check(
          'array[index] < array[smallest]',
          `${show(array[index])} < ${show(array[smallest])}`,
          smaller,
        ),
        [
          [index, 'comparing'],
          [smallest, 'comparing'],
        ],
      );
      if (smaller) {
        smallest = index;
        yield step(
          'new-smallest',
          `${show(array[index])} is the smallest so far: smallest is now ${index}`,
          [[smallest, 'active']],
        );
      }

      index++;
      yield step('index-update', `Move on to index ${index}`);
    }
    index = null;

    const moved = smallest !== start;
    yield step(
      'moved',
      check('smallest !== start', `${smallest} !== ${start}`, moved) +
        (moved ? '' : `, ${show(array[start])} is already in place`),
    );
    if (moved) {
      const first = array[start];
      array[start] = array[smallest];
      array[smallest] = first;
      yield step(
        'swap',
        `Swap ${show(array[start])} into place at index ${start}`,
        [
          [start, 'active'],
          [smallest, 'active'],
        ],
      );
    }

    smallest = null;
    start++;
    yield step('start-update', `Move start on to index ${start}`);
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
