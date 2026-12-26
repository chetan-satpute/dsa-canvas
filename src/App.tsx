import { useEffect, useRef, useState } from 'react';

import {
  AddStructureButtons,
  AddStructurePalette,
} from '#components/AddStructurePalette';
import { InfiniteCanvas } from '#components/InfiniteCanvas';
import { PlacementToast } from '#components/PlacementToast';
import { Sidebar, type SidebarHandle } from '#components/Sidebar';

import { uncoveredCenter } from './canvas/viewport';
import { useMediaQuery, WIDE_QUERY } from './components/useMediaQuery';
import type { CatalogEntry } from './structures/catalog';

function App() {
  const sidebar = useRef<SidebarHandle>(null);
  // Open on wide screens; on phones the content would cover half the canvas.
  const [open, setOpen] = useState(() => window.matchMedia(WIDE_QUERY).matches);
  // The structure waiting for a tap on the canvas to say where it goes.
  const [placing, setPlacing] = useState<CatalogEntry | null>(null);

  // Pressing the same kind again cancels; another kind switches.
  const pick = (entry: CatalogEntry) =>
    setPlacing((current) => (current?.kind === entry.kind ? null : entry));
  const cancel = () => setPlacing(null);

  const touch = useMediaQuery('(pointer: coarse)');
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
        startFocus={(size) =>
          uncoveredCenter(size, sidebar.current?.coveredRect() ?? null)
        }
        placing={placing ? () => placing.create() : null}
        onPlaced={cancel}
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
        heading="Add a structure"
        open={open}
        onToggle={() => setOpen((o) => !o)}
        footer={
          <PlacementToast
            position="inline"
            text={open ? hint : null}
            onCancel={cancel}
          />
        }
        actions={
          <AddStructureButtons picked={placing?.kind ?? null} onPick={pick} />
        }
      >
        <AddStructurePalette picked={placing?.kind ?? null} onPick={pick} />
      </Sidebar>
    </main>
  );
}

export default App;
