import { type Call, defineCode, type LabelOf } from '../shared';
import {
  allIds,
  type BstShape,
  nodeText,
  type Side,
  type TreeStep,
  treeStep,
  WorkingTree,
} from './treeSteps';

/**
 * Removing from a binary search tree, the iterative way. Nodes are
 * relinked rather than having values copied between them, as
 * BinarySearchTree.remove does, so every value keeps its node.
 */
const LINES = [
  ['', 'function remove(root, value) {'],
  ['init', '  let parent = null;'],
  ['init', '  let current = root;'],
  ['', ''],
  ['loop', '  while (current !== null) {'],
  ['found-check', '    if (value === current.value) {'],
  ['found', '      break;'],
  ['', '    }'],
  ['step-parent', '    parent = current;'],
  ['less-check', '    if (value < current.value) {'],
  ['go-left', '      current = current.left;'],
  ['', '    } else {'],
  ['go-right', '      current = current.right;'],
  ['', '    }'],
  ['', '  }'],
  ['', ''],
  ['missing-check', '  if (current === null) {'],
  ['missing', '    return root;'],
  ['', '  }'],
  ['', ''],
  ['', '  let replacement;'],
  ['leaf-check', '  if ('],
  ['leaf-check', '    current.left === null &&'],
  ['leaf-check', '    current.right === null'],
  ['leaf-check', '  ) {'],
  ['leaf', '    replacement = null;'],
  ['right-only-check', '  } else if (current.left === null) {'],
  ['right-only', '    replacement = current.right;'],
  ['left-only-check', '  } else if (current.right === null) {'],
  ['left-only', '    replacement = current.left;'],
  ['', '  } else {'],
  ['successor-init', '    let successorParent = current;'],
  ['successor-init', '    let successor = current.right;'],
  ['successor-loop', '    while (successor.left !== null) {'],
  ['successor-parent', '      successorParent = successor;'],
  ['successor-left', '      successor = successor.left;'],
  ['', '    }'],
  ['far-check', '    if (successorParent !== current) {'],
  ['detach', '      successorParent.left = successor.right;'],
  ['adopt-right', '      successor.right = current.right;'],
  ['', '    }'],
  ['adopt-left', '    successor.left = current.left;'],
  ['use-successor', '    replacement = successor;'],
  ['', '  }'],
  ['', ''],
  ['root-check', '  if (parent === null) {'],
  ['new-root', '    return replacement;'],
  ['', '  }'],
  ['side-check', '  if (parent.left === current) {'],
  ['link-left', '    parent.left = replacement;'],
  ['', '  } else {'],
  ['link-right', '    parent.right = replacement;'],
  ['', '  }'],
  ['return', '  return root;'],
  ['', '}'],
] as const;

const CODE = defineCode(LINES);

/** The code, one string per line. */
export const REMOVE_CODE = CODE.code;

/** A line a step can point at. */
export type RemoveLine = LabelOf<typeof LINES>;

/** The 1-based number of the (first) line labelled `label`. */
export const removeLineOf = CODE.lineOf;

/** Every line labelled `label`, 1-based: a whole statement. */
export const removeLinesOf = CODE.linesOf;

/**
 * Steps through removing `value` from `tree`: walk to its node, then take
 * it out by its case (no children, one child, or two children, where its
 * in-order successor takes its place), relinking exactly as
 * BinarySearchTree.remove does. The node is drawn `removed` from the
 * moment it's found; nodes keep their places while links change, and the
 * tree is laid out afresh once the function returns. A value that isn't
 * there ends the run with nothing changed.
 *
 * Returns the root's id afterwards, or undefined if nothing was removed.
 */
export function* removeSteps(
  tree: BstShape,
  value: number,
): Generator<TreeStep, string | null | undefined> {
  const work = new WorkingTree(tree);
  let shape = work.shape();
  const visited: string[] = [];
  const call: Call = {
    name: 'remove',
    args: [
      { name: 'root', value: work.value(tree.rootId) },
      { name: 'value', value },
    ],
  };
  let parent: string | null = null;
  let current = tree.rootId;
  let removed: string | null = null;
  let replacement: string | null = null;
  let successorParent: string | null = null;
  let successor: string | null = null;
  /** The node just walked to or written. */
  let active: string | null = current;

  const step = (
    label: RemoveLine,
    message: string,
    focus: (string | null)[],
    comparing: string | null = null,
  ) =>
    treeStep({
      lines: removeLinesOf(label),
      message,
      calls: [call],
      shape,
      links: work.links(),
      visited,
      active,
      comparing,
      removed,
      pointers: [
        ['parent', parent],
        ['current', current],
        ['successorParent', successorParent],
        ['successor', successor],
        ['replacement', replacement],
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
      focus: allIds(shape),
    });
  const text = (id: string | null) => nodeText(work, id);

  // Walk down to the node.
  yield step(
    'init',
    current === null
      ? 'parent and current start as null: the tree is empty'
      : `parent starts as null, current at the root, ${text(current)}`,
    [current],
  );
  for (;;) {
    yield step(
      'loop',
      `current !== null (${text(current)} !== null): ${current !== null}`,
      [current ?? parent],
    );
    if (current === null) break;
    const here = work.value(current)!;
    const found = value === here;
    yield step(
      'found-check',
      `value === current.value (${value} === ${here}): ${found}`,
      [current],
      current,
    );
    if (found) {
      removed = current;
      yield step('found', `Found ${value}: stop looking`, [current]);
      break;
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
    current = active = work.child(current, side);
    yield step(
      less ? 'go-left' : 'go-right',
      current === null
        ? `Go ${side}: current.${side} is null`
        : `Go ${side}: current moves to ${text(current)}`,
      [parent, current],
    );
  }

  yield step(
    'missing-check',
    `current === null (${text(current)} === null): ${current === null}`,
    [current ?? parent],
  );
  if (current === null) {
    yield step(
      'missing',
      `${value} is not in the tree: return root unchanged`,
      [parent],
    );
    yield done(`${value} is not in the tree`);
    return undefined;
  }

  // Pick what takes its place.
  const left = work.child(current, 'left');
  const right = work.child(current, 'right');
  const leafCheck = `current.left === null (${text(left)} === null)`;
  const isLeaf = left === null && right === null;
  yield step(
    'leaf-check',
    // && stops at the first false, as JavaScript does.
    left === null
      ? `${leafCheck} and current.right === null (${text(right)} === null): ${isLeaf}`
      : `${leafCheck}: false`,
    [current],
  );
  if (isLeaf) {
    replacement = null;
    yield step('leaf', 'No children: nothing takes its place', [current]);
  } else {
    yield step(
      'right-only-check',
      `current.left === null (${text(left)} === null): ${left === null}`,
      [current, left],
    );
    if (left === null) {
      replacement = active = right;
      yield step(
        'right-only',
        `Only a right child: ${text(right)} takes its place`,
        [current, right],
      );
    } else {
      yield step(
        'left-only-check',
        `current.right === null (${text(right)} === null): ${right === null}`,
        [current, right],
      );
      if (right === null) {
        replacement = active = left;
        yield step(
          'left-only',
          `Only a left child: ${text(left)} takes its place`,
          [current, left],
        );
      } else {
        yield* twoChildren(current, right);
      }
    }
  }

  // Link the replacement in where the node was.
  yield step(
    'root-check',
    `parent === null (${text(parent)} === null): ${parent === null}`,
    [parent ?? current],
  );
  if (parent === null) {
    work.rootId = replacement;
    shape = work.shape();
    yield step(
      'new-root',
      replacement === null
        ? 'It was the only node: the tree is now empty'
        : `Return replacement: ${text(replacement)} is the new root`,
      [replacement],
    );
    yield done(`removed ${value}`);
    return replacement;
  }
  const onLeft = work.child(parent, 'left') === current;
  yield step(
    'side-check',
    `parent.left === current (${text(work.child(parent, 'left'))} === ${text(current)}): ${onLeft}`,
    [parent, current],
  );
  const side: Side = onLeft ? 'left' : 'right';
  work.link(parent, side, replacement);
  active = parent;
  yield step(
    onLeft ? 'link-left' : 'link-right',
    `parent.${side} now points to ${
      replacement === null ? 'null' : `replacement, ${text(replacement)}`
    }: ${value} is unlinked`,
    [parent, current, replacement],
  );
  shape = work.shape();
  active = null;
  yield step('return', 'return root', [parent, replacement]);
  yield done(`removed ${value}`);
  return work.rootId;

  /** Two children: the in-order successor takes the node's place. */
  function* twoChildren(
    node: string,
    right: string,
  ): Generator<TreeStep, void> {
    successorParent = node;
    successor = active = right;
    yield step(
      'successor-init',
      `Two children: look for the smallest value right of ${text(node)}, starting at ${text(right)}`,
      [node, right],
    );
    for (;;) {
      const next = work.child(successor, 'left');
      yield step(
        'successor-loop',
        `successor.left !== null (${text(next)} !== null): ${next !== null}`,
        [successor, next],
      );
      if (next === null) break;
      successorParent = successor;
      yield step(
        'successor-parent',
        `successorParent moves to ${text(successor)}`,
        [successor],
      );
      visited.push(successor);
      successor = active = next;
      yield step(
        'successor-left',
        `successor moves left to ${text(successor)}`,
        [successorParent, successor],
      );
    }
    const far = successorParent !== node;
    yield step(
      'far-check',
      `successorParent !== current (${text(successorParent)} !== ${text(node)}): ${far}`,
      [successorParent, node],
    );
    if (far) {
      const orphan = work.child(successor, 'right');
      work.link(successorParent, 'left', orphan);
      active = successorParent;
      yield step(
        'detach',
        `successorParent.left now points to ${
          orphan === null ? 'null' : `${text(orphan)}, successor's right child`
        }`,
        [successorParent, successor, orphan],
      );
      work.link(successor, 'right', right);
      active = successor;
      yield step(
        'adopt-right',
        `successor.right now points to current's right child, ${text(right)}`,
        [successor, right],
      );
    }
    const nodeLeft = work.child(node, 'left');
    work.link(successor, 'left', nodeLeft);
    active = successor;
    yield step(
      'adopt-left',
      `successor.left now points to current's left child, ${text(nodeLeft)}`,
      [successor, nodeLeft],
    );
    replacement = successor;
    yield step(
      'use-successor',
      `The successor, ${text(successor)}, takes its place`,
      [node, successor],
    );
    // successorParent and successor go out of scope with the block.
    successorParent = null;
    successor = null;
  }
}
