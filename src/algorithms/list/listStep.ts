import type { NodeState } from '../../canvas/style/nodes';
import type { ListNodeSnapshot } from '../../structures/LinkedList';
import type { Value } from '../../structures/scene';
import { type Call, show } from '../shared';

/** One node as a step of a list run shows it. */
export type ListNodeView = {
  id: string;
  value: Value;
  /** The id its `next` points to at this step, or null. */
  next: string | null;
  /**
   * Its place left to right, in node widths and gaps: 0 is where the
   * list's first node sits, -1 the space left of it (a new head).
   */
  column: number;
  /** Lowered out of the row: unlinked from the list, about to go. */
  dropped: boolean;
};

/** A variable pointing at a node, named as in the code. */
export type ListPointer = { name: string; id: string };

/** One moment of a list run: everything needed to draw and explain it. */
export type ListStep = {
  /** Every line of the statement being run (1-based); none at the end. */
  lines: number[];
  /** What's happening, in a sentence. */
  message: string;
  /** The final step: the run is complete. */
  last: boolean;
  /** The calls in progress, outermost first. */
  calls: Call[];
  /** Every node, left to right (by column). */
  nodes: ListNodeView[];
  /** The node `list.head` points to, or null. */
  head: string | null;
  /** The code's node variables that point at a node now. */
  pointers: ListPointer[];
  /** Node states other than `default`, by id. */
  states: Readonly<Record<string, NodeState>>;
  /** The nodes this step is about, to keep in view. */
  focus: string[];
  /** On the last step of a search or remove: whether the value was there. */
  found?: boolean;
};

/**
 * The working state of a list run, from which each step takes a snapshot.
 * Generators change it as the code runs; snapshots copy everything, so a
 * later change never touches an earlier step.
 */
export class ListModel {
  head: string | null;
  private readonly views: ListNodeView[];
  private readonly byId = new Map<string, ListNodeView>();
  /** Name → node id; Map order keeps a pointer's place as it moves. */
  private readonly pointers = new Map<string, string>();
  private readonly states = new Map<string, NodeState>();
  private readonly call: Call;

  /**
   * A model of the list `nodes` (in list order, as LinkedList.nodes()
   * gives them) inside a call of `name`, which takes the list and then
   * `args`.
   */
  constructor(
    nodes: readonly ListNodeSnapshot[],
    name: string,
    args: Call['args'] = [],
  ) {
    this.views = nodes.map(({ id, value, nextId }, column) => ({
      id,
      value,
      next: nextId,
      column,
      dropped: false,
    }));
    for (const view of this.views) this.byId.set(view.id, view);
    this.head = nodes[0]?.id ?? null;
    this.call = { name, args };
  }

  private view(id: string): ListNodeView {
    const view = this.byId.get(id);
    if (!view) throw new Error(`No node ${id}`);
    return view;
  }

  value(id: string): Value {
    return this.view(id).value;
  }

  nextOf(id: string): string | null {
    return this.view(id).next;
  }

  setNext(id: string, next: string | null): void {
    this.view(id).next = next;
  }

  /** Adds a node with no next, in the space left of every other node. */
  add(id: string, value: Value): void {
    const column = this.views.length ? this.views[0].column - 1 : 0;
    const view = { id, value, next: null, column, dropped: false };
    this.views.unshift(view);
    this.byId.set(id, view);
  }

  /** Lowers a node out of the row: it's been unlinked. */
  drop(id: string): void {
    this.view(id).dropped = true;
  }

  /** Points `name` at node `id`, or nowhere for null (not shown). */
  point(name: string, id: string | null): void {
    if (id === null) this.pointers.delete(name);
    else this.pointers.set(name, id);
  }

  /** Puts node `id` in `state`. */
  setState(id: string, state: NodeState): void {
    if (state === 'default') this.states.delete(id);
    else this.states.set(id, state);
  }

  /** The values from the head, following next pointers, as a call shows them. */
  values(): Value[] {
    const values: Value[] = [];
    const seen = new Set<string>();
    for (
      let id = this.head;
      id !== null && !seen.has(id);
      id = this.nextOf(id)
    ) {
      seen.add(id);
      values.push(this.value(id));
    }
    return values;
  }

  /** A node variable in narration: `node 4`, or `null`. */
  describe(id: string | null): string {
    return id === null ? 'null' : `node ${show(this.value(id))}`;
  }

  /** A snapshot inside the call, on `lines`, about the nodes in `focus`. */
  step(
    lines: number[],
    message: string,
    focus: readonly (string | null)[],
  ): ListStep {
    return this.snapshot(lines, message, focus, [
      {
        name: this.call.name,
        args: [{ name: 'list', value: this.values() }, ...this.call.args],
      },
    ]);
  }

  /**
   * The last step: the call has returned, so its variables are gone; states
   * stay, to show the result. Frames every node.
   */
  done(message: string, found?: boolean): ListStep {
    this.pointers.clear();
    const step = this.snapshot(
      [],
      `Done: ${message}`,
      this.views.map((v) => v.id),
      [],
    );
    step.last = true;
    if (found !== undefined) step.found = found;
    return step;
  }

  private snapshot(
    lines: number[],
    message: string,
    focus: readonly (string | null)[],
    calls: Call[],
  ): ListStep {
    return {
      lines: [...lines],
      message,
      last: false,
      calls,
      nodes: this.views.map((view) => ({ ...view })),
      head: this.head,
      pointers: [...this.pointers].map(([name, id]) => ({ name, id })),
      states: Object.fromEntries(this.states),
      focus: focus.filter((id): id is string => id !== null),
    };
  }
}
