import type { ListNodeSnapshot } from '../../structures/LinkedList';
import type { Value } from '../../structures/scene';
import { defineCode, type LabelOf, show } from '../shared';
import { ListModel, type ListStep } from './listStep';

const LINES = [
  ['', 'function insertHead(list, value) {'],
  ['create', '  const newNode = new Node(value);'],
  ['', ''],
  ['link', '  newNode.next = list.head;'],
  ['set-head', '  list.head = newNode;'],
  ['', '}'],
] as const;

const CODE = defineCode(LINES);

/** The code, one string per line. */
export const INSERT_HEAD_CODE = CODE.code;

/** A line a step can point at. */
export type InsertHeadLine = LabelOf<typeof LINES>;

/** Every line labelled `label`, 1-based. */
export const insertHeadLines = CODE.linesOf;

/**
 * Steps through adding `value` in front of the list `nodes` (in list
 * order). The new node gets id `newId` (the one the list will give it, so
 * it keeps its identity once the insert is applied) and appears left of
 * the head, with no edge until it's linked.
 */
export function* insertHeadSteps(
  nodes: readonly ListNodeSnapshot[],
  value: Value,
  newId: string,
): Generator<ListStep> {
  const model = new ListModel(nodes, 'insertHead', [{ name: 'value', value }]);
  const at = CODE.linesOf;
  const head = model.head;

  model.add(newId, value);
  model.setState(newId, 'active');
  model.point('newNode', newId);
  yield model.step(
    at('create'),
    `Create a new node holding ${show(value)}, linked to nothing yet`,
    [newId],
  );

  model.setNext(newId, head);
  yield model.step(
    at('link'),
    head === null
      ? 'The list is empty: newNode.next stays null'
      : `Point the new node at the head, ${model.describe(head)}`,
    [newId, head],
  );

  model.head = newId;
  yield model.step(
    at('set-head'),
    `The new node, ${model.describe(newId)}, is the new head`,
    [newId, head],
  );
  yield model.done(`${show(value)} is the new head`);
}
