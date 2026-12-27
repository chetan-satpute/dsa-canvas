import type { ListNodeSnapshot } from '../../structures/LinkedList';
import type { Value } from '../../structures/scene';
import { defineCode, type LabelOf, show } from '../shared';
import { ListModel, type ListStep } from './listStep';

const LINES = [
  ['', 'function removeValue(list, value) {'],
  ['empty', '  if (list.head === null) {'],
  ['return-empty', '    return false;'],
  ['', '  }'],
  ['head-check', '  if (list.head.value === value) {'],
  ['unlink-head', '    list.head = list.head.next;'],
  ['return-head', '    return true;'],
  ['', '  }'],
  ['', ''],
  ['init-previous', '  let previous = list.head;'],
  ['init-current', '  let current = list.head.next;'],
  ['', ''],
  ['loop', '  while (current !== null) {'],
  ['compare', '    if (current.value === value) {'],
  ['unlink', '      previous.next = current.next;'],
  ['return-found', '      return true;'],
  ['', '    }'],
  ['move-previous', '    previous = current;'],
  ['move-current', '    current = current.next;'],
  ['', '  }'],
  ['', ''],
  ['return-missing', '  return false;'],
  ['', '}'],
] as const;

const CODE = defineCode(LINES);

/** The code, one string per line. */
export const REMOVE_VALUE_CODE = CODE.code;

/** A line a step can point at. */
export type RemoveValueLine = LabelOf<typeof LINES>;

/** Every line labelled `label`, 1-based. */
export const removeValueLines = CODE.linesOf;

/**
 * Steps through removing the first node holding `value` from the list
 * `nodes` (in list order). The head is its own case; otherwise `previous`
 * and `current` walk until current holds the value, and previous is linked
 * around it. The unlinked node is `removed` and drops below the row, so the
 * edge going around it shows. The last step says whether it was found.
 */
export function* removeValueSteps(
  nodes: readonly ListNodeSnapshot[],
  value: Value,
): Generator<ListStep> {
  const model = new ListModel(nodes, 'removeValue', [{ name: 'value', value }]);
  const at = CODE.linesOf;
  const head = model.head;
  const missing = function* (line: 'return-empty' | 'return-missing') {
    yield model.step(
      at(line),
      `${show(value)} isn't in the list: return false`,
      [],
    );
    yield model.done(`${show(value)} is not in the list`, false);
  };

  const empty = head === null;
  yield model.step(
    at('empty'),
    `list.head === null (${model.describe(head)} === null): ${empty}`,
    [head],
  );
  if (head === null) {
    yield* missing('return-empty');
    return;
  }

  const headValue = model.value(head);
  const atHead = headValue === value;
  model.setState(head, 'comparing');
  yield model.step(
    at('head-check'),
    `list.head.value === value (${show(headValue)} === ${show(value)}): ${atHead}`,
    [head],
  );
  if (atHead) {
    const next = model.nextOf(head);
    model.head = next;
    model.setState(head, 'removed');
    model.drop(head);
    yield model.step(
      at('unlink-head'),
      next === null
        ? 'It was the only node: head becomes null'
        : `Move head to the next node, ${model.describe(next)}, leaving the old head out`,
      [head, next],
    );
    yield model.step(
      at('return-head'),
      `Removed ${show(value)} from the head: return true`,
      [head],
    );
    yield model.done(`${show(value)} is removed`, true);
    return;
  }

  let previous = head;
  model.setState(previous, 'visited');
  model.point('previous', previous);
  yield model.step(
    at('init-previous'),
    `previous starts at the head, ${model.describe(previous)}`,
    [previous],
  );

  let current = model.nextOf(head);
  model.point('current', current);
  if (current !== null) model.setState(current, 'active');
  yield model.step(
    at('init-current'),
    current === null
      ? 'The head has no next node: current starts as null'
      : `current starts at the node after it, ${model.describe(current)}`,
    [previous, current],
  );

  for (;;) {
    const going = current !== null;
    yield model.step(
      at('loop'),
      `current !== null (${model.describe(current)} !== null): ${going}`,
      [current ?? previous],
    );
    if (current === null) break;

    const currentValue = model.value(current);
    const match = currentValue === value;
    model.setState(current, 'comparing');
    yield model.step(
      at('compare'),
      `current.value === value (${show(currentValue)} === ${show(value)}): ${match}`,
      [current],
    );
    if (match) {
      const after = model.nextOf(current);
      model.setNext(previous, after);
      model.setState(current, 'removed');
      model.drop(current);
      yield model.step(
        at('unlink'),
        after === null
          ? `Point ${model.describe(previous)} at null, leaving ${model.describe(current)} out`
          : `Link ${model.describe(previous)} around ${model.describe(current)} to ${model.describe(after)}`,
        [previous, current, after],
      );
      yield model.step(
        at('return-found'),
        `Removed ${show(value)}: return true`,
        [previous, current],
      );
      yield model.done(`${show(value)} is removed`, true);
      return;
    }

    model.setState(current, 'visited');
    const left = previous;
    previous = current;
    model.point('previous', previous);
    yield model.step(
      at('move-previous'),
      `Move previous up to current, ${model.describe(previous)}`,
      [left, previous],
    );

    current = model.nextOf(previous);
    model.point('current', current);
    if (current !== null) model.setState(current, 'active');
    yield model.step(
      at('move-current'),
      current === null
        ? 'current.next is null: current moves past the end'
        : `Move current to the next node, ${model.describe(current)}`,
      [previous, current],
    );
  }

  yield* missing('return-missing');
}
