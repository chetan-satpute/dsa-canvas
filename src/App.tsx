import { useEffect, useMemo, useRef, useState } from 'react';

import {
  AddStructureButtons,
  AddStructurePalette,
} from '#components/AddStructurePalette';
import { AlgorithmPage, type DisplayRun } from '#components/AlgorithmPage';
import { FeedbackIconLink, FeedbackTextLink } from '#components/FeedbackLink';
import { type CanvasHandle, InfiniteCanvas } from '#components/InfiniteCanvas';
import { PlacementToast } from '#components/PlacementToast';
import { Sidebar, type SidebarHandle } from '#components/Sidebar';
import { StructurePanel } from '#components/StructurePanel';

import { programFor } from './algorithms/programs';
import { uncoveredCenter } from './canvas/viewport';
import { welcomeLines } from './canvas/welcome';
import type { Placeable } from './canvas/world';
import { useMediaQuery, WIDE_QUERY } from './components/useMediaQuery';
import { type AlgorithmSpec, readyAlgorithms } from './structures/capabilities';
import {
  type CatalogEntry,
  kindOf,
  STRUCTURE_CATALOG,
} from './structures/catalog';
import { identityKey } from './structures/identity';
import { runOperation } from './structures/operations';
import type { Structure } from './structures/Structure';

function App() {
  const sidebar = useRef<SidebarHandle>(null);
  const canvas = useRef<CanvasHandle>(null);
  // Open on wide screens; on phones the content would cover half the canvas.
  const [open, setOpen] = useState(() => window.matchMedia(WIDE_QUERY).matches);
  // The structure waiting for a tap on the canvas to say where it goes.
  const [placing, setPlacing] = useState<CatalogEntry | null>(null);

  // Pressing the same kind again cancels; another kind switches.
  const pick = (entry: CatalogEntry) =>
    setPlacing((current) => (current?.kind === entry.kind ? null : entry));
  const cancel = () => setPlacing(null);

  // What's selected on the canvas. The panel shows what it can do; with
  // nothing selected, it offers structures to add.
  const [selected, setSelected] = useState<Placeable | null>(null);
  const kind = kindOf(selected);
  const structureName = kind
    ? STRUCTURE_CATALOG.find((entry) => entry.kind === kind)!.name
    : null;
  // The algorithm whose page is open, in place of the structure's panel.
  const [algorithm, setAlgorithm] = useState<AlgorithmSpec | null>(null);
  // While it runs, the selection is locked to the structure it runs on.
  const [running, setRunning] = useState(false);
  // On phones a run's buttons live in the sidebar's bottom bar.
  const [barSlot, setBarSlot] = useState<HTMLDivElement | null>(null);
  const wide = useMediaQuery(WIDE_QUERY);
  const program = kind && algorithm ? programFor(kind, algorithm.id) : null;
  const heading = program
    ? algorithm!.name
    : (structureName ?? 'Add a structure');
  // A new selection (or none) starts on its panel, not a leftover page.
  const select = (item: Placeable | null) => {
    setSelected(item);
    setAlgorithm(null);
  };

  // Runs an operation on the selected structure, then redraws it, or takes
  // it off the canvas when the operation deleted it.
  const run = (id: string, inputs: Record<string, string>) => {
    // A known kind means it's one of our structures.
    const structure = selected as Structure<number>;
    const result = runOperation(structure, id, inputs);
    if (result.ok) {
      if (result.deleted) canvas.current?.remove(structure);
      else canvas.current?.update(structure);
    }
    return result;
  };

  // Draws an algorithm's step in place of the structure (fading the rest
  // and keeping the step in view), or the structure itself again.
  const displayRun: DisplayRun = (structure, picture) => {
    if (!picture) {
      canvas.current?.showRun(structure, null);
      return;
    }
    canvas.current?.showRun(structure, () => picture().scene);
    const { focus } = picture();
    if (focus) canvas.current?.reveal(focus);
  };

  const touch = useMediaQuery('(pointer: coarse)');
  const welcome = useMemo(() => welcomeLines(touch), [touch]);
  const hint = placing
    ? `${touch ? 'Tap' : 'Click'} the canvas to place ${/^[aeiou]/i.test(placing.name) ? 'an' : 'a'} ${placing.name.toLowerCase()}`
    : null;

  useEffect(() => {
    if (!placing) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPlacing(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [placing]);

  return (
    <main className="fixed inset-0 overflow-hidden bg-background">
      <InfiniteCanvas
        ref={canvas}
        obscured={() => sidebar.current?.coveredRect() ?? null}
        startFocus={(size) =>
          uncoveredCenter(size, sidebar.current?.coveredRect() ?? null)
        }
        placing={placing ? () => placing.create() : null}
        onPlaced={cancel}
        onSelect={select}
        locked={running}
        welcome={welcome}
      />
      <h1 className="sr-only">DSA Canvas</h1>
      {/* The hint sits at the bottom of the open sidebar, else top centre. */}
      <PlacementToast
        position="top"
        text={open ? null : hint}
        onCancel={cancel}
      />
      <Sidebar
        ref={sidebar}
        label="Sidebar"
        heading={heading}
        // Only a structure with algorithms to step through gets the cue;
        // with an algorithm's page open, the cue names it.
        barSlot={setBarSlot}
        cue={
          // On phones a run's buttons take the bar the cue would fill.
          running && !wide
            ? undefined
            : program
              ? algorithm!.name
              : kind && readyAlgorithms(kind).length
                ? 'Algorithms'
                : undefined
        }
        open={open}
        onToggle={() => setOpen((o) => !o)}
        footer={
          <>
            <PlacementToast
              position="inline"
              text={open ? hint : null}
              onCancel={cancel}
            />
            {/* Phones have it in the bar instead. */}
            <FeedbackTextLink className="hidden wide:flex" />
          </>
        }
        // Hidden during a run: Next and Cancel take the bar.
        barEnd={running ? null : <FeedbackIconLink />}
        actions={
          // Hidden during a run: placing a structure would select it.
          running ? null : (
            <AddStructureButtons picked={placing?.kind ?? null} onPick={pick} />
          )
        }
      >
        {kind && program ? (
          <AlgorithmPage
            // A fresh page (and no leftover run) per structure.
            key={identityKey(selected!)}
            algorithm={algorithm!}
            program={program}
            structure={selected as Structure<number>}
            onBack={() => setAlgorithm(null)}
            onDisplay={displayRun}
            onFinish={({ deleted }) =>
              // A run that removed the last node takes the structure with it.
              deleted
                ? canvas.current?.remove(selected!)
                : canvas.current?.update(selected!)
            }
            controlsTarget={barSlot}
            onRunningChange={(isRunning) => {
              setRunning(isRunning);
              if (isRunning) setPlacing(null);
            }}
          />
        ) : kind ? (
          // Keyed by the selected structure, so each one starts with empty
          // fields (no typed values carrying over to another structure).
          <StructurePanel
            key={identityKey(selected!)}
            kind={kind}
            onRun={run}
            onOpenAlgorithm={setAlgorithm}
          />
        ) : (
          <AddStructurePalette picked={placing?.kind ?? null} onPick={pick} />
        )}
      </Sidebar>
    </main>
  );
}

export default App;
