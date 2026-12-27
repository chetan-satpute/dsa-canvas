import { ArrayStructure } from '../structures/ArrayStructure';
import { BinarySearchTree } from '../structures/BinarySearchTree';
import { LinkedList } from '../structures/LinkedList';
import type { Structure } from '../structures/Structure';
import { ARRAY_GAP, NODE_SIZE } from './style/nodes';

const ARRAY_CAPACITY = 8;
/** Left edge of the array, so the whole row is centered on the origin. */
const ARRAY_LEFT =
  -(ARRAY_CAPACITY * NODE_SIZE.w + (ARRAY_CAPACITY - 1) * ARRAY_GAP) / 2;

/**
 * Placeholder structures shown until there's a way to create them: an array
 * with spare capacity, a linked list and a binary search tree. They're plain
 * structures: no visualisation states or pointers, which belong to a running
 * operation or algorithm.
 */
export function createSampleStructures(): Structure<number>[] {
  const array = new ArrayStructure([4, 9, null, 2, 6], {
    capacity: ARRAY_CAPACITY,
    origin: { x: ARRAY_LEFT, y: -424 },
  });

  const list = new LinkedList([3, 8, 5, 12, 7], {
    origin: { x: -368, y: -224 },
  });

  const tree = new BinarySearchTree([50, 30, 70, 20, 40, 60, 80], {
    origin: { x: -384, y: -24 },
  });

  return [array, list, tree];
}
