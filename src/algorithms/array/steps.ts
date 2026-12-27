import type { NodeState } from '../../canvas/style/nodes';
import type { Value } from '../../structures/scene';
import type { Call } from '../shared';

/** An index variable pointing at a cell, e.g. `low` at 2. */
export type Pointer = { name: string; index: number };

/**
 * A value held in a variable (insertion sort's `current`, quick sort's
 * `pivot`), drawn as its own captioned cell below the array, under
 * `column`.
 */
export type Held = {
  name: string;
  value: Value;
  column: number;
  state: NodeState;
};

/** One moment of an array algorithm: everything needed to draw and explain it. */
export type ArrayStep = {
  /** Every line of the statement being run (1-based), or none once done. */
  lines: number[];
  /** What's happening, in a sentence. */
  message: string;
  /** The array's values right now. */
  values: Value[];
  /** One per value. */
  states: NodeState[];
  /** Index variables on cells that exist (ones past either end are left out). */
  pointers: Pointer[];
  /** A value held in a variable, if the algorithm has one now. */
  held: Held | null;
  /** The calls in progress, outermost first. */
  calls: Call[];
  /** The final step: the run is complete. */
  last: boolean;
};

export type StepParts = {
  lines: readonly number[];
  message: string;
  values: readonly Value[];
  /** Defaults to every cell `default`. */
  states?: readonly NodeState[];
  pointers?: readonly Pointer[];
  held?: Held | null;
  calls?: readonly Call[];
  last?: boolean;
};

/**
 * A step snapshot from the algorithm's live state: everything is copied,
 * so later changes never reach it. Pointers off the array are dropped.
 */
export function arrayStep(parts: StepParts): ArrayStep {
  const size = parts.values.length;
  return {
    lines: [...parts.lines],
    message: parts.message,
    values: [...parts.values],
    states: parts.states
      ? [...parts.states]
      : new Array<NodeState>(size).fill('default'),
    pointers: (parts.pointers ?? [])
      .filter((p) => p.index >= 0 && p.index < size)
      .map((p) => ({ ...p })),
    held: parts.held ? { ...parts.held } : null,
    calls: (parts.calls ?? []).map(({ name, args }) => ({
      name,
      args: args.map((arg) => ({
        name: arg.name,
        value: Array.isArray(arg.value) ? [...arg.value] : arg.value,
      })),
    })),
    last: parts.last ?? false,
  };
}

/** A condition check as narrated: `low <= high (0 <= 4): true`. */
export const check = (
  expression: string,
  values: string,
  result: boolean,
): string => `${expression} (${values}): ${result}`;
