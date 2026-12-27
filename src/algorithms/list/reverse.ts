import type { ListNodeSnapshot } from '../../structures/LinkedList';
import { defineCode, type LabelOf, list } from '../shared';
import { ListModel, type ListStep } from './listStep';

const LINES = [
  ['', 'function reverse(list) {'],
  ['init-previous', '  let previous = null;'],
  ['init-current', '  let current = list.head;'],
  ['', ''],
  ['loop', '  while (current !== null) {'],
  ['save-next', '    const next = current.next;'],
  ['flip', '    current.next = previous;'],
  ['move-previous', '    previous = current;'],
  ['move-current', '    current = next;'],
  ['', '  }'],
  ['', ''],
  ['set-head', '  list.head = previous;'],
  ['', '}'],
] as const;

const CODE = defineCode(LINES);

/** The code, one string per line. */
export const REVERSE_CODE = CODE.code;

/** A line a step can point at. */
export type ReverseLine = LabelOf<typeof LINES>;

/** Every line labelled `label`, 1-based. */
export const reverseLines = CODE.linesOf;

/**
 * Steps through reversing the list `nodes` (in list order) in place, with
 * `previous`, `current` and `next` pointers. Nodes keep their places while
 * the edges flip one by one; nodes already turned around are `visited` and
 * the current node `active`. `head` moves at the end.
 */
export function* reverseSteps(
  nodes: readonly ListNodeSnapshot[],
): Generator<ListStep> {
  const model = new ListModel(nodes, 'reverse');
  const at = CODE.linesOf;
  let previous: string | null = null;
  let current = model.head;

  yield model.step(at('init-previous'), 'previous starts as null', []);

  model.point('current', current);
  if (current !== null) model.setState(current, 'active');
  yield model.step(
    at('init-current'),
    current === null
      ? 'The list is empty: current starts as null'
      : `current starts at the head, ${model.describe(current)}`,
    [current],
  );

  for (;;) {
    // `next` belongs to the loop's body, so it's gone at each check.
    model.point('next', null);
    const going = current !== null;
    yield model.step(
      at('loop'),
      `current !== null (${model.describe(current)} !== null): ${going}`,
      [current ?? previous],
    );
    if (current === null) break;

    const next = model.nextOf(current);
    model.point('next', next);
    yield model.step(
      at('save-next'),
      next === null
        ? 'current.next is null: next is null too'
        : `Remember the node after current in next: ${model.describe(next)}`,
      [current, next],
    );

    model.setNext(current, previous);
    yield model.step(
      at('flip'),
      previous === null
        ? `Point ${model.describe(current)} at null: it will be the tail`
        : `Point ${model.describe(current)} back at ${model.describe(previous)}`,
      [current, previous],
    );

    previous = current;
    model.point('previous', previous);
    yield model.step(
      at('move-previous'),
      `Move previous up to current, ${model.describe(previous)}`,
      [previous],
    );

    model.setState(previous, 'visited');
    current = next;
    model.point('current', current);
    if (current !== null) model.setState(current, 'active');
    yield model.step(
      at('move-current'),
      current === null
        ? 'next is null: current moves past the end'
        : `Move current up to next, ${model.describe(current)}`,
      [previous, current],
    );
  }

  model.head = previous;
  yield model.step(
    at('set-head'),
    previous === null
      ? 'The list was empty: head stays null'
      : `The old tail, ${model.describe(previous)}, is the new head`,
    [previous],
  );
  yield model.done(`the list is reversed: ${list(model.values())}`);
}
