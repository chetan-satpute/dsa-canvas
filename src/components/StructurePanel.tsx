import { useId } from 'react';

import { Icon } from '#components/Icon';
import { Input } from '#components/Input';

import {
  ALGORITHMS,
  type OperationField,
  OPERATIONS,
  type OperationSpec,
} from '../structures/capabilities';
import type { StructureKind } from '../structures/catalog';
import { useTooltip } from './useTooltip';

const SECTION_HEADING =
  'px-1 pb-2 font-en-display text-sm font-semibold text-muted-foreground';

/**
 * What the selected structure can do: its operations (each one a short
 * sentence to fill in) and the algorithms to step through.
 * Nothing runs yet; that comes when operations and the step player land.
 */
export function StructurePanel({ kind }: { kind: StructureKind }) {
  const operationsId = useId();
  const algorithmsId = useId();

  return (
    <div className="flex flex-col gap-6">
      <section aria-labelledby={operationsId}>
        <h3 id={operationsId} className={SECTION_HEADING}>
          Operations
        </h3>
        <OperationSentences operations={OPERATIONS[kind]} />
        <p className="px-1 pt-1 text-sm text-muted-foreground">
          Running operations comes next.
        </p>
      </section>

      <section aria-labelledby={algorithmsId}>
        <h3 id={algorithmsId} className={SECTION_HEADING}>
          Algorithms
        </h3>
        {/* A plain list for now: rows become buttons once algorithms run. */}
        <ul className="flex flex-col gap-1">
          {ALGORITHMS[kind].map((algorithm) => (
            <li
              key={algorithm.id}
              className="flex items-center gap-3 rounded-lg px-3 py-2.5"
            >
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{algorithm.name}</span>
                <span className="block truncate text-sm text-muted-foreground">
                  {algorithm.description}
                </span>
              </span>
              <span className="shrink-0 rounded-md bg-muted px-2 py-0.5 font-code text-xs text-muted-foreground">
                {algorithm.complexity}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

/**
 * Each input's starting width (in rem, so it grows with the text size). The
 * inputs then stretch to share whatever room the row has left.
 */
const FIELD_WIDTH: Record<OperationField['name'], string> = {
  value: 'w-16',
  index: 'w-12',
};

/**
 * Every operation as one sentence with blanks to fill in, e.g.
 * "Insert ___ at ___", and a run button pinned on the right.
 *
 * - Phrases (some words and their input) never split, so a sentence that
 *   runs out of room breaks between them; the run button keeps its own
 *   column on the right, whatever the sentence does.
 * - Inputs start small and stretch to fill the space their line has left.
 * - If a row gets narrower than even one phrase (very large text, long
 *   translations), a container query stacks the phrases into a plain form.
 *   The breakpoint is in rem, so larger text settings trigger it too.
 * - Each row is its own form, so Enter in an input runs it (once enabled).
 */
function OperationSentences({
  operations,
}: {
  operations: readonly OperationSpec[];
}) {
  return (
    <ul className="flex flex-col gap-1">
      {operations.map((operation) => (
        <li key={operation.id} className="@container">
          <form
            aria-label={operation.name}
            onSubmit={(event) => event.preventDefault()}
            className="flex items-center gap-3 rounded-lg px-1 py-1"
          >
            <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2 gap-y-1 @max-3xs:flex-col @max-3xs:items-stretch">
              {operation.phrases.map((phrase, i) => (
                <span
                  key={i}
                  // Phrases with an input grow to share the row (and each
                  // line, once wrapped); word-only ones keep their width.
                  className={`flex items-baseline gap-1.5 whitespace-nowrap @max-3xs:flex-col @max-3xs:items-stretch ${
                    phrase.field ? 'flex-1' : 'flex-none'
                  }`}
                >
                  <span className="text-sm">{phrase.text}</span>
                  {phrase.field && (
                    <Input
                      variant="underline"
                      aria-label={`${operation.name} ${phrase.field.label.toLowerCase()}`}
                      className={`${FIELD_WIDTH[phrase.field.name]} min-w-0 flex-1 @max-3xs:w-full`}
                      {...(phrase.field.name === 'index'
                        ? // Text, not number: no spinner arrows, and phones
                          // still show the number pad.
                          {
                            inputMode: 'numeric' as const,
                            pattern: '[0-9]*',
                            placeholder: '0',
                          }
                        : { placeholder: '42' })}
                    />
                  )}
                </span>
              ))}
            </div>
            <RunButton name={operation.name} />
          </form>
        </li>
      ))}
    </ul>
  );
}

/**
 * The theme's secondary button with a solid play icon, named by a tooltip.
 * Marked disabled (but still focusable) until operations are wired up.
 */
function RunButton({ name }: { name: string }) {
  const label = `Run ${name.toLowerCase()}`;
  const tip = useTooltip(label);
  return (
    <>
      <button
        type="submit"
        // aria-disabled, not disabled: a disabled button can't take focus
        // or show its tooltip, which is its only name. Submitting is a
        // no-op until operations run.
        aria-disabled
        aria-labelledby={tip.id}
        {...tip.triggerProps}
        className="grid size-10 shrink-0 pressable cursor-pointer place-items-center rounded-lg gradient-secondary text-secondary-foreground aria-disabled:cursor-not-allowed aria-disabled:opacity-50 pointer-coarse:size-11"
      >
        <Icon name="play" solid />
      </button>
      {tip.tooltip}
    </>
  );
}
