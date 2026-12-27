import { Icon, type IconName } from '#components/Icon';
import { IconButton } from '#components/IconButton';

import type { CatalogEntry, StructureKind } from '../structures/catalog';
import { STRUCTURE_CATALOG } from '../structures/catalog';
import { useMediaQuery, WIDE_QUERY } from './useMediaQuery';

const ICON: Record<StructureKind, IconName> = {
  array: 'array',
  list: 'list',
  bst: 'tree',
  heap: 'heap',
};

type PickProps = {
  /** The kind being placed right now, if any. */
  picked: StructureKind | null;
  /** Pressing a button picks its kind to place on the canvas. */
  onPick: (entry: CatalogEntry) => void;
};

/** One labelled row per structure kind; pressing it picks that kind to place. */
export function AddStructurePalette({ picked, onPick }: PickProps) {
  return (
    <ul className="flex flex-col gap-1">
      {STRUCTURE_CATALOG.map((entry) => (
        <li key={entry.kind}>
          <button
            type="button"
            aria-pressed={picked === entry.kind}
            onClick={() => onPick(entry)}
            className="flex w-full pressable cursor-pointer items-center gap-3 rounded-lg p-2.5 text-left hover:bg-hover aria-pressed:bg-selected"
          >
            <span className="grid size-10 shrink-0 place-items-center rounded-md bg-muted">
              <Icon name={ICON[entry.kind]} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">{entry.name}</span>
              <span className="block truncate text-sm text-muted-foreground">
                {entry.description}
              </span>
            </span>
            <Icon name="plus" className="text-muted-foreground" />
          </button>
        </li>
      ))}
    </ul>
  );
}

/** The same actions as compact icon buttons, for the bar and the rail. */
export function AddStructureButtons({ picked, onPick }: PickProps) {
  const wide = useMediaQuery(WIDE_QUERY);
  return STRUCTURE_CATALOG.map((entry) => (
    <IconButton
      key={entry.kind}
      label={`Add ${entry.name.toLowerCase()}`}
      icon={ICON[entry.kind]}
      side={wide ? 'right' : 'top'}
      pressed={picked === entry.kind}
      onClick={() => onPick(entry)}
    />
  ));
}
