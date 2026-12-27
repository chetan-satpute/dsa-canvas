import { displayValue, type Value } from '../structures/scene';

/**
 * An algorithm's code as the page shows it, one `[label, text]` pair per
 * line. Lines a step points at carry a label ('' for none), so the code can
 * change without steps pointing at the wrong line. A statement spanning
 * several lines gives each the same label.
 */
export type CodeLines = readonly (readonly [string, string])[];

/** The label of a line a step can point at. */
export type LabelOf<T extends CodeLines> = Exclude<T[number][0], ''>;

/**
 * The text of `lines`, and lookups from labels to line numbers (1-based,
 * as the page numbers them).
 */
export function defineCode<const T extends CodeLines>(lines: T) {
  type Label = LabelOf<T>;
  return {
    /** One string per line, as shown. */
    code: lines.map(([, text]) => text) as readonly string[],
    /** The (first) line labelled `label`. */
    lineOf: (label: Label): number => lines.findIndex(([l]) => l === label) + 1,
    /** Every line labelled `label`: a whole statement. */
    linesOf: (label: Label): number[] =>
      lines.flatMap(([l], i) => (l === label ? [i + 1] : [])),
  };
}

/** A value as narration and signatures show it (a missing one as `-`). */
export const show = (value: Value): string => displayValue(value) ?? '-';

/** Values as a JavaScript array literal: `[4, 9, -]`. */
export const list = (values: readonly Value[]): string =>
  `[${values.map(show).join(', ')}]`;

/** A function call in progress, with its arguments' current values. */
export type Call = {
  name: string;
  args: { name: string; value: Value | readonly Value[] }[];
};

/**
 * A call written like its signature, arguments named:
 * `binarySearch(array=[1, 4, 9], target=4)`.
 */
export function callSignature({ name, args }: Call): string {
  const arg = ({ name: argName, value }: Call['args'][number]) =>
    `${argName}=${Array.isArray(value) ? list(value) : show(value as Value)}`;
  return `${name}(${args.map(arg).join(', ')})`;
}
