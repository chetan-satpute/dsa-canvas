import { LinkedList } from '../../structures/LinkedList';
import { parseValue } from '../../structures/operations';
import type { Structure } from '../../structures/Structure';
import {
  type AlgorithmProgram,
  type AlgorithmRun,
  type FinishResult,
  startRun,
  stepsRun,
} from '../run';
import { callSignature } from '../shared';
import { INSERT_HEAD_CODE, insertHeadSteps } from './insertHead';
import { LIST_PITCH, renderListStep } from './listScene';
import type { ListStep } from './listStep';
import { REMOVE_VALUE_CODE, removeValueSteps } from './removeValue';
import { REVERSE_CODE, reverseSteps } from './reverse';
import { SEARCH_CODE, searchSteps } from './search';

/** The structure a list program was started on, checked. */
function asList(structure: Structure<number>): LinkedList {
  if (!(structure instanceof LinkedList))
    throw new TypeError('List algorithms run on linked lists');
  return structure;
}

/**
 * A run over a list generator's steps, drawn where `list` is now (so it
 * follows a drag). `finish` applies the result, given the last step.
 */
function listRun(
  list: LinkedList,
  steps: Iterator<ListStep>,
  finish: (last: ListStep) => FinishResult | void,
): AlgorithmRun {
  return stepsRun(
    steps,
    (step) => ({
      lines: step.lines,
      message: step.message,
      last: step.last,
      calls: step.calls.map(callSignature),
      picture: () => renderListStep(step, list.origin),
    }),
    finish,
  );
}

/** Every linked list algorithm that can be stepped through, by id. */
export const LIST_PROGRAMS: Record<string, AlgorithmProgram> = {
  search: {
    summary:
      'Walks a current pointer from the head, node by node, until it finds the value or runs off the end.',
    code: SEARCH_CODE,
    inputs: 'Enter the value to find.',
    fields: [{ name: 'target', kind: 'value', label: 'Value to find' }],
    start: (structure, inputs) =>
      startRun(() => {
        const list = asList(structure);
        const target = parseValue(inputs.target ?? '', 'target');
        return listRun(list, searchSteps(list.nodes(), target), () => {});
      }),
  },
  reverse: {
    summary:
      'Walks the list once, turning each next pointer back to the node before it, then makes the old tail the head.',
    code: REVERSE_CODE,
    inputs: 'No inputs needed: it reverses the list as it is.',
    start: (structure) =>
      startRun(() => {
        const list = asList(structure);
        return listRun(list, reverseSteps(list.nodes()), () => {
          list.reverse();
        });
      }),
  },
  'insert-head': {
    summary:
      'Makes a new node, points it at the current head, then makes it the head.',
    code: INSERT_HEAD_CODE,
    inputs: 'Enter the value to add.',
    fields: [{ name: 'value', kind: 'value', label: 'Value to add' }],
    start: (structure, inputs) =>
      startRun(() => {
        const list = asList(structure);
        const value = parseValue(inputs.value ?? '', 'value');
        const steps = insertHeadSteps(list.nodes(), value, list.nextNodeId());
        return listRun(list, steps, () => {
          list.insertHead(value);
          // The run drew the new head one place left of the old one; start
          // the list there, so no node moves when the run ends.
          list.origin = { x: list.origin.x - LIST_PITCH, y: list.origin.y };
        });
      }),
  },
  'remove-value': {
    summary:
      'Walks previous and current pointers to the first node holding the value, then links previous around it.',
    code: REMOVE_VALUE_CODE,
    inputs: 'Enter the value to remove.',
    fields: [{ name: 'value', kind: 'value', label: 'Value to remove' }],
    start: (structure, inputs) =>
      startRun(() => {
        const list = asList(structure);
        const value = parseValue(inputs.value ?? '', 'value');
        return listRun(list, removeValueSteps(list.nodes(), value), (last) => {
          if (!last.found) return;
          list.removeValue(value);
          return { deleted: list.size === 0 };
        });
      }),
  },
};
