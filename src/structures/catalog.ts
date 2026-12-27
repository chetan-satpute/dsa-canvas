import type { Point } from '../canvas/camera';
import { ArrayStructure } from './ArrayStructure';
import { BinarySearchTree } from './BinarySearchTree';
import { Heap } from './Heap';
import { LinkedList } from './LinkedList';
import type { Structure } from './Structure';

export type StructureKind = 'array' | 'list' | 'bst' | 'heap';

export type CatalogEntry = {
  kind: StructureKind;
  name: string;
  description: string;
  /** A new structure with starter values, its first node's top-left at `origin`. */
  create: (origin?: Point) => Structure<number>;
};

/** The structures the sidebar can add, in the order it lists them. */
export const STRUCTURE_CATALOG: readonly CatalogEntry[] = [
  {
    kind: 'array',
    name: 'Array',
    description: 'Indexed from 0, doubles when full',
    create: (origin) =>
      new ArrayStructure([7, 2, 9, 4], { capacity: 6, origin }),
  },
  {
    kind: 'list',
    name: 'Linked list',
    description: 'Nodes joined by next pointers',
    create: (origin) => new LinkedList([4, 8, 15], { origin }),
  },
  {
    kind: 'bst',
    name: 'Binary search tree',
    description: 'Smaller left, larger right',
    create: (origin) => new BinarySearchTree([8, 3, 10, 1, 6, 14], { origin }),
  },
  {
    kind: 'heap',
    name: 'Heap',
    description: 'Smallest on top, kept in an array',
    create: (origin) => new Heap([5, 9, 2, 7, 4, 8], { origin }),
  },
];

/** Which kind of structure `item` is, or null if it isn't one of ours. */
export function kindOf(item: unknown): StructureKind | null {
  if (item instanceof ArrayStructure) return 'array';
  if (item instanceof LinkedList) return 'list';
  if (item instanceof BinarySearchTree) return 'bst';
  if (item instanceof Heap) return 'heap';
  return null;
}
