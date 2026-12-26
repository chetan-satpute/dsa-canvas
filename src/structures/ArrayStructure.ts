import { ARRAY_GAP, NODE_SIZE, type NodeState } from '../canvas/style/nodes';
import { displayValue, type Scene, type Value } from './scene';
import { assertIndex, Structure, type StructureOptions } from './Structure';

/** The most slots an array may have: more can't usefully be drawn. */
export const MAX_CAPACITY = 10_000;

export type ArrayOptions = StructureOptions & {
  /** Number of slots; defaults to the number of values. */
  capacity?: number;
};

/**
 * A fixed-capacity array. The values fill the first slots; the rest are
 * spare capacity, drawn as empty cells. Named to avoid the global `Array`.
 */
export class ArrayStructure extends Structure<number> {
  readonly capacity: number;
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
    this.capacity = capacity;
    this.items = [...values];
  }

  /** Number of slots in use. */
  get size(): number {
    return this.items.length;
  }

  get(index: number): Value {
    assertIndex(index, this.size, 'array');
    return this.items[index];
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
