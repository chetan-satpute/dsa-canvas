import type { BstSnapshot } from '../../structures/BinarySearchTree';
import { type Call, defineCode, type LabelOf } from '../shared';
import {
  allIds,
  type BstShape,
  nodeText,
  type TreeStep,
  treeStep,
  WorkingTree,
} from './treeSteps';

/** Inserting into a binary search tree, the iterative way. */
const LINES = [
  ['', 'function insert(root, value) {'],
  ['init', '  let parent = null;'],
  ['init', '  let current = root;'],
  ['', ''],
  ['loop', '  while (current !== null) {'],
  ['dup-check', '    if (value === current.value) {'],
  ['dup', '      return root;'],
  ['', '    }'],
  ['step-parent', '    parent = current;'],
  ['less-check', '    if (value < current.value) {'],
  ['go-left', '      current = current.left;'],
  ['', '    } else {'],
  ['go-right', '      current = current.right;'],
  ['', '    }'],
  ['', '  }'],
  ['', ''],
  ['create', '  const newNode = new TreeNode(value);'],
  ['empty-check', '  if (parent === null) {'],
  ['new-root', '    return newNode;'],
  ['', '  }'],
  ['side-check', '  if (value < parent.value) {'],
  ['link-left', '    parent.left = newNode;'],
  ['', '  } else {'],
  ['link-right', '    parent.right = newNode;'],
  ['', '  }'],
  ['return', '  return root;'],
  ['', '}'],
] as const;

const CODE = defineCode(LINES);

/** The code, one string per line. */
export const INSERT_CODE = CODE.code;

/** A line a step can point at. */
export type InsertLine = LabelOf<typeof LINES>;

/** The 1-based number of the (first) line labelled `label`. */
export const insertLineOf = CODE.lineOf;

/** Every line labelled `label`, 1-based: a whole statement. */
export const insertLinesOf = CODE.linesOf;

/**
 * Steps through inserting `value` into `tree`: `current` walks down to the
 * free spot, `parent` one behind, then a new node (with the id the tree
 * would give it) appears there and its parent links to it. A value already
 * in the tree ends the run with nothing changed.
 *
 * Returns whether it inserted.
 */
export function* insertSteps(
  tree: BstSnapshot,
  value: number,
): Generator<TreeStep, boolean> {
  const work = new WorkingTree(tree);
  let shape: BstShape = work.shape();
  const visited: string[] = [];
  const call: Call = {
    name: 'insert',
    args: [
      { name: 'root', value: work.value(tree.rootId) },
      { name: 'value', value },
    ],
  };
  let parent: string | null = null;
  let current = tree.rootId;
  let newNode: string | null = null;

  const step = (
    label: InsertLine,
    message: string,
    focus: (string | null)[],
    comparing: string | null = null,
  ) =>
    treeStep({
      lines: insertLinesOf(label),
      message,
      calls: [call],
      shape,
      links: work.links(),
      visited,
      active: newNode ?? current,
      comparing,
      pointers: [
        ['parent', parent],
        ['current', current],
        ['newNode', newNode],
      ],
      focus,
    });
  const done = (message: string) =>
    treeStep({
      lines: [],
      message: `Done: ${message}`,
      calls: [],
      shape,
      links: work.links(),
      active: newNode,
      focus: allIds(shape),
    });

  yield step(
    'init',
    current === null
      ? 'parent and current start as null: the tree is empty'
      : `parent starts as null, current at the root, ${nodeText(work, current)}`,
    [current],
  );
  for (;;) {
    yield step(
      'loop',
      `current !== null (${nodeText(work, current)} !== null): ${current !== null}`,
      [current ?? parent],
    );
    if (current === null) break;
    const here = work.value(current)!;
    const same = value === here;
    yield step(
      'dup-check',
      `value === current.value (${value} === ${here}): ${same}`,
      [current],
      current,
    );
    if (same) {
      yield step(
        'dup',
        `${value} is already in the tree: return root unchanged`,
        [current],
      );
      yield done(`${value} was already in the tree`);
      return false;
    }
    parent = current;
    yield step('step-parent', `parent moves to ${here}`, [current]);
    const less = value < here;
    yield step(
      'less-check',
      `value < current.value (${value} < ${here}): ${less}`,
      [current],
      current,
    );
    const side = less ? 'left' : 'right';
    visited.push(current);
    current = work.child(current, side);
    yield step(
      less ? 'go-left' : 'go-right',
      current === null
        ? `Go ${side}: current.${side} is null, a free spot`
        : `Go ${side}: current moves to ${nodeText(work, current)}`,
      [parent, current],
    );
  }

  // The new node takes its place in the drawing as soon as it's made, but
  // its parent only links to it a step later.
  newNode = tree.nextId;
  const side =
    parent === null || value < work.value(parent)! ? 'left' : 'right';
  const future = work.clone();
  future.add({ id: newNode, value, leftId: null, rightId: null });
  if (parent === null) future.rootId = newNode;
  else future.link(parent, side, newNode);
  shape = future.shape();
  work.add(future.node(newNode));
  yield step('create', `Make a new node for ${value}`, [newNode, parent]);

  yield step(
    'empty-check',
    `parent === null (${nodeText(work, parent)} === null): ${parent === null}`,
    [parent ?? newNode],
  );
  if (parent === null) {
    work.rootId = newNode;
    yield step('new-root', 'The tree was empty: newNode is the root', [
      newNode,
    ]);
    yield done(`inserted ${value}`);
    return true;
  }

  const parentValue = work.value(parent)!;
  yield step(
    'side-check',
    `value < parent.value (${value} < ${parentValue}): ${side === 'left'}`,
    [parent, newNode],
    parent,
  );
  work.link(parent, side, newNode);
  yield step(
    side === 'left' ? 'link-left' : 'link-right',
    `parent.${side} now points to newNode, ${value}`,
    [parent, newNode],
  );
  yield step('return', 'return root', [newNode]);
  yield done(`inserted ${value}`);
  return true;
}
