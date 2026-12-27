import { ArrayStructure, MAX_CAPACITY } from './ArrayStructure';
import { BinarySearchTree } from './BinarySearchTree';
import { Heap } from './Heap';
import { LinkedList } from './LinkedList';
import type { Structure } from './Structure';

/** Values are whole numbers this size or smaller, so they fit in a node. */
export const VALUE_LIMIT = 999;
/** The most values one list input ("3, 1, 4") may hold. */
export const MAX_VALUES = 64;
/** Random values are drawn from 1 to this. */
export const RANDOM_MAX = 99;

/** What running an operation did. */
export type OperationResult =
  | {
      ok: true;
      /** The structure is gone: deleted, or its last node was removed. */
      deleted: boolean;
    }
  | {
      ok: false;
      /** Says what to fix, in plain words. */
      error: string;
      /** The input the error is about, when it's about one. */
      field?: string;
    };

/** An input that can't be used; `field` says which. */
export class InputError extends Error {
  readonly field?: string;

  constructor(message: string, field?: string) {
    super(message);
    this.field = field;
  }
}

/**
 * A whole number in −999…999, from what was typed in `field`. The minus
 * sign our messages show (U+2212) counts as a minus too.
 */
export function parseValue(text: string, field = 'value'): number {
  const trimmed = text.trim().replace(/^\u2212/, '-');
  if (trimmed === '') throw new InputError('Enter a value', field);
  if (!/^[-+]?\d+$/.test(trimmed))
    throw new InputError(`Use a whole number, not “${trimmed}”`, field);
  const value = Number(trimmed);
  if (Math.abs(value) > VALUE_LIMIT)
    throw new InputError(
      `Use a number from −${VALUE_LIMIT} to ${VALUE_LIMIT}`,
      field,
    );
  return value === 0 ? 0 : value; // never −0
}

/** A position (0, 1, 2…); whether it exists is the structure's call. */
export function parseIndex(text: string, field = 'index'): number {
  const trimmed = text.trim();
  if (trimmed === '') throw new InputError('Enter an index', field);
  if (!/^\+?\d+$/.test(trimmed))
    throw new InputError('Use an index of 0 or more', field);
  return Number(trimmed);
}

/**
 * Values typed as a list: separated by commas, spaces or both
 * ("3, 1, 4"). At least one, at most MAX_VALUES.
 */
export function parseValues(text: string, field = 'values'): number[] {
  const parts = text.split(/[\s,]+/).filter(Boolean);
  if (parts.length === 0)
    throw new InputError('Enter values, like 3, 1, 4', field);
  if (parts.length > MAX_VALUES)
    throw new InputError(`Use at most ${MAX_VALUES} values`, field);
  return parts.map((part) => parseValue(part, field));
}

/**
 * `count` whole numbers from 1 to RANDOM_MAX, in random order: all
 * different, until `count` is past RANDOM_MAX and some must repeat.
 * `random` returns numbers in [0, 1), like Math.random.
 */
export function randomValues(
  count: number,
  random: () => number = Math.random,
): number[] {
  const pool = Array.from({ length: RANDOM_MAX }, (_, i) => i + 1);
  const n = Math.max(0, Math.min(count, RANDOM_MAX));
  // A partial Fisher–Yates shuffle: the first n slots end up random.
  for (let i = 0; i < n; i++) {
    const j = i + Math.floor(random() * (pool.length - i));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const extra = Array.from(
    { length: Math.max(0, count - RANDOM_MAX) },
    () => 1 + Math.floor(random() * RANDOM_MAX),
  );
  return [...pool.slice(0, n), ...extra];
}

/**
 * Runs `structure`'s operation `id` (from OPERATIONS) with what was typed
 * in its fields (by field name). Inputs are checked before anything
 * changes, and a structure never stays empty: if the operation removed its
 * last node, the result says it's deleted.
 *
 * Throws only for an id the structure doesn't offer, which is a bug.
 */
export function runOperation(
  structure: Structure<number>,
  id: string,
  inputs: Readonly<Record<string, string>>,
  random: () => number = Math.random,
): OperationResult {
  if (id === 'delete') return { ok: true, deleted: true };
  const text = (field: string) => inputs[field] ?? '';
  let change: Change | undefined;
  try {
    change = pickOperation(structure, id, text, random);
    change.apply();
  } catch (error) {
    if (error instanceof InputError)
      return { ok: false, error: error.message, field: error.field };
    if (error instanceof RangeError)
      return { ok: false, error: error.message, field: change?.blame };
    throw error;
  }
  return { ok: true, deleted: structure.size === 0 };
}

/**
 * A change ready to make, and the field to point at if the structure
 * refuses it (an index out of range, a value that isn't there).
 */
type Change = { apply: () => void; blame?: string };

/**
 * Parses the inputs for one operation (throwing InputError) and returns
 * the change to make. Parsing happens first, so bad input changes nothing.
 */
function pickOperation(
  structure: Structure<number>,
  id: string,
  text: (field: string) => string,
  random: () => number,
): Change {
  const randoms = () => randomValues(Math.max(1, structure.size), random);

  if (structure instanceof ArrayStructure) {
    switch (id) {
      case 'insert': {
        const value = parseValue(text('value'));
        const index = parseIndex(text('index'));
        return {
          apply: () => structure.insert(index, value),
          // An array too big to grow isn't the index's fault.
          blame: structure.size < MAX_CAPACITY ? 'index' : undefined,
        };
      }
      case 'set-at': {
        const index = parseIndex(text('index'));
        const value = parseValue(text('value'));
        return { apply: () => structure.set(index, value), blame: 'index' };
      }
      case 'remove': {
        const index = parseIndex(text('index'));
        return { apply: () => structure.removeAt(index), blame: 'index' };
      }
      case 'sort':
        return { apply: () => structure.sort() };
      case 'set-array': {
        const values = parseValues(text('values'));
        return { apply: () => structure.setValues(values) };
      }
      case 'random': {
        const values = randoms();
        return { apply: () => structure.setValues(values) };
      }
    }
  }

  if (structure instanceof LinkedList) {
    switch (id) {
      case 'insert-head': {
        const value = parseValue(text('value'));
        return { apply: () => structure.insertHead(value) };
      }
      case 'insert-after': {
        const value = parseValue(text('value'));
        const after = parseValue(text('after'), 'after');
        return {
          apply: () => structure.insertAfter(after, value),
          blame: 'after',
        };
      }
      case 'remove-value': {
        const value = parseValue(text('value'));
        return { apply: () => structure.removeValue(value), blame: 'value' };
      }
      case 'set-list': {
        const values = parseValues(text('values'));
        return { apply: () => structure.setValues(values) };
      }
      case 'random': {
        const values = randoms();
        return { apply: () => structure.setValues(values) };
      }
    }
  }

  if (structure instanceof BinarySearchTree) {
    switch (id) {
      case 'insert': {
        const value = parseValue(text('value'));
        return {
          apply: () => {
            if (!structure.insert(value))
              throw new InputError(`${value} is already in the tree`, 'value');
          },
        };
      }
      case 'remove': {
        const value = parseValue(text('value'));
        return { apply: () => structure.remove(value), blame: 'value' };
      }
      case 'insert-in-order': {
        const values = parseValues(text('values'));
        return { apply: () => structure.setValues(values) };
      }
      case 'random': {
        const values = randoms();
        return { apply: () => structure.setValues(values) };
      }
    }
  }

  if (structure instanceof Heap) {
    switch (id) {
      case 'set-heap': {
        const values = parseValues(text('values'));
        return { apply: () => structure.setValues(values) };
      }
      case 'random': {
        const values = randoms();
        return { apply: () => structure.setValues(values) };
      }
    }
  }

  throw new Error(`No operation “${id}” for this structure`);
}
