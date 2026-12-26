import { NODE_SIZE } from '../canvas/style/nodes';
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

  protected idOf(value: number): string {
    const node = this.find(value);
    if (!node) throw new RangeError(`${value} is not in the tree`);
    return node.id;
  }

  private add(value: number): void {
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
        if (value === parent.value) return; // duplicate: ignored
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
  }

  private find(value: number): TreeNode | null {
    let node = this.rootNode;
    while (node && node.value !== value)
      node = value < node.value ? node.left : node.right;
    return node;
  }

  /**
   * In-order layout: each node gets its own column in sorted order (so nodes
   * never overlap and x reads as sorted order), and its depth picks the row.
   * Iterative, so a degenerate (sorted-input) tree can't overflow the stack.
   */
  layout(): Scene {
    const nodes: SceneNode[] = [];
    const edges: SceneEdge[] = [];
    const pitch = NODE_SIZE.w + TREE_COLUMN_GAP;
    const stack: { node: TreeNode; depth: number }[] = [];
    let current = this.rootNode;
    let depth = 0;
    let column = 0;

    while (current || stack.length) {
      while (current) {
        stack.push({ node: current, depth });
        current = current.left;
        depth++;
      }
      const { node, depth: d } = stack.pop()!;
      nodes.push({
        id: node.id,
        center: {
          x: this.origin.x + NODE_SIZE.w / 2 + column * pitch,
          y: this.origin.y + NODE_SIZE.h / 2 + d * TREE_LEVEL_HEIGHT,
        },
        value: String(node.value),
        state: this.stateById(node.id),
        above: this.labelsOn(node.id, node === this.rootNode ? ['root'] : []),
        below: [],
      });
      if (node.left) edges.push({ from: node.id, to: node.left.id });
      if (node.right) edges.push({ from: node.id, to: node.right.id });
      column++;
      current = node.right;
      depth = d + 1;
    }
    return { nodes, edges };
  }
}
