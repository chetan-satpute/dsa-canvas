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

/** Space between neighbouring list nodes, where the edge runs. */
export const LIST_GAP = 64;

/** A singly linked list, laid out left to right. */
export class LinkedList extends Structure<number> {
  private head: ListNode | null = null;
  private count = 0;
  private nextId = 0;

  constructor(values: readonly Value[], options: StructureOptions = {}) {
    super(options);
    let tail: ListNode | null = null;
    for (const value of values) {
      const node: ListNode = { id: `node-${this.nextId++}`, value, next: null };
      if (tail) tail.next = node;
      else this.head = node;
      tail = node;
      this.count++;
    }
  }

  get size(): number {
    return this.count;
  }

  get(index: number): Value {
    return this.nodeAt(index).value;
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
