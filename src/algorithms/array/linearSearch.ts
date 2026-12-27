import type { NodeState } from '../../canvas/style/nodes';
import { compareValues } from '../../structures/ArrayStructure';
import type { Value } from '../../structures/scene';
import { type Call, defineCode, show } from '../shared';
import { type ArrayStep, arrayStep, check, type Pointer } from './steps';

const LINES = [
  ['', 'function linearSearch(array, target) {'],
  ['', '  for ('],
  ['init', '    let index = 0;'],
  ['check', '    index < array.length;'],
  ['update', '    index++'],
  ['', '  ) {'],
  ['compare', '    if (array[index] === target) {'],
  ['found', '      return index;'],
  ['', '    }'],
  ['', '  }'],
  ['', ''],
  ['missing', '  return -1;'],
  ['', '}'],
] as const;

/** Linear search's code, and lookups from line labels to line numbers. */
export const LINEAR_SEARCH = defineCode(LINES);

/**
 * Steps through linear search for `target` in a copy of `values`: each
 * index in turn, comparing its value with the target. Cells already
 * checked are `visited`, the one being compared `comparing`, a match
 * `active`.
 *
 * Returns the index found, or -1.
 */
export function* linearSearchSteps(
  values: readonly Value[],
  target: Value,
): Generator<ArrayStep, number> {
  const array = [...values];
  const size = array.length;
  const { linesOf } = LINEAR_SEARCH;
  const calls: Call[] = [
    {
      name: 'linearSearch',
      args: [
        { name: 'array', value: array },
        { name: 'target', value: target },
      ],
    },
  ];

  /** Cells before `index` checked; `index` itself in `state`, if any. */
  const statesAt = (index: number, state?: NodeState) =>
    array.map((_, k): NodeState =>
      k < index ? 'visited' : k === index && state ? state : 'default',
    );
  const at = (index: number): Pointer[] => [{ name: 'index', index }];

  yield arrayStep({
    lines: linesOf('init'),
    message: 'Start at index 0',
    values: array,
    pointers: at(0),
    calls,
  });

  let found = -1;
  for (let index = 0; ; index++) {
    if (index > 0) {
      yield arrayStep({
        lines: linesOf('update'),
        message: `Move on to index ${index}`,
        values: array,
        states: statesAt(index),
        pointers: at(index),
        calls,
      });
    }
    const inside = index < size;
    yield arrayStep({
      lines: linesOf('check'),
      message: check('index < array.length', `${index} < ${size}`, inside),
      values: array,
      states: statesAt(index),
      pointers: at(index),
      calls,
    });
    if (!inside) break;

    const match = compareValues(array[index], target) === 0;
    yield arrayStep({
      lines: linesOf('compare'),
      message: check(
        'array[index] === target',
        `${show(array[index])} === ${show(target)}`,
        match,
      ),
      values: array,
      states: statesAt(index, 'comparing'),
      pointers: at(index),
      calls,
    });
    if (match) {
      found = index;
      yield arrayStep({
        lines: linesOf('found'),
        message: `Found ${show(target)}: return ${index}`,
        values: array,
        states: statesAt(index, 'active'),
        pointers: at(index),
        calls,
      });
      break;
    }
  }

  if (found === -1) {
    yield arrayStep({
      lines: linesOf('missing'),
      message: `${show(target)} isn't in the array: return -1`,
      values: array,
      states: statesAt(size),
      calls,
    });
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
