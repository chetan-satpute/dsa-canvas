import type { NodeState } from '../../canvas/style/nodes';
import { compareValues } from '../../structures/ArrayStructure';
import type { Value } from '../../structures/scene';
import { type Call, defineCode, list, show } from '../shared';
import { type ArrayStep, arrayStep, check, type Pointer } from './steps';

const LINES = [
  ['', 'function bubbleSort(array) {'],
  ['', '  for ('],
  ['end-init', '    let end = array.length - 1;'],
  ['end-check', '    end > 0;'],
  ['end-update', '    end--'],
  ['', '  ) {'],
  ['', '    let swapped = false;'],
  ['', ''],
  ['', '    for ('],
  ['index-init', '      let index = 0;'],
  ['index-check', '      index < end;'],
  ['index-update', '      index++'],
  ['', '    ) {'],
  ['', '      const next = index + 1;'],
  ['compare', '      if (array[index] > array[next]) {'],
  ['swap', '        [array[index], array[next]] ='],
  ['swap', '          [array[next], array[index]];'],
  ['', '        swapped = true;'],
  ['', '      }'],
  ['', '    }'],
  ['', ''],
  ['stop', '    if (!swapped) return;'],
  ['', '  }'],
  ['', '}'],
] as const;

/** Bubble sort's code, and lookups from line labels to line numbers. */
export const BUBBLE_SORT = defineCode(LINES);

type Label = Parameters<typeof BUBBLE_SORT.linesOf>[0];

/**
 * Steps through bubble sort on a copy of `values`: each pass swaps
 * neighbours that are out of order, carrying the largest value left to
 * `end`, and the sort stops early after a pass with no swaps. Cells past
 * `end` are in place (`visited`). Missing values sort last.
 *
 * Returns the sorted values.
 */
export function* bubbleSortSteps(
  values: readonly Value[],
): Generator<ArrayStep, Value[]> {
  const array = [...values];
  const size = array.length;
  const calls: Call[] = [
    { name: 'bubbleSort', args: [{ name: 'array', value: array }] },
  ];

  let end = size - 1;
  let index: number | null = null;
  /** Whether the whole array is in place: all `visited`. */
  let sorted = false;

  const step = (
    label: Label,
    message: string,
    marked: NodeState | null = null,
  ): ArrayStep => {
    const states = array.map((_, k): NodeState =>
      sorted || k > end ? 'visited' : 'default',
    );
    const pointers: Pointer[] = [{ name: 'end', index: end }];
    if (index !== null) {
      pointers.unshift({ name: 'index', index });
      if (marked) {
        pointers.splice(1, 0, { name: 'next', index: index + 1 });
        states[index] = marked;
        states[index + 1] = marked;
      }
    }
    return arrayStep({
      lines: BUBBLE_SORT.linesOf(label),
      message,
      values: array,
      states,
      pointers,
      calls,
    });
  };

  yield step('end-init', `end starts at the last index, ${end}`);
  for (;;) {
    const going = end > 0;
    if (!going) sorted = true;
    yield step(
      'end-check',
      check('end > 0', `${end} > 0`, going) +
        (going ? '' : ', so every value is in place'),
    );
    if (!going) break;

    let swapped = false;
    index = 0;
    yield step('index-init', 'Start a pass at index 0');
    for (;;) {
      const inside = index < end;
      yield step(
        'index-check',
        check('index < end', `${index} < ${end}`, inside),
      );
      if (!inside) break;

      const left = array[index];
      const right = array[index + 1];
      const swap = compareValues(left, right) > 0;
      yield step(
        'compare',
        check(
          'array[index] > array[next]',
          `${show(left)} > ${show(right)}`,
          swap,
        ),
        'comparing',
      );
      if (swap) {
        array[index] = right;
        array[index + 1] = left;
        swapped = true;
        yield step('swap', `Swap ${show(left)} and ${show(right)}`, 'active');
      }

      index++;
      yield step('index-update', `Move on to index ${index}`);
    }
    index = null;

    if (!swapped) sorted = true;
    yield step(
      'stop',
      check('!swapped', `!${swapped}`, !swapped) +
        (swapped ? '' : ', no swaps this pass, so stop: it is sorted'),
    );
    if (!swapped) break;

    end--;
    yield step(
      'end-update',
      `${show(array[end + 1])} is in place: end moves back to ${end}`,
    );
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
