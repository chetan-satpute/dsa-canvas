import { BinarySearchTree } from '../../structures/BinarySearchTree';
import type { OperationField } from '../../structures/capabilities';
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
import { INSERT_CODE, insertSteps } from './insert';
import { REMOVE_CODE, removeSteps } from './remove';
import { SEARCH_CODE, searchSteps } from './search';
import { renderTreeStep } from './treeScene';
import type { TreeStep } from './treeSteps';

const TARGET: OperationField = {
  name: 'target',
  kind: 'value',
  label: 'Value to find',
};
const VALUE: OperationField = { name: 'value', kind: 'value', label: 'Value' };

/** The binary search tree algorithms that can be stepped through, by id. */
export const BST_PROGRAMS: Record<string, AlgorithmProgram> = {
  search: {
    summary:
      'Starts at the root and goes left for smaller values, right for larger ones, until it finds the value or runs out of tree.',
    code: SEARCH_CODE,
    inputs: 'Enter the value to find.',
    fields: [TARGET],
    start: (structure, inputs) =>
      startRun(() => {
        const tree = asTree(structure);
        const target = parseValue(inputs.target ?? '', 'target');
        return treeRun(tree, searchSteps(tree.snapshot(), target), () => {});
      }),
  },
  insert: {
    summary:
      'Walks down from the root, left for smaller values and right for larger ones, to a free spot, then attaches a new node there.',
    code: INSERT_CODE,
    inputs: 'Enter the value to insert.',
    fields: [VALUE],
    start: (structure, inputs) =>
      startRun(() => {
        const tree = asTree(structure);
        const value = parseValue(inputs.value ?? '', 'value');
        return treeRun(tree, insertSteps(tree.snapshot(), value), () => {
          tree.insert(value);
        });
      }),
  },
  remove: {
    summary:
      'Finds the node, then unlinks it: a leaf just goes, one child takes its place, or with two the smallest value to its right does.',
    code: REMOVE_CODE,
    inputs: 'Enter the value to remove.',
    fields: [VALUE],
    start: (structure, inputs) =>
      startRun(() => {
        const tree = asTree(structure);
        const value = parseValue(inputs.value ?? '', 'value');
        return treeRun(tree, removeSteps(tree.snapshot(), value), () => {
          if (!tree.has(value)) return;
          tree.remove(value);
          return { deleted: tree.size === 0 };
        });
      }),
  },
};

function asTree(structure: Structure<number>): BinarySearchTree {
  if (!(structure instanceof BinarySearchTree))
    throw new TypeError('This algorithm runs on binary search trees');
  return structure;
}

/** A run of tree steps, drawn wherever `tree` is now. */
function treeRun(
  tree: BinarySearchTree,
  steps: Iterator<TreeStep>,
  finish: () => FinishResult | void,
): AlgorithmRun {
  return stepsRun(
    steps,
    (step) => ({
      lines: step.lines,
      message: step.message,
      last: step.line === null,
      calls: step.calls.map(callSignature),
      picture: () => renderTreeStep(step, tree.origin),
    }),
    finish,
  );
}
