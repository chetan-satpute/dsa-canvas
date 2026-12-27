import { ARRAY_GAP, NODE_SIZE, type NodeState } from '../canvas/style/nodes';
import { displayValue, type Scene, type Value } from './scene';
import { assertIndex, Structure, type StructureOptions } from './Structure';

/** The most slots an array may have: more can't usefully be drawn. */
export const MAX_CAPACITY = 10_000;

/**
 * Sort order for values: numbers ascending, then text, then missing values
 * last.
 */
export function compareValues(a: Value, b: Value): number {
  if (a === null || b === null) return a === b ? 0 : a === null ? 1 : -1;
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  if (typeof a === 'number') return -1;
  if (typeof b === 'number') return 1;
  return a.localeCompare(b);
}

export type ArrayOptions = StructureOptions & {
  /** Number of slots; defaults to the number of values. */
  capacity?: number;
};

/**
 * A dynamic array. The values fill the first slots; the rest are spare
 * capacity, drawn as empty cells. Inserting into a full array doubles its
 * capacity. Named to avoid the global `Array`.
 */
export class ArrayStructure extends Structure<number> {
  private slots: number;
  private readonly items: Value[];

  constructor(
    values: readonly Value[],
    { capacity = values.length, ...options }: ArrayOptions = {},
  ) {
    super(options);
    if (
      !Number.isInteger(capacity) ||
      capacity < 0 ||
      capacity > MAX_CAPACITY
    ) {
      throw new RangeError(
        `Capacity must be a whole number from 0 to ${MAX_CAPACITY}, got ${capacity}`,
      );
    }
    if (values.length > capacity) {
      throw new RangeError(
        `${values.length} values don't fit in capacity ${capacity}`,
      );
    }
    this.slots = capacity;
    this.items = [...values];
  }

  /** Number of slots, used or spare. */
  get capacity(): number {
    return this.slots;
  }

  /** Number of slots in use. */
  get size(): number {
    return this.items.length;
  }

  get(index: number): Value {
    assertIndex(index, this.size, 'array');
    return this.items[index];
  }

  /**
   * Puts `value` at `index` (0 to size), shifting later values one slot
   * right. A full array first doubles its capacity, as a dynamic array
   * does, up to MAX_CAPACITY; past that it throws a RangeError.
   */
  insert(index: number, value: Value): void {
    assertIndex(index, this.size + 1, 'array');
    if (this.size === this.slots) {
      if (this.slots === MAX_CAPACITY) {
        throw new RangeError(
          `The array is full: it can't grow past ${MAX_CAPACITY} slots`,
        );
      }
      this.slots = Math.min(Math.max(1, this.slots * 2), MAX_CAPACITY);
    }
    this.items.splice(index, 0, value);
  }

  /** Removes the value at `index`, shifting later values one slot left. */
  removeAt(index: number): void {
    assertIndex(index, this.size, 'array');
    this.items.splice(index, 1);
  }

  /** Replaces the value at `index`. */
  set(index: number, value: Value): void {
    assertIndex(index, this.size, 'array');
    this.items[index] = value;
  }

  /** Sorts the values in place, ascending (see compareValues). */
  sort(): void {
    this.items.sort(compareValues);
  }

  /**
   * Replaces every value. The capacity stays, growing only if the values
   * need more slots.
   */
  setValues(values: readonly Value[]): void {
    if (values.length > MAX_CAPACITY) {
      throw new RangeError(
        `${values.length} values don't fit: the most is ${MAX_CAPACITY}`,
      );
    }
    this.items.splice(0, this.items.length, ...values);
    this.slots = Math.max(this.slots, values.length);
  }

  /** Every slot, spare ones included, can carry state and pointers. */
  protected idOf(index: number): string {
    assertIndex(index, this.capacity, 'array');
    return `cell-${index}`;
  }

  /** Spare slots are drawn empty unless given a state. */
  protected fallbackState(id: string): NodeState {
    return Number(id.slice('cell-'.length)) < this.size ? 'default' : 'empty';
  }

  layout(): Scene {
    const pitch = NODE_SIZE.w + ARRAY_GAP;
    const nodes = Array.from({ length: this.capacity }, (_, i) => {
      const id = `cell-${i}`;
      const used = i < this.size;
      return {
        id,
        center: {
          x: this.origin.x + NODE_SIZE.w / 2 + i * pitch,
          y: this.origin.y + NODE_SIZE.h / 2,
        },
        value: used ? displayValue(this.items[i]) : null,
        // An explicit state wins, so a spare slot can be highlighted (e.g.
        // where an insert will land).
        state: this.stateById(id),
        above: this.labelsOn(id),
        below: [String(i)],
      };
    });
    return { nodes, edges: [] };
  }
}
