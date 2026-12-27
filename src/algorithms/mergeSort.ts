import type { NodeState } from '../canvas/style/nodes';
import { compareValues } from '../structures/ArrayStructure';
import type { Value } from '../structures/scene';
import {
  type Call,
  callSignature,
  defineCode,
  type LabelOf,
  list,
  show,
} from './shared';

/**
 * Merge sort as the page shows it: plain JavaScript with names a beginner
 * can follow, each line short enough for a phone-width sidebar. Lines that
 * steps point at carry a label, so the code can change without steps
 * pointing at the wrong line.
 */
const LINES = [
  ['', 'function mergeSort(array) {'],
  ['base', '  if (array.length < 2) return;'],
  ['', ''],
  ['middle', '  const middle = Math.floor(array.length / 2);'],
  ['slice-left', '  const left = array.slice(0, middle);'],
  ['slice-right', '  const right = array.slice(middle);'],
  ['', ''],
  ['sort-left', '  mergeSort(left);'],
  ['sort-right', '  mergeSort(right);'],
  ['merge', '  merge(array, left, right);'],
  ['', '}'],
  ['', ''],
  ['', 'function merge(array, left, right) {'],
  ['', '  let leftIndex = 0;'],
  ['', '  let rightIndex = 0;'],
  ['', '  let arrayIndex = 0;'],
  ['', ''],
  ['loop', '  while ('],
  ['loop', '    leftIndex < left.length &&'],
  ['loop', '    rightIndex < right.length'],
  ['loop', '  ) {'],
  ['compare', '    if (left[leftIndex] <= right[rightIndex]) {'],
  ['take-left', '      array[arrayIndex] = left[leftIndex];'],
  ['', '      leftIndex++;'],
  ['', '    } else {'],
  ['take-right', '      array[arrayIndex] = right[rightIndex];'],
  ['', '      rightIndex++;'],
  ['', '    }'],
  ['', '    arrayIndex++;'],
  ['', '  }'],
  ['', ''],
  ['rest-left-check', '  while (leftIndex < left.length) {'],
  ['rest-left', '    array[arrayIndex] = left[leftIndex];'],
  ['', '    leftIndex++;'],
  ['', '    arrayIndex++;'],
  ['', '  }'],
  ['', ''],
  ['rest-right-check', '  while (rightIndex < right.length) {'],
  ['rest-right', '    array[arrayIndex] = right[rightIndex];'],
  ['', '    rightIndex++;'],
  ['', '    arrayIndex++;'],
  ['', '  }'],
  ['', '}'],
] as const;

const CODE = defineCode(LINES);

/** The code, one string per line. */
export const MERGE_SORT_CODE = CODE.code;

/** A line a step can point at. */
export type MergeSortLine = LabelOf<typeof LINES>;

/** The 1-based number of the (first) line labelled `label`. */
export const lineOf = CODE.lineOf;

/** Every line labelled `label`, 1-based: a whole statement. */
export const linesOf = CODE.linesOf;

/** One array alive during the run, as a step shows it. */
export type RunArray = {
  /**
   * Unique for the run: `array` for the one being sorted, then a path of
   * halves (`array.L`, `array.L.R`…).
   */
  id: string;
  /** Its name in the code. */
  name: 'array' | 'left' | 'right';
  /** How deep in the recursion it was made: 0 for the array itself. */
  depth: number;
  /** Where its first value sits in the array being sorted. */
  offset: number;
  values: Value[];
  /** One per value. */
  states: NodeState[];
  /** Index variables pointing into it, e.g. `leftIndex` at 1. */
  pointers: { name: string; index: number }[];
};

export { type Call, callSignature };

/** One moment of the run: everything needed to draw and explain it. */
export type MergeSortStep = {
  /** The line being run (1-based), or null once it's finished. */
  line: number | null;
  /** Every line of the statement being run (one, or several). */
  lines: number[];
  /** What's happening, in a sentence. */
  message: string;
  /** Every array alive now, each parent before its halves. */
  arrays: RunArray[];
  /** The arrays this step is about, to keep in view. */
  focus: string[];
  /** The calls in progress, outermost first. */
  calls: Call[];
};

type Frame = {
  id: string;
  name: RunArray['name'];
  depth: number;
  offset: number;
  values: Value[];
};

/** Where a merge has got to, for colouring and pointers. */
type MergeProgress = {
  array: Frame;
  left: Frame;
  right: Frame;
  leftIndex: number;
  rightIndex: number;
  arrayIndex: number;
  /** The two values being compared. */
  comparing?: boolean;
  /** The cell of `array` just written, and which half it came from. */
  written?: number;
  from?: 'left' | 'right';
};

/**
 * Steps through merge sort on a copy of `values`, the version that copies
 * each half into a new array and merges the sorted halves back into the
 * array they came from. Each step is a snapshot: later steps never change
 * an earlier one. Halves are dropped once merged back, as they go out of
 * scope. Missing values sort last (see compareValues).
 *
 * Returns the sorted values when it's done; the last step says so too.
 */
export function* mergeSortSteps(
  values: readonly Value[],
): Generator<MergeSortStep, Value[]> {
  const root: Frame = {
    id: 'array',
    name: 'array',
    depth: 0,
    offset: 0,
    values: [...values],
  };
  // Insertion order puts every parent before its halves.
  const live = new Map<string, Frame>([[root.id, root]]);
  // The calls in progress, outermost first, by the arrays they were given.
  const stack: { name: 'mergeSort' | 'merge'; args: [string, Frame][] }[] = [];

  const snapshot = (
    line: MergeSortLine | null,
    message: string,
    focus: Frame[],
    merge?: MergeProgress,
  ): MergeSortStep => ({
    line: line ? lineOf(line) : null,
    lines: line ? linesOf(line) : [],
    message,
    focus: focus.map((f) => f.id),
    calls: stack.map(({ name, args }) => ({
      name,
      args: args.map(([arg, frame]) => ({
        name: arg,
        value: [...frame.values],
      })),
    })),
    arrays: [...live.values()].map((frame) => {
      const states: NodeState[] = frame.values.map(() => 'default');
      const pointers: RunArray['pointers'] = [];
      if (merge) decorate(frame, merge, states, pointers);
      return {
        id: frame.id,
        name: frame.name,
        depth: frame.depth,
        offset: frame.offset,
        values: [...frame.values],
        states,
        pointers,
      };
    }),
  });

  function half(
    parent: Frame,
    side: 'left' | 'right',
    from: number,
    to: number,
  ): Frame {
    return {
      id: `${parent.id}.${side === 'left' ? 'L' : 'R'}`,
      name: side,
      depth: parent.depth + 1,
      offset: parent.offset + from,
      values: parent.values.slice(from, to),
    };
  }

  function* sort(
    frame: Frame,
    called: MergeSortLine | null,
  ): Generator<MergeSortStep> {
    const { values: array } = frame;
    stack.push({ name: 'mergeSort', args: [['array', frame]] });
    if (called) {
      yield snapshot(called, `Sort ${frame.name} ${list(array)}`, [frame]);
    }
    const small = array.length < 2;
    yield snapshot(
      'base',
      `array.length < 2 (${array.length} < 2): ${small}${
        small
          ? array.length === 0
            ? ', nothing to sort'
            : ', one value is already sorted'
          : ', so split it'
      }`,
      [frame],
    );
    if (small) {
      stack.pop();
      return;
    }

    const middle = Math.floor(array.length / 2);
    yield snapshot(
      'middle',
      `${array.length} values: the halves split at index ${middle}`,
      [frame],
    );
    const left = half(frame, 'left', 0, middle);
    live.set(left.id, left);
    yield snapshot(
      'slice-left',
      `Copy the first ${middle} into left: ${list(left.values)}`,
      [frame, left],
    );
    const right = half(frame, 'right', middle, array.length);
    live.set(right.id, right);
    yield snapshot(
      'slice-right',
      `Copy the rest into right: ${list(right.values)}`,
      [frame, left, right],
    );

    yield* sort(left, 'sort-left');
    yield* sort(right, 'sort-right');
    yield* merge(frame, left, right);

    live.delete(left.id);
    live.delete(right.id);
    yield snapshot(
      'merge',
      `${frame.name === 'array' ? 'The array' : `This ${frame.name}`} is sorted: ${list(array)}`,
      [frame],
    );
    stack.pop();
  }

  function* merge(
    array: Frame,
    left: Frame,
    right: Frame,
  ): Generator<MergeSortStep> {
    stack.push({
      name: 'merge',
      args: [
        ['array', array],
        ['left', left],
        ['right', right],
      ],
    });
    const progress: MergeProgress = {
      array,
      left,
      right,
      leftIndex: 0,
      rightIndex: 0,
      arrayIndex: 0,
    };
    yield snapshot(
      'merge',
      `Merge left and right back into ${array.name}, smallest first`,
      [array, left, right],
      progress,
    );

    const put = (from: 'left' | 'right') => {
      const half = from === 'left' ? left : right;
      const index = from === 'left' ? progress.leftIndex : progress.rightIndex;
      array.values[progress.arrayIndex] = half.values[index];
      progress.written = progress.arrayIndex;
      progress.from = from;
    };
    const next = () => {
      progress.written = undefined;
      progress.from = undefined;
      progress.arrayIndex++;
    };

    // Each loop's condition is a step of its own, the last (false) one
    // included, so you see when and why a loop stops.
    const leftCheck = () =>
      `leftIndex < left.length (${progress.leftIndex} < ${left.values.length})`;
    const rightCheck = () =>
      `rightIndex < right.length (${progress.rightIndex} < ${right.values.length})`;
    const hasLeft = () => progress.leftIndex < left.values.length;
    const hasRight = () => progress.rightIndex < right.values.length;
    const focus = [array, left, right];

    for (;;) {
      const go = hasLeft() && hasRight();
      yield snapshot(
        'loop',
        // && stops at the first false, as JavaScript does.
        hasLeft()
          ? `${leftCheck()} and ${rightCheck()}: ${go}`
          : `${leftCheck()}: false`,
        focus,
        progress,
      );
      if (!go) break;
      const a = left.values[progress.leftIndex];
      const b = right.values[progress.rightIndex];
      yield snapshot(
        'compare',
        `Compare ${show(a)} from left with ${show(b)} from right`,
        [array, left, right],
        { ...progress, comparing: true },
      );
      if (compareValues(a, b) <= 0) {
        put('left');
        yield snapshot(
          'take-left',
          `${show(a)} is smaller or equal: copy it to ${array.name}[${progress.arrayIndex}]`,
          [array, left, right],
          progress,
        );
        progress.leftIndex++;
      } else {
        put('right');
        yield snapshot(
          'take-right',
          `${show(b)} is smaller: copy it to ${array.name}[${progress.arrayIndex}]`,
          [array, left, right],
          progress,
        );
        progress.rightIndex++;
      }
      next();
    }

    for (;;) {
      yield snapshot(
        'rest-left-check',
        `${leftCheck()}: ${hasLeft()}`,
        focus,
        progress,
      );
      if (!hasLeft()) break;
      put('left');
      yield snapshot(
        'rest-left',
        `Right is used up: copy ${show(left.values[progress.leftIndex])} from left to ${array.name}[${progress.arrayIndex}]`,
        [array, left, right],
        progress,
      );
      progress.leftIndex++;
      next();
    }

    for (;;) {
      yield snapshot(
        'rest-right-check',
        `${rightCheck()}: ${hasRight()}`,
        focus,
        progress,
      );
      if (!hasRight()) break;
      put('right');
      yield snapshot(
        'rest-right',
        `Left is used up: copy ${show(right.values[progress.rightIndex])} from right to ${array.name}[${progress.arrayIndex}]`,
        [array, left, right],
        progress,
      );
      progress.rightIndex++;
      next();
    }
    stack.pop();
  }

  yield* sort(root, null);
  yield snapshot(null, `Done: ${list(root.values)} is sorted`, [root]);
  return [...root.values];
}

/**
 * Colours one array's cells and places its pointers for a merge in
 * progress:
 * - `array`: cells still waiting to be overwritten are dashed (`empty`),
 *   keeping their old value; the cell just written is `active`.
 * - `left` and `right`: cells already copied up are dashed too; the two
 *   being compared are `comparing`.
 * Pointers past the end of their array aren't shown.
 */
function decorate(
  frame: Frame,
  merge: MergeProgress,
  states: NodeState[],
  pointers: RunArray['pointers'],
) {
  const point = (name: string, index: number) => {
    if (index < frame.values.length) pointers.push({ name, index });
  };
  if (frame === merge.array) {
    // While merging, the next write lands at arrayIndex: what's from there
    // on is the old contents. Once written, a cell is past arrayIndex
    // (or is the one just written).
    const firstStale =
      merge.written === undefined ? merge.arrayIndex : merge.arrayIndex + 1;
    for (let i = firstStale; i < states.length; i++) states[i] = 'empty';
    if (merge.written !== undefined) states[merge.written] = 'active';
    point('arrayIndex', merge.arrayIndex);
  } else if (frame === merge.left || frame === merge.right) {
    const side = frame === merge.left ? 'left' : 'right';
    const index = side === 'left' ? merge.leftIndex : merge.rightIndex;
    // The value copied up this step counts as used already.
    const used = index + (merge.from === side ? 1 : 0);
    for (let i = 0; i < Math.min(used, states.length); i++) states[i] = 'empty';
    if (merge.comparing && index < states.length) states[index] = 'comparing';
    point(`${side}Index`, index);
  }
}
