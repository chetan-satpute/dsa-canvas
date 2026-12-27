import type { Point } from '../canvas/camera';
import type { NodeState } from '../canvas/style/nodes';
import type { Scene } from './scene';

export type StructureOptions = {
  /** World position of the top-left of the structure's first node. */
  origin?: Point;
};

/**
 * Throws a RangeError unless `index` is a whole number in `0 … length - 1`.
 * `container` names the structure in the message ("array", "list").
 */
export function assertIndex(
  index: number,
  length: number,
  container: string,
): void {
  if (Number.isInteger(index) && index >= 0 && index < length) return;
  throw new RangeError(
    length === 0
      ? `Index ${index} is out of range: the ${container} is empty`
      : `Index ${index} is outside 0–${length - 1} of the ${container}`,
  );
}

/**
 * What every structure shares: a place in the world and the metadata the
 * canvas shows on top of the data (node states and named pointers).
 *
 * `Target` is how callers address a node: an index for arrays and lists, a
 * value for trees. Metadata is stored by node id, so it stays with the node
 * (not the position) when operations are added later.
 */
export abstract class Structure<Target> {
  origin: Point;
  /** Only states that differ from the node's fallback are stored. */
  private readonly states = new Map<string, NodeState>();
  /** Pointer name → node id, in the order they were placed. */
  private readonly pointers = new Map<string, string>();

  constructor({ origin = { x: 0, y: 0 } }: StructureOptions = {}) {
    this.origin = { ...origin };
  }

  /** How many nodes hold values (an array's spare slots don't count). */
  abstract get size(): number;

  /** The id of the node at `target`; throws a RangeError if there is none. */
  protected abstract idOf(target: Target): string;

  /** A drawable snapshot of the structure as it is now. */
  abstract layout(): Scene;

  /** A node's state when none has been set (e.g. `empty` for spare slots). */
  protected fallbackState(id: string): NodeState {
    void id;
    return 'default';
  }

  setState(target: Target, state: NodeState): void {
    const id = this.idOf(target);
    if (state === this.fallbackState(id)) this.states.delete(id);
    else this.states.set(id, state);
  }

  /** The state the node is drawn in. */
  stateOf(target: Target): NodeState {
    return this.stateById(this.idOf(target));
  }

  resetStates(): void {
    this.states.clear();
  }

  /**
   * Places pointer `name` on `target`, moving it if it is elsewhere. A moved
   * pointer stacks above the others already on its new node; placing it
   * where it already is changes nothing.
   */
  point(name: string, target: Target): void {
    if (!name.trim()) throw new RangeError('A pointer needs a name');
    const id = this.idOf(target);
    if (this.pointers.get(name) === id) return;
    this.pointers.delete(name);
    this.pointers.set(name, id);
  }

  /** Removes pointer `name`; returns whether it existed. */
  unpoint(name: string): boolean {
    return this.pointers.delete(name);
  }

  /** Drops the state and pointers of a node that no longer exists. */
  protected forget(id: string): void {
    this.states.delete(id);
    for (const [name, target] of this.pointers)
      if (target === id) this.pointers.delete(name);
  }

  protected stateById(id: string): NodeState {
    return this.states.get(id) ?? this.fallbackState(id);
  }

  /**
   * Labels above a node, nearest first: the structure's own labels (`head`,
   * `root`…), then its pointers, each name at most once.
   */
  protected labelsOn(id: string, own: readonly string[] = []): string[] {
    const labels = new Set(own);
    for (const [name, target] of this.pointers)
      if (target === id) labels.add(name);
    return [...labels];
  }
}
