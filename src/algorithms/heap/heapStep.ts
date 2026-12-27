import type { NodeState } from '../../canvas/style/nodes';
import type { Call } from '../shared';

/** An index variable pointing into the heap, e.g. `index` at 2. */
export type HeapPointer = { name: string; index: number };

/** One moment of a heap run: everything needed to draw and explain it. */
export type HeapStep = {
  /** The line being run (1-based), or null once it's finished. */
  line: number | null;
  /** Every line of the statement being run (one, or several). */
  lines: number[];
  /** What's happening, in a sentence. */
  message: string;
  /**
   * The heap's array as drawn: index k is both `cell-k` and `tree-k`. A
   * value just taken off the end can still be drawn (as `removed`) past
   * the heap's real end.
   */
  values: number[];
  /** One per drawn value. */
  states: NodeState[];
  /** Index variables, each on a drawn index (others aren't shown). */
  pointers: HeapPointer[];
  /** The indexes this step is about; none means the whole heap. */
  focus: number[];
  /** The calls in progress, outermost first. */
  calls: Call[];
};

/** What a step draws on top of the values. */
export type HeapMarks = {
  states?: readonly (readonly [number, NodeState])[];
  pointers?: readonly HeapPointer[];
  focus?: readonly number[];
};

/** Lookups from a program's code labels to line numbers. */
export type CodeLookup<L extends string> = {
  lineOf: (label: L) => number;
  linesOf: (label: L) => number[];
};

/**
 * A snapshot step, copied so later changes can't reach it. Pointers and
 * focus outside the drawn values are dropped.
 */
export function heapStep<L extends string>(
  code: CodeLookup<L>,
  line: L | null,
  message: string,
  values: readonly number[],
  { states = [], pointers = [], focus = [] }: HeapMarks,
  calls: readonly Call[],
): HeapStep {
  const drawn = (index: number) => index >= 0 && index < values.length;
  const stateList: NodeState[] = values.map(() => 'default');
  for (const [index, state] of states)
    if (drawn(index)) stateList[index] = state;
  return {
    line: line ? code.lineOf(line) : null,
    lines: line ? code.linesOf(line) : [],
    message,
    values: [...values],
    states: stateList,
    pointers: pointers.filter((p) => drawn(p.index)).map((p) => ({ ...p })),
    focus: [...new Set(focus.filter(drawn))],
    calls: calls.map(({ name, args }) => ({
      name,
      args: args.map((arg) => ({
        name: arg.name,
        value: Array.isArray(arg.value) ? [...arg.value] : arg.value,
      })),
    })),
  };
}
