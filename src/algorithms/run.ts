import type { Rect } from '../canvas/style/geometry';
import type { OperationField } from '../structures/capabilities';
import { InputError } from '../structures/operations';
import type { Scene } from '../structures/scene';
import type { Structure } from '../structures/Structure';

/** What a run step draws, and the part of it worth keeping in view. */
export type RunPicture = { scene: Scene; focus: Rect | null };

/** One step of a run, ready for the page and the canvas. */
export type RunStep = {
  /** The code lines to shade (1-based): a statement's, or none. */
  lines: number[];
  /** What's happening, in a sentence (read out to screen readers). */
  message: string;
  /** The final step: the run is complete. */
  last: boolean;
  /** The calls in progress as signatures, outermost first. */
  calls: string[];
  /**
   * The structure as this step draws it, at the structure's current
   * position (so it follows a drag), and the part to keep in view.
   */
  picture: () => RunPicture;
};

/** What finishing a run did to its structure. */
export type FinishResult = {
  /** The structure is gone: the run removed its last node. */
  deleted: boolean;
};

/**
 * An algorithm stepping through one structure. It only goes forward, and
 * leaves the structure alone until `finish`.
 */
export type AlgorithmRun = {
  /** The next step; once at the last, the last again. */
  next: () => RunStep;
  /**
   * Applies the result to the structure, if the run got to its end (a sort
   * leaves it sorted, an insert inserts); a search changes nothing.
   */
  finish: () => FinishResult;
};

/** Starting a run: the run, or why it can't start. */
export type StartResult =
  | { ok: true; run: AlgorithmRun }
  | {
      ok: false;
      /** Says what to fix, in plain words. */
      error: string;
      /** The input the error is about, when it's about one. */
      field?: string;
    };

/** What it takes to show and step through one algorithm. */
export type AlgorithmProgram = {
  /** What it does, in a line or two, for the top of its page. */
  summary: string;
  /** The code shown on its page, one string per line. */
  code: readonly string[];
  /** What it needs from the user, in a sentence. */
  inputs: string;
  /** Inputs to fill in before starting (a value to find…), in order. */
  fields?: readonly OperationField[];
  /**
   * Starts a run on `structure` (of the program's kind) with what was
   * typed in its fields, by name. Checks the inputs (and the structure,
   * like binary search wanting it sorted) before anything runs.
   */
  start: (
    structure: Structure<number>,
    inputs: Readonly<Record<string, string>>,
  ) => StartResult;
};

const NOT_DELETED: FinishResult = { deleted: false };

/**
 * A run over `steps`, a generator of an algorithm's own step snapshots.
 * `toRunStep` turns each into a RunStep (its `last` marks the end).
 * `finish` applies the result, given the last step, once the run has got
 * there; finishing early changes nothing.
 */
export function stepsRun<S>(
  steps: Iterator<S>,
  toRunStep: (step: S) => RunStep,
  finish: (last: S) => FinishResult | void,
): AlgorithmRun {
  let current: { raw: S; step: RunStep } | null = null;
  return {
    next: () => {
      if (current?.step.last) return current.step;
      const result = steps.next();
      if (result.done) {
        if (!current) throw new Error('A run must have at least one step');
        return current.step;
      }
      current = { raw: result.value, step: toRunStep(result.value) };
      return current.step;
    },
    finish: () =>
      current?.step.last ? (finish(current.raw) ?? NOT_DELETED) : NOT_DELETED,
  };
}

/**
 * Starts a run with `begin`, turning input problems it throws (an
 * InputError from parseValue and friends, or a RangeError from the
 * structure) into a StartResult that says what to fix.
 */
export function startRun(begin: () => AlgorithmRun): StartResult {
  try {
    return { ok: true, run: begin() };
  } catch (error) {
    if (error instanceof InputError)
      return { ok: false, error: error.message, field: error.field };
    if (error instanceof RangeError) return { ok: false, error: error.message };
    throw error;
  }
}
