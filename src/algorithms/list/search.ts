import type { ListNodeSnapshot } from '../../structures/LinkedList';
import type { Value } from '../../structures/scene';
import { defineCode, type LabelOf, show } from '../shared';
import { ListModel, type ListStep } from './listStep';

const LINES = [
  ['', 'function search(list, target) {'],
  ['start', '  let current = list.head;'],
  ['', ''],
  ['loop', '  while (current !== null) {'],
  ['compare', '    if (current.value === target) {'],
  ['found', '      return current;'],
  ['', '    }'],
  ['advance', '    current = current.next;'],
  ['', '  }'],
  ['', ''],
  ['missing', '  return null;'],
  ['', '}'],
] as const;

const CODE = defineCode(LINES);

/** The code, one string per line. */
export const SEARCH_CODE = CODE.code;

/** A line a step can point at. */
export type SearchLine = LabelOf<typeof LINES>;

/** Every line labelled `label`, 1-based. */
export const searchLines = CODE.linesOf;

/**
 * Steps through a linear search for `target` in the list `nodes` (in list
 * order), walking a `current` pointer from the head. The path walked is
 * `visited`; the current node is `active` (`comparing` while its value is
 * checked). The last step says whether it was found.
 */
export function* searchSteps(
  nodes: readonly ListNodeSnapshot[],
  target: Value,
): Generator<ListStep> {
  const model = new ListModel(nodes, 'search', [
    { name: 'target', value: target },
  ]);
  const at = CODE.linesOf;
  let current = model.head;
  // The last node current was on, to keep in view once it's past the end.
  let last = current;

  model.point('current', current);
  if (current !== null) model.setState(current, 'active');
  yield model.step(
    at('start'),
    current === null
      ? 'The list is empty: current starts as null'
      : `current starts at the head, ${model.describe(current)}`,
    [current],
  );

  for (;;) {
    const going = current !== null;
    yield model.step(
      at('loop'),
      `current !== null (${model.describe(current)} !== null): ${going}`,
      [current ?? last],
    );
    if (current === null) break;

    const value = model.value(current);
    const match = value === target;
    model.setState(current, 'comparing');
    yield model.step(
      at('compare'),
      `current.value === target (${show(value)} === ${show(target)}): ${match}`,
      [current],
    );
    if (match) {
      model.setState(current, 'active');
      yield model.step(at('found'), `Found ${show(target)}: return current`, [
        current,
      ]);
      yield model.done(`found ${show(target)}`, true);
      return;
    }

    model.setState(current, 'visited');
    const next = model.nextOf(current);
    last = current;
    current = next;
    model.point('current', current);
    if (current !== null) model.setState(current, 'active');
    yield model.step(
      at('advance'),
      current === null
        ? 'current.next is null: current moves past the end'
        : `Move current to the next node, ${model.describe(current)}`,
      [last, current],
    );
  }

  yield model.step(
    at('missing'),
    `${show(target)} isn't in the list: return null`,
    [last],
  );
  // Nothing matched: every node turns red.
  for (const node of nodes) model.setState(node.id, 'missed');
  yield model.done(`${show(target)} is not in the list`, false);
}
