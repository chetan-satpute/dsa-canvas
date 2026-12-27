import type { NodeState } from '../../canvas/style/nodes';
import type { BstNode, BstShape } from '../../structures/BinarySearchTree';
import type { Call } from '../shared';

export type { BstNode, BstShape } from '../../structures/BinarySearchTree';

/** A node reference the code holds (`current`, `parent`…), by node id. */
export type TreePointer = { name: string; id: string };

/** One moment of a tree algorithm: everything needed to draw and explain it. */
export type TreeStep = {
  /** The line being run (1-based), or null once it's finished. */
  line: number | null;
  /** Every line of the statement being run (one, or several). */
  lines: number[];
  /** What's happening, in a sentence. */
  message: string;
  /** The calls in progress, outermost first. */
  calls: Call[];
  /**
   * The tree that places the nodes (laid out in order, its root labelled
   * `root`). It stays the tree as it was while links are being changed,
   * so nodes only move once the change is complete.
   */
  shape: BstShape;
  /** Every node with its links as the code has them now: the edges drawn. */
  links: readonly BstNode[];
  /** Node states other than `default`, by id. */
  states: Readonly<Record<string, NodeState>>;
  /** The node references the code holds, in the order it declares them. */
  pointers: readonly TreePointer[];
  /** The nodes this step is about, to keep in view. */
  focus: readonly string[];
};

/**
 * A tree a run changes, as plain nodes with their links by id. Nodes are
 * replaced, never changed, so the nodes a step took stay as they were.
 */
export class WorkingTree {
  rootId: string | null;
  private readonly byId: Map<string, BstNode>;

  constructor(shape: BstShape) {
    this.rootId = shape.rootId;
    this.byId = new Map(shape.nodes.map((node) => [node.id, node]));
  }

  /** A copy that changes separately. */
  clone(): WorkingTree {
    return new WorkingTree(this.shape());
  }

  node(id: string): BstNode {
    const node = this.byId.get(id);
    if (!node) throw new Error(`No node ${id}`);
    return node;
  }

  /** The value of node `id`, or null for no node. */
  value(id: string | null): number | null {
    return id === null ? null : this.node(id).value;
  }

  /** The child of node `id` on `side`. */
  child(id: string, side: Side): string | null {
    const node = this.node(id);
    return side === 'left' ? node.leftId : node.rightId;
  }

  add(node: BstNode): void {
    this.byId.set(node.id, node);
  }

  /** Points node `id`'s `side` link at `child`. */
  link(id: string, side: Side, child: string | null): void {
    const node = this.node(id);
    this.byId.set(
      id,
      side === 'left'
        ? { ...node, leftId: child }
        : { ...node, rightId: child },
    );
  }

  /** Every node, with its links as they are now. */
  links(): BstNode[] {
    return [...this.byId.values()];
  }

  /** The tree as it is now, from its root. */
  shape(): BstShape {
    return { rootId: this.rootId, nodes: this.links() };
  }
}

export type Side = 'left' | 'right';

/** A node as narration shows it: its value, or `null` for no node. */
export function nodeText(tree: WorkingTree, id: string | null): string {
  return id === null ? 'null' : String(tree.value(id));
}

/** What a step shows, before it's turned into a snapshot. */
export type StepDraft = {
  lines: number[];
  message: string;
  calls: readonly Call[];
  shape: BstShape;
  links: readonly BstNode[];
  /** The path walked. */
  visited?: Iterable<string>;
  /** The current node, or the one just written. */
  active?: string | null;
  /** The node whose value is being compared. */
  comparing?: string | null;
  /** The node on its way out. */
  removed?: string | null;
  /** Nodes a search went past without finding its target. */
  missed?: Iterable<string>;
  /** Node references by name, in the order the code declares them. */
  pointers?: readonly (readonly [string, string | null])[];
  focus: readonly (string | null)[];
};

/**
 * A snapshot of a step: copies of everything that changes, so later steps
 * never change it. A node in several roles takes the strongest: removed,
 * then comparing, then active, then missed, then visited. Null pointers and focus
 * entries (no node) are left out.
 */
export function treeStep(draft: StepDraft): TreeStep {
  const states: Record<string, NodeState> = {};
  for (const id of draft.visited ?? []) states[id] = 'visited';
  for (const id of draft.missed ?? []) states[id] = 'missed';
  const mark = (id: string | null | undefined, state: NodeState) => {
    if (id !== null && id !== undefined) states[id] = state;
  };
  mark(draft.active, 'active');
  mark(draft.comparing, 'comparing');
  mark(draft.removed, 'removed');
  return {
    line: draft.lines[0] ?? null,
    lines: [...draft.lines],
    message: draft.message,
    calls: draft.calls.map(({ name, args }) => ({
      name,
      args: args.map((arg) => ({ ...arg })),
    })),
    shape: draft.shape,
    links: [...draft.links],
    states,
    pointers: (draft.pointers ?? []).flatMap(([name, id]) =>
      id === null ? [] : [{ name, id }],
    ),
    focus: draft.focus.filter((id): id is string => id !== null),
  };
}

/** Every node id in `shape`, for a step about the whole tree. */
export const allIds = (shape: BstShape): string[] =>
  shape.nodes.map((node) => node.id);
