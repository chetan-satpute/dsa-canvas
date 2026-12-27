import { type FormEvent, useId, useState } from 'react';

import { Icon } from '#components/Icon';
import { Input } from '#components/Input';

import {
  type AlgorithmSpec,
  fieldsOf,
  type OperationField,
  OPERATIONS,
  type OperationSpec,
  readyAlgorithms,
} from '../structures/capabilities';
import type { StructureKind } from '../structures/catalog';
import type { OperationResult } from '../structures/operations';
import { PLACEHOLDER, SECTION_HEADING } from './panelStyles';

/**
 * Runs operation `id` on the selected structure with what was typed in its
 * fields (by field name).
 */
export type RunOperation = (
  id: string,
  inputs: Record<string, string>,
) => OperationResult;

/**
 * What the selected structure can do: its operations (each one a short
 * sentence to fill in and run) and the algorithms ready to step through,
 * each a button that opens it.
 */
export function StructurePanel({
  kind,
  onRun,
  onOpenAlgorithm,
}: {
  kind: StructureKind;
  onRun: RunOperation;
  onOpenAlgorithm?: (algorithm: AlgorithmSpec) => void;
}) {
  const operationsId = useId();
  const algorithmsId = useId();
  const algorithms = readyAlgorithms(kind);

  return (
    <div className="flex flex-col gap-6">
      <section aria-labelledby={operationsId}>
        <h3 id={operationsId} className={SECTION_HEADING}>
          Operations
        </h3>
        <ul className="flex flex-col gap-1">
          {OPERATIONS[kind].map((operation) => (
            <OperationRow
              key={operation.id}
              operation={operation}
              onRun={onRun}
            />
          ))}
        </ul>
      </section>

      {algorithms.length > 0 && (
        <section aria-labelledby={algorithmsId}>
          <h3 id={algorithmsId} className={SECTION_HEADING}>
            Algorithms
          </h3>
          <ul className="flex flex-col gap-2">
            {algorithms.map((algorithm) => (
              <li key={algorithm.id}>
                <button
                  type="button"
                  onClick={() => onOpenAlgorithm?.(algorithm)}
                  className="flex w-full pressable cursor-pointer items-center gap-3 rounded-lg gradient-secondary px-3 py-2.5 text-left text-secondary-foreground"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">
                      {algorithm.name}
                    </span>
                    <span className="block truncate text-sm text-muted-foreground">
                      {algorithm.description}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

/**
 * Each input's starting width (in rem, so it grows with the text size). The
 * inputs then stretch to share whatever room the row has left.
 */
const FIELD_WIDTH: Record<OperationField['kind'], string> = {
  value: 'w-16',
  index: 'w-12',
  values: 'w-28',
};

/**
 * One operation as a sentence with blanks to fill in, e.g.
 * "Insert ___ at ___", and a run button pinned on the right.
 *
 * - Phrases (some words and their input) never split, so a sentence that
 *   runs out of room breaks between them; the run button keeps its own
 *   column on the right, whatever the sentence does.
 * - Inputs start small and stretch to fill the space their line has left.
 * - If the row gets narrower than even one phrase (very large text, long
 *   translations), a container query stacks the phrases into a plain form.
 *   The breakpoint is in rem, so larger text settings trigger it too.
 * - It's a form, so Enter in an input runs it. After a run the inputs
 *   clear, ready for the next value; a refused run says why under the row
 *   and marks the input at fault.
 */
function OperationRow({
  operation,
  onRun,
}: {
  operation: OperationSpec;
  onRun: RunOperation;
}) {
  const errorId = useId();
  const [error, setError] = useState<{ text: string; field?: string } | null>(
    null,
  );

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const inputs = Object.fromEntries(
      fieldsOf(operation).map((f) => [f.name, String(data.get(f.name) ?? '')]),
    );
    const result = onRun(operation.id, inputs);
    if (result.ok) {
      setError(null);
      if (result.deleted) return; // the panel is going away
      form.reset();
      form.querySelector('input')?.focus();
      return;
    }
    setError({ text: result.error, field: result.field });
    if (result.field)
      (
        form.elements.namedItem(result.field) as HTMLInputElement | null
      )?.focus();
  };

  return (
    <li className="@container">
      <form
        aria-label={operation.name}
        // Our own checks, with plain messages, instead of browser bubbles.
        noValidate
        onSubmit={submit}
        // Typing again clears a refusal.
        onInput={() => setError(null)}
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
                  name={phrase.field.name}
                  aria-label={`${operation.name} ${phrase.field.label.toLowerCase()}`}
                  aria-invalid={error?.field === phrase.field.name || undefined}
                  aria-describedby={error ? errorId : undefined}
                  autoComplete="off"
                  className={`${FIELD_WIDTH[phrase.field.kind]} min-w-0 flex-1 @max-3xs:w-full`}
                  placeholder={
                    phrase.field.placeholder ?? PLACEHOLDER[phrase.field.kind]
                  }
                  // Text, not number: no spinner arrows, and phones still
                  // show the number pad for an index.
                  inputMode={
                    phrase.field.kind === 'index' ? 'numeric' : undefined
                  }
                />
              )}
            </span>
          ))}
        </div>
        <RunButton name={operation.name} tone={operation.tone} />
      </form>
      {error && (
        <p id={errorId} role="alert" className="px-1 pb-1 text-sm text-danger">
          {error.text}
        </p>
      )}
    </li>
  );
}

/**
 * The theme's secondary button with a solid play icon, or for a dangerous
 * operation the destructive button with a trash icon.
 */
function RunButton({
  name,
  tone,
}: {
  name: string;
  tone: OperationSpec['tone'];
}) {
  const danger = tone === 'danger';
  return (
    <button
      type="submit"
      aria-label={danger ? name : `Run ${name.toLowerCase()}`}
      className={`grid size-10 shrink-0 pressable cursor-pointer place-items-center rounded-lg pointer-coarse:size-11 ${
        danger
          ? 'gradient-destructive text-destructive-foreground'
          : 'gradient-secondary text-secondary-foreground'
      }`}
    >
      {danger ? <Icon name="trash" /> : <Icon name="play" solid />}
    </button>
  );
}
