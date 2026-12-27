import type { StructureKind } from './catalog';

/** One input of an operation's sentence. */
export type OperationField = {
  name: 'index' | 'value';
  label: string;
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
  complexity: string;
};

const INDEX: OperationField = { name: 'index', label: 'Index' };
const VALUE: OperationField = { name: 'value', label: 'Value' };

/** The operations each kind of structure offers, in order. */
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
      id: 'remove',
      name: 'Remove',
      phrases: [{ text: 'Remove at', field: INDEX }],
    },
    {
      id: 'set',
      name: 'Set',
      phrases: [
        { text: 'Set', field: INDEX },
        { text: 'to', field: VALUE },
      ],
    },
  ],
  list: [
    {
      id: 'push-front',
      name: 'Push front',
      phrases: [{ text: 'Push', field: VALUE }, { text: 'to the front' }],
    },
    {
      id: 'push-back',
      name: 'Push back',
      phrases: [{ text: 'Push', field: VALUE }, { text: 'to the back' }],
    },
    {
      id: 'insert',
      name: 'Insert',
      phrases: [
        { text: 'Insert', field: VALUE },
        { text: 'at', field: INDEX },
      ],
    },
    {
      id: 'remove',
      name: 'Remove',
      phrases: [{ text: 'Remove at', field: INDEX }],
    },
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
  ],
};

/** The algorithms each kind of structure offers, in list order. */
export const ALGORITHMS: Record<StructureKind, readonly AlgorithmSpec[]> = {
  array: [
    {
      id: 'linear-search',
      name: 'Linear search',
      description: 'Check each slot in turn.',
      complexity: 'O(n)',
    },
    {
      id: 'binary-search',
      name: 'Binary search',
      description: 'Halve a sorted range each step.',
      complexity: 'O(log n)',
    },
    {
      id: 'bubble-sort',
      name: 'Bubble sort',
      description: 'Swap neighbours until nothing moves.',
      complexity: 'O(n²)',
    },
  ],
  list: [
    {
      id: 'search',
      name: 'Search',
      description: 'Follow next pointers until found.',
      complexity: 'O(n)',
    },
    {
      id: 'reverse',
      name: 'Reverse',
      description: 'Turn every next pointer around.',
      complexity: 'O(n)',
    },
    {
      id: 'find-middle',
      name: 'Find middle',
      description: 'A slow and a fast pointer.',
      complexity: 'O(n)',
    },
  ],
  bst: [
    {
      id: 'search',
      name: 'Search',
      description: 'Go left or right by comparison.',
      complexity: 'O(h)',
    },
    {
      id: 'in-order',
      name: 'In-order traversal',
      description: 'Left, node, right: sorted order.',
      complexity: 'O(n)',
    },
    {
      id: 'level-order',
      name: 'Level-order traversal',
      description: 'Level by level, with a queue.',
      complexity: 'O(n)',
    },
  ],
};
