import type { Point } from '../canvas/camera';
import { NODE_SIZE, type NodeState } from '../canvas/style/nodes';
import type { Scene, SceneEdge, SceneNode } from './scene';
import { Structure, type StructureOptions } from './Structure';

type TreeNode = {
  id: string;
  value: number;
  left: TreeNode | null;
  right: TreeNode | null;
};

/** Horizontal space between neighbouring in-order columns. */
export const TREE_COLUMN_GAP = 16;
/** Vertical distance between levels (center to center). */
export const TREE_LEVEL_HEIGHT = 120;

/** One node of a tree snapshot: its value and its children, by id. */
export type BstNode = {
  id: string;
  value: number;
  leftId: string | null;
  rightId: string | null;
};

/**
 * A tree as plain data: the root's id and nodes by id. Nodes the root
 * can't reach are ignored.
 */
export type BstShape = { rootId: string | null; nodes: readonly BstNode[] };

/** A tree's snapshot, with the id its next inserted node will get. */
export type BstSnapshot = BstShape & { nextId: string };

/** How one node looks: its state and its labels above, nearest first. */
export type NodeLook = { state: NodeState; above: string[] };

/**
 * In-order layout: each node gets its own column in sorted order (so nodes
 * never overlap and x reads as sorted order), and its depth picks the row.
 * Iterative, so a degenerate (sorted-input) tree can't overflow the stack.
 * `origin` is the top-left of the leftmost column's top row; `look` gives
 * each node's state and labels (`isRoot` for the root).
 */
export function layoutTree(
  shape: BstShape,
  origin: Point,
  look: (id: string, isRoot: boolean) => NodeLook,
): Scene {
  const byId = new Map(shape.nodes.map((node) => [node.id, node]));
  const nodes: SceneNode[] = [];
  const edges: SceneEdge[] = [];
  const pitch = NODE_SIZE.w + TREE_COLUMN_GAP;
  const stack: { node: BstNode; depth: number }[] = [];
  const at = (id: string | null) => (id === null ? null : byId.get(id)!);
  let current = at(shape.rootId);
  let depth = 0;
  let column = 0;

  while (current || stack.length) {
    while (current) {
      stack.push({ node: current, depth });
      current = at(current.leftId);
      depth++;
    }
    const { node, depth: d } = stack.pop()!;
    nodes.push({
      id: node.id,
      center: {
        x: origin.x + NODE_SIZE.w / 2 + column * pitch,
        y: origin.y + NODE_SIZE.h / 2 + d * TREE_LEVEL_HEIGHT,
      },
      value: String(node.value),
      ...look(node.id, node.id === shape.rootId),
      below: [],
    });
    if (node.leftId !== null) edges.push({ from: node.id, to: node.leftId });
    if (node.rightId !== null) edges.push({ from: node.id, to: node.rightId });
    column++;
    current = at(node.rightId);
    depth = d + 1;
  }
  return { nodes, edges };
}

/**
 * A binary search tree of numbers, built by standard BST insertion.
 * Duplicate values are ignored, so every value names exactly one node.
 */
export class BinarySearchTree extends Structure<number> {
  private rootNode: TreeNode | null = null;
  private count = 0;
  private nextId = 0;

  constructor(values: readonly number[], options: StructureOptions = {}) {
    super(options);
    for (const value of values) this.add(value);
  }

  /** The root's value, or null for an empty tree. */
  get root(): number | null {
    return this.rootNode?.value ?? null;
  }

  get size(): number {
    return this.count;
  }

  has(value: number): boolean {
    return this.find(value) !== null;
  }

  /**
   * Adds `value` where BST order puts it. Returns false (changing nothing)
   * if it's already in the tree.
   */
  insert(value: number): boolean {
    return this.add(value);
  }

  /**
   * Removes the node holding `value`; throws a RangeError if there is none.
   * A node with two children is replaced by its in-order successor. Nodes
   * are relinked rather than having values copied between them, so every
   * remaining value keeps its node (and id).
   */
  remove(value: number): void {
    let parent: TreeNode | null = null;
    let node = this.rootNode;
    while (node && node.value !== value) {
      parent = node;
      node = value < node.value ? node.left : node.right;
    }
    if (!node) throw new RangeError(`${value} is not in the tree`);

    let replacement = node.left ?? node.right;
    if (node.left && node.right) {
      // The successor: the smallest value in the right subtree.
      let successorParent = node;
      let successor = node.right;
      while (successor.left) {
        successorParent = successor;
        successor = successor.left;
      }
      if (successorParent !== node) {
        successorParent.left = successor.right;
        successor.right = node.right;
      }
      successor.left = node.left;
      replacement = successor;
    }
    if (!parent) this.rootNode = replacement;
    else if (parent.left === node) parent.left = replacement;
    else parent.right = replacement;
    this.count--;
    this.forget(node.id);
  }

  /**
   * Empties the tree, then inserts `values` in the order given (so the
   * order sets the shape). Duplicates after the first are skipped.
   */
  setValues(values: readonly number[]): void {
    for (const value of values) {
      if (Number.isNaN(value))
        throw new RangeError('NaN cannot be ordered in a tree');
    }
    for (const id of this.ids()) this.forget(id);
    this.rootNode = null;
    this.count = 0;
    for (const value of values) this.add(value);
  }

  /** Every node's id, in no particular order. */
  private ids(): string[] {
    const ids: string[] = [];
    const stack = this.rootNode ? [this.rootNode] : [];
    while (stack.length) {
      const node = stack.pop()!;
      ids.push(node.id);
      if (node.left) stack.push(node.left);
      if (node.right) stack.push(node.right);
    }
    return ids;
  }

  protected idOf(value: number): string {
    const node = this.find(value);
    if (!node) throw new RangeError(`${value} is not in the tree`);
    return node.id;
  }

  /** Inserts `value`; false if it was already there. */
  private add(value: number): boolean {
    if (Number.isNaN(value))
      throw new RangeError('NaN cannot be ordered in a tree');
    const node: TreeNode = {
      id: `node-${this.nextId}`,
      value,
      left: null,
      right: null,
    };
    if (!this.rootNode) {
      this.rootNode = node;
    } else {
      let parent = this.rootNode;
      for (;;) {
        if (value === parent.value) return false; // duplicate: ignored
        const side = value < parent.value ? 'left' : 'right';
        const child = parent[side];
        if (!child) {
          parent[side] = node;
          break;
        }
        parent = child;
      }
    }
    this.nextId++;
    this.count++;
    return true;
  }

  private find(value: number): TreeNode | null {
    let node = this.rootNode;
    while (node && node.value !== value)
      node = value < node.value ? node.left : node.right;
    return node;
  }

  /**
   * The tree as plain data, nodes in pre-order. Later changes to the tree
   * don't change it.
   */
  snapshot(): BstSnapshot {
    const nodes: BstNode[] = [];
    const stack = this.rootNode ? [this.rootNode] : [];
    while (stack.length) {
      const node = stack.pop()!;
      nodes.push({
        id: node.id,
        value: node.value,
        leftId: node.left?.id ?? null,
        rightId: node.right?.id ?? null,
      });
      if (node.right) stack.push(node.right);
      if (node.left) stack.push(node.left);
    }
    return {
      rootId: this.rootNode?.id ?? null,
      nodes,
      nextId: `node-${this.nextId}`,
    };
  }

  /** Laid out in order (see layoutTree), the root labelled `root`. */
  layout(): Scene {
    return layoutTree(this.snapshot(), this.origin, (id, isRoot) => ({
      state: this.stateById(id),
      above: this.labelsOn(id, isRoot ? ['root'] : []),
    }));
  }
}
