import { type Call, defineCode, type LabelOf } from '../shared';
import {
  allIds,
  type BstShape,
  nodeText,
  type TreeStep,
  treeStep,
  WorkingTree,
} from './treeSteps';

/** Searching a binary search tree, the iterative way. */
const LINES = [
  ['', 'function search(root, target) {'],
  ['start', '  let current = root;'],
  ['', ''],
  ['loop', '  while (current !== null) {'],
  ['found-check', '    if (target === current.value) {'],
  ['found', '      return current;'],
  ['', '    }'],
  ['less-check', '    if (target < current.value) {'],
  ['go-left', '      current = current.left;'],
  ['', '    } else {'],
  ['go-right', '      current = current.right;'],
  ['', '    }'],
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

/** The 1-based number of the (first) line labelled `label`. */
export const searchLineOf = CODE.lineOf;

/** Every line labelled `label`, 1-based: a whole statement. */
export const searchLinesOf = CODE.linesOf;

/**
 * Steps through searching `tree` for `target`: `current` starts at the root
 * and goes left or right by comparison until it finds `target` or runs out
 * of tree. The path walked is `visited`, `current` is `active` (and
 * `comparing` while its value is compared).
 *
 * Returns the id of the node found, or null.
 */
export function* searchSteps(
  tree: BstShape,
  target: number,
): Generator<TreeStep, string | null> {
  const work = new WorkingTree(tree);
  const shape = work.shape();
  const links = work.links();
  const visited: string[] = [];
  const call: Call = {
    name: 'search',
    args: [
      { name: 'root', value: work.value(tree.rootId) },
      { name: 'target', value: target },
    ],
  };
  let current = tree.rootId;
  /** The last node `current` was on, once it has moved on. */
  let last: string | null = null;

  const step = (
    label: SearchLine,
    message: string,
    focus: (string | null)[],
    comparing = false,
  ) =>
    treeStep({
      lines: searchLinesOf(label),
      message,
      calls: [call],
      shape,
      links,
      visited,
      active: current,
      comparing: comparing ? current : null,
      pointers: [['current', current]],
      focus,
    });
  const done = (found: string | null, message: string) =>
    treeStep({
      lines: [],
      message: `Done: ${message}`,
      calls: [],
      shape,
      links,
      active: found,
      // Nothing matched: every node turns red.
      missed: found === null ? allIds(shape) : [],
      focus: allIds(shape),
    });

  yield step(
    'start',
    current === null
      ? 'The tree is empty: current starts as null'
      : `current starts at the root, ${nodeText(work, current)}`,
    [current],
  );
  for (;;) {
    yield step(
      'loop',
      `current !== null (${nodeText(work, current)} !== null): ${current !== null}`,
      [current ?? last],
    );
    if (current === null) break;
    const value = work.value(current)!;
    const found = target === value;
    yield step(
      'found-check',
      `target === current.value (${target} === ${value}): ${found}`,
      [current],
      true,
    );
    if (found) {
      yield step('found', `Found ${target}: return current`, [current]);
      yield done(current, `found ${target}`);
      return current;
    }
    const less = target < value;
    yield step(
      'less-check',
      `target < current.value (${target} < ${value}): ${less}`,
      [current],
      true,
    );
    const side = less ? 'left' : 'right';
    visited.push(current);
    last = current;
    current = work.child(current, side);
    yield step(
      less ? 'go-left' : 'go-right',
      current === null
        ? `Go ${side}: current.${side} is null`
        : `Go ${side}: current moves to ${nodeText(work, current)}`,
      [last, current],
    );
  }
  yield step('missing', `${target} is not in the tree: return null`, [last]);
  yield done(null, `${target} is not in the tree`);
  return null;
}
