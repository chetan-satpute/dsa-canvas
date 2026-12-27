import type { Point } from '../canvas/camera';
import { ARRAY_GAP, NODE_SIZE, type NodeState } from '../canvas/style/nodes';
import {
  labelExtent,
  type Scene,
  type SceneEdge,
  type SceneNode,
} from './scene';
import { assertIndex, Structure, type StructureOptions } from './Structure';

/** Horizontal space between neighbouring slots of the tree's deepest level. */
export const HEAP_SLOT_GAP = 16;
/** Vertical distance between the tree's levels (centre to centre). */
export const HEAP_LEVEL_HEIGHT = 120;
/**
 * Clear space between the bottom of the array row's index labels and the
 * top of the tree's root: room for the root's `root` label and a couple of
 * pointers above it, with space to spare.
 */
export const HEAP_TREE_GAP = 80;

const PITCH = NODE_SIZE.w + ARRAY_GAP;
const SLOT_PITCH = NODE_SIZE.w + HEAP_SLOT_GAP;

/** The index of the parent of index `index` (> 0) in an array-backed heap. */
export const parentOf = (index: number): number => Math.floor((index - 1) / 2);

/** How deep index `index` sits in the tree: 0 for the root. */
export const depthOf = (index: number): number =>
  Math.floor(Math.log2(index + 1));

/** One index of a heap as it's drawn: in the array row and in the tree. */
export type HeapCell = {
  value: number;
  state: NodeState;
  /** Pointer names on this index, nearest first (shown on both views). */
  pointers: readonly string[];
};

/** Centre of the array row's cell `index`, for a heap whose first cell's top-left is `origin`. */
export function heapCellCenter(index: number, origin: Point): Point {
  return {
    x: origin.x + NODE_SIZE.w / 2 + index * PITCH,
    y: origin.y + NODE_SIZE.h / 2,
  };
}

/**
 * Centre of tree node `index` in a heap of `size` values. The tree is
 * complete, so each level `d` has `2^d` slots spread evenly across the width
 * its deepest level needs (each node centred over the slots of its
 * subtree), and nodes never overlap. It's centred under the array row, with
 * HEAP_TREE_GAP below the row's index labels.
 */
export function heapTreeCenter(
  index: number,
  size: number,
  origin: Point,
): Point {
  const deepest = depthOf(Math.max(0, size - 1));
  const span = 2 ** deepest * SLOT_PITCH;
  const rowMiddle = origin.x + (size * PITCH - ARRAY_GAP) / 2;
  const left = rowMiddle - span / 2;
  const depth = depthOf(index);
  const position = index - (2 ** depth - 1);
  const slotWidth = span / 2 ** depth;
  const rootTop = origin.y + NODE_SIZE.h + labelExtent(1) + HEAP_TREE_GAP;
  return {
    x: left + (position + 0.5) * slotWidth,
    y: rootTop + NODE_SIZE.h / 2 + depth * HEAP_LEVEL_HEIGHT,
  };
}

/**
 * Draws a heap's values in two views of the same array:
 * - the array row on top, like an array's (ids `cell-k`, index labels
 *   below, no spare slots);
 * - the complete binary tree below it (ids `tree-k`), with edges from
 *   parent to child and `root` above `tree-0`.
 * Each index's state and pointers show on both its cell and its tree node.
 */
export function heapScene(cells: readonly HeapCell[], origin: Point): Scene {
  const nodes: SceneNode[] = [];
  const edges: SceneEdge[] = [];
  cells.forEach(({ value, state, pointers }, k) => {
    nodes.push({
      id: `cell-${k}`,
      center: heapCellCenter(k, origin),
      value: String(value),
      state,
      above: [...pointers],
      below: [String(k)],
    });
  });
  cells.forEach(({ value, state, pointers }, k) => {
    nodes.push({
      id: `tree-${k}`,
      center: heapTreeCenter(k, cells.length, origin),
      value: String(value),
      state,
      above: k === 0 ? [...new Set(['root', ...pointers])] : [...pointers],
      below: [],
    });
    if (k > 0) edges.push({ from: `tree-${parentOf(k)}`, to: `tree-${k}` });
  });
  return { nodes, edges };
}

/**
 * A binary min-heap of numbers, stored in an array: index k's children are
 * at 2k + 1 and 2k + 2, and no value is smaller than its parent, so the
 * smallest is always at index 0. Targets are array indexes, and a state or
 * pointer on an index shows on both of its views.
 */
export class Heap extends Structure<number> {
  private readonly items: number[] = [];

  /** Builds the heap by pushing each of `values` in order. */
  constructor(values: readonly number[], options: StructureOptions = {}) {
    super(options);
    for (const value of values) this.push(value);
  }

  get size(): number {
    return this.items.length;
  }

  get(index: number): number {
    assertIndex(index, this.size, 'heap');
    return this.items[index];
  }

  /** The values in array order (a copy). */
  values(): number[] {
    return [...this.items];
  }

  /** The smallest value, or null when the heap is empty. */
  peek(): number | null {
    return this.items[0] ?? null;
  }

  /**
   * Adds `value` at the end, then sifts it up: while it's smaller than its
   * parent, they swap.
   */
  push(value: number): void {
    if (Number.isNaN(value))
      throw new RangeError('NaN cannot be ordered in a heap');
    const heap = this.items;
    heap.push(value);
    let index = heap.length - 1;
    while (index > 0 && heap[parentOf(index)] > heap[index]) {
      const parentIndex = parentOf(index);
      [heap[parentIndex], heap[index]] = [heap[index], heap[parentIndex]];
      index = parentIndex;
    }
  }

  /**
   * Removes and returns the smallest value: the last value moves to the
   * root, then sifts down, swapping with its smaller child (the left one on
   * a tie) while that child is smaller. Throws a RangeError when empty.
   */
  pop(): number {
    const heap = this.items;
    if (heap.length === 0)
      throw new RangeError('The heap is empty: there is nothing to pop');
    const smallest = heap[0];
    const last = heap.pop()!;
    this.forget(slotId(heap.length));
    if (heap.length === 0) return smallest;

    heap[0] = last;
    let index = 0;
    while (2 * index + 1 < heap.length) {
      const leftChild = 2 * index + 1;
      const rightChild = 2 * index + 2;
      let smallestChild = leftChild;
      if (rightChild < heap.length && heap[rightChild] < heap[leftChild])
        smallestChild = rightChild;
      if (heap[smallestChild] >= heap[index]) break;
      [heap[index], heap[smallestChild]] = [heap[smallestChild], heap[index]];
      index = smallestChild;
    }
    return smallest;
  }

  /**
   * Empties the heap (dropping every index's state and pointers), then
   * pushes `values` in order.
   */
  setValues(values: readonly number[]): void {
    for (const value of values) {
      if (Number.isNaN(value))
        throw new RangeError('NaN cannot be ordered in a heap');
    }
    for (let k = 0; k < this.size; k++) this.forget(slotId(k));
    this.items.length = 0;
    for (const value of values) this.push(value);
  }

  /**
   * Metadata is kept by index, under one id for both views of it. It's an
   * id of its own (`slot-k`), not either view's.
   */
  protected idOf(index: number): string {
    assertIndex(index, this.size, 'heap');
    return slotId(index);
  }

  layout(): Scene {
    return heapScene(
      this.items.map((value, k) => ({
        value,
        state: this.stateById(slotId(k)),
        pointers: this.labelsOn(slotId(k)),
      })),
      this.origin,
    );
  }
}

const slotId = (index: number) => `slot-${index}`;
