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
 * with spare capacity, a linked list and a binary search tree, with a few
 * states and pointers set.
 */
export function createSampleStructures(): Structure<number>[] {
  const array = new ArrayStructure([4, 9, null, 2, 6], {
    capacity: ARRAY_CAPACITY,
    origin: { x: ARRAY_LEFT, y: -424 },
  });
  array.setState(0, 'visited');
  array.setState(1, 'visited');
  array.setState(3, 'active');
  array.point('i', 3);
  array.point('j', 3);
  array.point('size', 5);

  const list = new LinkedList([3, 8, 5, 12, 7], {
    origin: { x: -368, y: -224 },
  });
  list.setState(0, 'visited');
  list.setState(1, 'visited');
  list.setState(2, 'active');
  list.setState(3, 'comparing');
  list.setState(4, 'removed');
  list.point('curr', 2);

  const tree = new BinarySearchTree([50, 30, 70, 20, 40, 60, 80], {
    origin: { x: -384, y: -24 },
  });
  tree.setState(50, 'visited');
  tree.setState(70, 'active');
  tree.setState(60, 'comparing');

  return [array, list, tree];
}
