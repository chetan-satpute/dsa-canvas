import type { StructureKind } from './catalog';

/** One input of an operation's sentence. */
export type OperationField = {
  /** Unique within its operation: the key its value is read by. */
  name: string;
  /**
   * What it takes: a position, one value, or a comma-separated list of
   * values ("3, 1, 4").
   */
  kind: 'index' | 'value' | 'values';
  label: string;
  /** Example input, when the kind's usual one would read oddly. */
  placeholder?: string;
};

/**
 * A piece of an operation's sentence: some words, then optionally an input.
 * Phrases are the units a sentence wraps between, so a word never gets
 * separated from its input.
 */
export type Phrase = { text: string; field?: OperationField };

/** Something that changes a structure, written as a short sentence. */
export type OperationSpec = {
  id: string;
  /** Names the operation (its row, and its inputs for screen readers). */
  name: string;
  /** e.g. "Insert [value] at [index]". */
  phrases: readonly Phrase[];
  /** `danger` for operations that can't be undone, like deleting. */
  tone?: 'danger';
};

/** The inputs an operation asks for, in sentence order. */
export function fieldsOf(operation: OperationSpec): OperationField[] {
  return operation.phrases.flatMap((phrase) =>
    phrase.field ? [phrase.field] : [],
  );
}

/** Something to step through on a structure. */
export type AlgorithmSpec = {
  id: string;
  name: string;
  description: string;
  /** Time complexity in big-O notation. */
  time: string;
  /** Extra space it needs, in big-O notation. */
  space: string;
  /** Can be stepped through. The rest stay hidden until they're built. */
  ready?: true;
};

const INDEX: OperationField = { name: 'index', kind: 'index', label: 'Index' };
const VALUE: OperationField = { name: 'value', kind: 'value', label: 'Value' };
const VALUES: OperationField = {
  name: 'values',
  kind: 'values',
  label: 'Values',
};

const random: OperationSpec = {
  id: 'random',
  name: 'Random',
  phrases: [{ text: 'Replace with random values' }],
};

const deleteOp = (structure: string): OperationSpec => ({
  id: 'delete',
  name: 'Delete',
  phrases: [{ text: `Delete ${structure}` }],
  tone: 'danger',
});

/**
 * The operations each kind of structure offers, in order.
 *
 * A structure always has at least one node: an operation that would remove
 * the last one deletes the whole structure instead.
 */
export const OPERATIONS: Record<StructureKind, readonly OperationSpec[]> = {
  array: [
    {
      id: 'insert',
      name: 'Insert',
      phrases: [
        { text: 'Insert', field: VALUE },
        { text: 'at', field: INDEX },
      ],
    },
    {
      id: 'set-at',
      name: 'Set at',
      phrases: [
        { text: 'Set at', field: INDEX },
        { text: 'to', field: VALUE },
      ],
    },
    {
      id: 'remove',
      name: 'Remove',
      phrases: [{ text: 'Remove at', field: INDEX }],
    },
    { id: 'sort', name: 'Sort', phrases: [{ text: 'Sort ascending' }] },
    {
      id: 'set-array',
      name: 'Set array',
      phrases: [{ text: 'Set array to', field: VALUES }],
    },
    random,
    deleteOp('array'),
  ],
  list: [
    {
      id: 'insert-head',
      name: 'Insert head',
      phrases: [{ text: 'Insert', field: VALUE }, { text: 'at head' }],
    },
    {
      id: 'insert-after',
      name: 'Insert after',
      phrases: [
        { text: 'Insert', field: VALUE },
        {
          text: 'after',
          field: {
            name: 'after',
            kind: 'value',
            label: 'After',
            placeholder: '7',
          },
        },
      ],
    },
    {
      id: 'remove-value',
      name: 'Remove value',
      phrases: [{ text: 'Remove', field: VALUE }],
    },
    {
      id: 'set-list',
      name: 'Set list',
      phrases: [{ text: 'Set list to', field: VALUES }],
    },
    random,
    deleteOp('list'),
  ],
  bst: [
    {
      id: 'insert',
      name: 'Insert',
      phrases: [{ text: 'Insert', field: VALUE }],
    },
    {
      id: 'remove',
      name: 'Remove',
      phrases: [{ text: 'Remove', field: VALUE }],
    },
    {
      // Starts from an empty tree, so the input order sets the shape.
      id: 'insert-in-order',
      name: 'Insert in order',
      phrases: [{ text: 'Insert', field: VALUES }, { text: 'in order' }],
    },
    random,
    deleteOp('tree'),
  ],
  heap: [
    {
      id: 'set-heap',
      name: 'Set heap',
      phrases: [{ text: 'Set heap to', field: VALUES }],
    },
    random,
    deleteOp('heap'),
  ],
};

/** The algorithms each kind of structure offers, built or not, in order. */
export const ALGORITHMS: Record<StructureKind, readonly AlgorithmSpec[]> = {
  array: [
    {
      id: 'linear-search',
      name: 'Linear search',
      description: 'Check each value in turn.',
      time: 'O(n)',
      space: 'O(1)',
      ready: true,
    },
    {
      id: 'binary-search',
      name: 'Binary search',
      description: 'Halve a sorted range each step.',
      time: 'O(log n)',
      space: 'O(1)',
      ready: true,
    },
    {
      id: 'bubble-sort',
      name: 'Bubble sort',
      description: 'Swap neighbours until nothing moves.',
      time: 'O(n²)',
      space: 'O(1)',
      ready: true,
    },
    {
      id: 'selection-sort',
      name: 'Selection sort',
      description: 'Move the smallest left, one at a time.',
      time: 'O(n²)',
      space: 'O(1)',
      ready: true,
    },
    {
      id: 'insertion-sort',
      name: 'Insertion sort',
      description: 'Slide each value into the sorted part.',
      time: 'O(n²)',
      space: 'O(1)',
      ready: true,
    },
    {
      id: 'merge-sort',
      name: 'Merge sort',
      description: 'Sort each half, then merge them.',
      time: 'O(n log n)',
      space: 'O(n)',
      ready: true,
    },
    {
      id: 'quick-sort',
      name: 'Quick sort',
      description: 'Split around a pivot, then sort each side.',
      time: 'O(n log n)',
      space: 'O(log n)',
      ready: true,
    },
  ],
  list: [
    {
      id: 'search',
      name: 'Search',
      description: 'Follow next pointers until found.',
      time: 'O(n)',
      space: 'O(1)',
      ready: true,
    },
    {
      id: 'reverse',
      name: 'Reverse',
      description: 'Turn every next pointer around.',
      time: 'O(n)',
      space: 'O(1)',
      ready: true,
    },
    {
      id: 'insert-head',
      name: 'Insert head',
      description: 'Link a new node in front of the head.',
      time: 'O(1)',
      space: 'O(1)',
      ready: true,
    },
    {
      id: 'remove-value',
      name: 'Remove value',
      description: 'Find a value, then link around it.',
      time: 'O(n)',
      space: 'O(1)',
      ready: true,
    },
  ],
  bst: [
    {
      id: 'search',
      name: 'Search',
      description: 'Go left or right by comparison.',
      time: 'O(h)',
      space: 'O(1)',
      ready: true,
    },
    {
      id: 'insert',
      name: 'Insert',
      description: 'Walk down to a free spot and attach.',
      time: 'O(h)',
      space: 'O(1)',
      ready: true,
    },
    {
      id: 'remove',
      name: 'Remove',
      description: 'Unlink a node, keeping the order.',
      time: 'O(h)',
      space: 'O(1)',
      ready: true,
    },
  ],
  heap: [
    {
      id: 'push',
      name: 'Push',
      description: 'Add at the end, then swap up.',
      time: 'O(log n)',
      space: 'O(1)',
      ready: true,
    },
    {
      id: 'pop',
      name: 'Pop',
      description: 'Take the root, then sift the last down.',
      time: 'O(log n)',
      space: 'O(1)',
      ready: true,
    },
  ],
};

/** The algorithms a kind of structure can step through now, in order. */
export function readyAlgorithms(kind: StructureKind): AlgorithmSpec[] {
  return ALGORITHMS[kind].filter((algorithm) => algorithm.ready);
}
