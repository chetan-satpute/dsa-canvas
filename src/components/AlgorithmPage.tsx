import { type FormEvent, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { CodeBlock } from '#components/CodeBlock';
import { Icon } from '#components/Icon';
import { Input } from '#components/Input';

import type { RunPicture } from '../algorithms/mergeSortScene';
import type {
  AlgorithmProgram,
  AlgorithmRun,
  FinishResult,
  RunStep,
} from '../algorithms/programs';
import type { AlgorithmSpec } from '../structures/capabilities';
import type { Structure } from '../structures/Structure';
import { highlightTokens } from './highlightCode';
import { PLACEHOLDER, SECTION_HEADING } from './panelStyles';
import { useMediaQuery, WIDE_QUERY } from './useMediaQuery';

/**
 * Shows `structure` as a run's step draws it (`picture`), or as itself
 * again with null.
 */
export type DisplayRun = (
  structure: Structure<number>,
  picture: (() => RunPicture) | null,
) => void;

const PRIMARY =
  'flex pressable cursor-pointer items-center justify-center gap-2 rounded-lg gradient-primary font-semibold text-primary-foreground';
const OUTLINE =
  'flex pressable cursor-pointer items-center justify-center rounded-lg border border-input gradient-outline px-4 font-semibold text-foreground';

/**
 * One algorithm's page, in place of the structure's panel: a way back,
 * what it does and needs, a button to start it, and its code.
 *
 * A run only goes forward: Next steps it (the code shades the line being
 * run, and the canvas draws the step), Cancel ends it with the structure
 * unchanged, and on the last step Done ends it keeping the result. Leaving
 * the page cancels a run. While running, the page is just the buttons and
 * the code, which scrolls on its own beneath them.
 */
export function AlgorithmPage({
  algorithm,
  program,
  structure,
  onBack,
  onDisplay,
  onFinish,
  onRunningChange,
  controlsTarget,
}: {
  algorithm: AlgorithmSpec;
  program: AlgorithmProgram;
  /** What it runs on. The page is keyed by it, so this never changes. */
  structure: Structure<number>;
  onBack: () => void;
  onDisplay: DisplayRun;
  /** After Done applied the result to `structure`. */
  onFinish: (result: FinishResult) => void;
  /** When a run starts or ends (or the page closes during one). */
  onRunningChange?: (running: boolean) => void;
  /**
   * Phones: where a run's buttons go instead of the page (the sidebar's
   * bottom bar), so they're at hand with the panel open or closed.
   */
  controlsTarget?: HTMLElement | null;
}) {
  const wide = useMediaQuery(WIDE_QUERY);
  const codeId = useId();
  const [running, setRunning] = useState<{
    run: AlgorithmRun;
    step: RunStep;
  } | null>(null);

  // The canvas shows the current step, and goes back to the structure
  // itself when the run ends or the page closes.
  const display = useRef(onDisplay);
  const runningChange = useRef(onRunningChange);
  useEffect(() => {
    display.current = onDisplay;
    runningChange.current = onRunningChange;
  });
  useEffect(() => {
    if (!running) return;
    display.current(structure, running.step.picture);
    return () => display.current(structure, null);
  }, [running, structure]);
  const isRunning = running !== null;
  useEffect(() => {
    if (!isRunning) return;
    runningChange.current?.(true);
    return () => runningChange.current?.(false);
  }, [isRunning]);

  // When a run ends, focus returns to Start (the buttons it used are gone).
  const start = useRef<HTMLButtonElement>(null);
  const ran = useRef(false);
  useEffect(() => {
    if (running) ran.current = true;
    else if (ran.current) start.current?.focus();
  }, [running]);

  // What was last typed in the inputs, kept for the next run (the inputs
  // are gone while one runs), and why the last Start was refused.
  const [typed, setTyped] = useState<Record<string, string>>({});
  const [refusal, setRefusal] = useState<{
    text: string;
    field?: string;
  } | null>(null);
  const refusalId = useId();

  const begin = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const inputs = Object.fromEntries(
      (program.fields ?? []).map((f) => [
        f.name,
        String(data.get(f.name) ?? ''),
      ]),
    );
    setTyped(inputs);
    const started = program.start(structure, inputs);
    if (!started.ok) {
      setRefusal({ text: started.error, field: started.field });
      if (started.field)
        (
          form.elements.namedItem(started.field) as HTMLInputElement | null
        )?.focus();
      return;
    }
    setRefusal(null);
    setRunning({ run: started.run, step: started.run.next() });
  };
  const next = () => {
    if (running) setRunning({ run: running.run, step: running.run.next() });
  };
  const done = () => {
    if (!running) return;
    const result = running.run.finish();
    setRunning(null);
    onFinish(result);
  };

  const code = (
    <section
      aria-labelledby={codeId}
      // While running, the code fills the rest of the panel and scrolls on
      // its own, so the buttons above it never move.
      className={running ? 'flex min-h-0 flex-1 flex-col' : undefined}
    >
      <h3 id={codeId} className={SECTION_HEADING}>
        Code
      </h3>
      <CodeBlock
        code={program.code.join('\n')}
        activeLines={running?.step.lines}
        fill={running !== null}
      />
    </section>
  );

  if (running) {
    const inBar = !wide && controlsTarget;
    // In the bar, buttons match its other controls' height.
    const height = inBar ? 'h-10' : 'h-11';
    const controls = running.step.last ? (
      // autoFocus: the button that was pressed has just gone.
      <button
        type="button"
        autoFocus
        onClick={done}
        // Full width, not flex-1: in the page's column that would stretch
        // it tall.
        className={`${PRIMARY} ${height} w-full`}
      >
        Done
      </button>
    ) : (
      <div className="flex w-full gap-2">
        <button
          type="button"
          onClick={() => setRunning(null)}
          className={`${OUTLINE} ${height}`}
        >
          Cancel
        </button>
        <button
          type="button"
          autoFocus
          onClick={next}
          className={`${PRIMARY} ${height} flex-1`}
        >
          Next
          <Icon name="chevron" className="-rotate-90" />
        </button>
      </div>
    );
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-2 wide:gap-3">
        {inBar ? createPortal(controls, controlsTarget) : controls}
        <CallStack calls={running.step.calls} />
        {/* Not shown: the canvas and the code say it. Read out for screen
            readers, which see neither. */}
        <p role="status" className="sr-only">
          {running.step.message}
        </p>
        {code}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <button
        type="button"
        // Opening the page moves focus here, so keyboard users land in it.
        autoFocus
        onClick={onBack}
        className="flex h-10 w-full pressable cursor-pointer items-center gap-1.5 rounded-lg pr-3 pl-2 text-left text-sm text-muted-foreground hover:bg-hover hover:text-foreground"
      >
        <Icon name="chevron" className="rotate-90" />
        Back to all algorithms
      </button>

      <div className="flex flex-col gap-3 px-1">
        <p>{program.summary}</p>
        <dl className="flex flex-wrap gap-2 text-sm">
          <Complexity term="Time" value={algorithm.time} />
          <Complexity term="Space" value={algorithm.space} />
        </dl>
        <p className="text-sm text-muted-foreground">{program.inputs}</p>
      </div>

      {/* A form, so Enter in an input starts the run. Our own checks, with
          plain messages, instead of browser bubbles. */}
      <form
        noValidate
        onSubmit={begin}
        onInput={() => setRefusal(null)}
        className="flex flex-col gap-3"
      >
        {program.fields?.map((field) => (
          <label key={field.name} className="flex flex-col gap-1.5 px-1">
            <span className="text-sm text-muted-foreground">{field.label}</span>
            <Input
              name={field.name}
              defaultValue={typed[field.name] ?? ''}
              placeholder={field.placeholder ?? PLACEHOLDER[field.kind]}
              autoComplete="off"
              inputMode={field.kind === 'index' ? 'numeric' : undefined}
              aria-invalid={refusal?.field === field.name || undefined}
              aria-describedby={refusal ? refusalId : undefined}
            />
          </label>
        ))}
        {refusal && (
          <p id={refusalId} role="alert" className="px-1 text-sm text-danger">
            {refusal.text}
          </p>
        )}
        <button type="submit" ref={start} className={`${PRIMARY} h-11`}>
          <Icon name="play" solid />
          Start
        </button>
      </form>

      {code}
    </div>
  );
}

/**
 * The calls in progress, like a debugger shows them: innermost first,
 * each written as its signature with current values. Highlighted like the
 * code (Tokyo Night, on its dark ground): the innermost call is shaded as
 * the active line is, outer ones dimmed. A long entry scrolls sideways.
 */
function CallStack({ calls }: { calls: readonly string[] }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="shrink-0">
      <h3 id={id} className={SECTION_HEADING}>
        Call stack
      </h3>
      {/* Long entries scroll sideways, like the code. The list is at
          least as wide as the box and grows to its longest entry, and every
          entry spans it, so the innermost one's shading reaches the end. */}
      <div
        data-theme="dark"
        className="overflow-x-auto rounded-xl border bg-[#1a1b26] narrow:scrollbar-none"
      >
        <ol className="inline-block min-w-full py-1.5 font-code text-xs leading-6">
          {calls.length === 0 ? (
            <li className="px-2.5 whitespace-pre text-[#8189b5]">
              {'// empty: every call has returned'}
            </li>
          ) : (
            calls.map((_, i) => {
              // Innermost first; keyed by depth, which stays put.
              const depth = calls.length - 1 - i;
              const signature = calls[depth];
              return (
                <li
                  key={depth}
                  className={`px-2.5 whitespace-pre ${
                    i === 0 ? 'bg-[#292e42]' : 'opacity-60'
                  }`}
                >
                  {highlightTokens(signature).map((token, j) => (
                    <span key={j} style={{ color: token.color }}>
                      {token.content}
                    </span>
                  ))}
                </li>
              );
            })
          )}
        </ol>
      </div>
    </section>
  );
}

/** One big-O figure as a small badge, e.g. "Time O(n log n)". */
function Complexity({ term, value }: { term: string; value: string }) {
  return (
    <div className="flex items-baseline gap-1.5 rounded-md bg-muted px-2 py-0.5">
      <dt className="text-muted-foreground">{term}</dt>
      <dd className="font-code">{value}</dd>
    </div>
  );
}
