import type { OperationField } from '../structures/capabilities';

/** A small heading over a section of the sidebar panel. */
export const SECTION_HEADING =
  'px-1 pb-1.5 font-en-display text-sm font-semibold text-muted-foreground wide:pb-2';

/** Example input for each kind of field, unless the field gives its own. */
export const PLACEHOLDER: Record<OperationField['kind'], string> = {
  value: '42',
  index: '0',
  values: '3, 1, 4',
};
