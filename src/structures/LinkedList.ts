import { NODE_SIZE } from '../canvas/style/nodes';
import {
  displayValue,
  type Scene,
  type SceneEdge,
  type SceneNode,
  type Value,
} from './scene';
import { assertIndex, Structure, type StructureOptions } from './Structure';

type ListNode = { id: string; value: Value; next: ListNode | null };

/** One node of a list as `nodes()` gives it: a plain copy. */
export type ListNodeSnapshot = {
  id: string;
  value: Value;
  /** The id of the node after it, or null for the tail. */
  nextId: string | null;
};

/** Space between neighbouring list nodes, where the edge runs. */
export const LIST_GAP = 64;

/** A singly linked list, laid out left to right. */
export class LinkedList extends Structure<number> {
  private head: ListNode | null = null;
  private count = 0;
  private nextId = 0;

  constructor(values: readonly Value[], options: StructureOptions = {}) {
    super(options);
    this.build(values);
  }

  get size(): number {
    return this.count;
  }

  get(index: number): Value {
    return this.nodeAt(index).value;
  }

  /** Adds `value` as the new head. */
  insertHead(value: Value): void {
    this.head = { id: this.newId(), value, next: this.head };
    this.count++;
  }

  /**
   * Adds `value` right after the first node holding `target`. Throws a
   * RangeError if no node holds it.
   */
  insertAfter(target: Value, value: Value): void {
    let node = this.head;
    while (node && node.value !== target) node = node.next;
    if (!node) throw new RangeError(`${String(target)} is not in the list`);
    node.next = { id: this.newId(), value, next: node.next };
    this.count++;
  }

  /**
   * Unlinks the first node holding `value`. Throws a RangeError if no node
   * holds it.
   */
  removeValue(value: Value): void {
    let previous: ListNode | null = null;
    let node = this.head;
    while (node && node.value !== value) {
      previous = node;
      node = node.next;
    }
    if (!node) throw new RangeError(`${String(value)} is not in the list`);
    if (previous) previous.next = node.next;
    else this.head = node.next;
    this.count--;
    this.forget(node.id);
  }

  /**
   * Reverses the list in place: the same nodes, keeping their ids (and so
   * their states and pointers), relinked back to front.
   */
  reverse(): void {
    let previous: ListNode | null = null;
    let current = this.head;
    while (current) {
      const next: ListNode | null = current.next;
      current.next = previous;
      previous = current;
      current = next;
    }
    this.head = previous;
  }

  /** A snapshot of the nodes in list order, each with its next node's id. */
  nodes(): ListNodeSnapshot[] {
    const nodes: ListNodeSnapshot[] = [];
    for (let node = this.head; node; node = node.next)
      nodes.push({
        id: node.id,
        value: node.value,
        nextId: node.next?.id ?? null,
      });
    return nodes;
  }

  /** The id the next node added (by insertHead, insertAfter…) will get. */
  nextNodeId(): string {
    return `node-${this.nextId}`;
  }

  /** Replaces every node with new ones holding `values`, in order. */
  setValues(values: readonly Value[]): void {
    for (let node = this.head; node; node = node.next) this.forget(node.id);
    this.head = null;
    this.count = 0;
    this.build(values);
  }

  private build(values: readonly Value[]): void {
    let tail: ListNode | null = null;
    for (const value of values) {
      const node: ListNode = { id: this.newId(), value, next: null };
      if (tail) tail.next = node;
      else this.head = node;
      tail = node;
      this.count++;
    }
  }

  /** Ids are never reused, so a new node can't inherit an old one's state. */
  private newId(): string {
    const id = this.nextNodeId();
    this.nextId++;
    return id;
  }

  /** Indexes resolve to node ids, so metadata follows the node. */
  protected idOf(index: number): string {
    return this.nodeAt(index).id;
  }

  private nodeAt(index: number): ListNode {
    assertIndex(index, this.count, 'list');
    let node = this.head!;
    for (let i = 0; i < index; i++) node = node.next!;
    return node;
  }

  layout(): Scene {
    const pitch = NODE_SIZE.w + LIST_GAP;
    const nodes: SceneNode[] = [];
    const edges: SceneEdge[] = [];
    let index = 0;
    for (let node = this.head; node; node = node.next, index++) {
      const auto = [
        ...(index === 0 ? ['head'] : []),
        ...(index === this.count - 1 ? ['tail'] : []),
      ];
      nodes.push({
        id: node.id,
        center: {
          x: this.origin.x + NODE_SIZE.w / 2 + index * pitch,
          y: this.origin.y + NODE_SIZE.h / 2,
        },
        value: displayValue(node.value),
        state: this.stateById(node.id),
        above: this.labelsOn(node.id, auto),
        below: [],
      });
      if (node.next) edges.push({ from: node.id, to: node.next.id });
    }
    return { nodes, edges };
  }
}
