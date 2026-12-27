/** Stroke icons on a 16×16 grid, drawn in the current text colour. */
const ICONS = {
  chevron: 'm4 6 4 4 4-4',
  close: 'm4 4 8 8m0-8-8 8',
  plus: 'M8 3v10M3 8h10',
  play: 'M5 3.25v9.5L12.5 8 5 3.25Z',
  trash: 'M2.5 4.5h11M6 4.5v-2h4v2M4 4.5l.75 9h6.5l.75-9M6.75 7v4M9.25 7v4',
  array: 'M1.5 5.5h13v5h-13zM5.83 5.5v5M10.17 5.5v5',
  list: 'M1.5 6h4v4h-4zM10.5 6h4v4h-4zM5.5 8h4M8 6.5 9.5 8 8 9.5',
  tree: 'M6 1.5h4v3H6zM1.5 11.5h4v3h-4zM10.5 11.5h4v3h-4zM8 4.5V8M3.5 11.5V8h9v3.5',
  heap: 'M6 1.5h4v3H6zM1.5 6.5h4v2.5h-4zM10.5 6.5h4v2.5h-4zM7 4.5 3.5 6.5M9 4.5l3.5 2M1.5 11.5h13v3h-13zM5.83 11.5v3M10.17 11.5v3',
  message:
    'M3.5 2.5h9a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2H7.5L4.5 14v-2.5h-1a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2Z',
  // A window with the sidebar's strip: down the left (wide screens) or
  // along the bottom (phones).
  'panel-left':
    'M3.5 2.5h9a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2ZM6 2.5v11',
  'panel-bottom':
    'M3.5 2.5h9a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2ZM1.5 9.5h13',
};

/** Parts some icons fill in when `filled`: the panel icons' strip. */
const FILLS: Partial<Record<keyof typeof ICONS, string>> = {
  'panel-left': 'M3.5 2.5H6v11H3.5a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2Z',
  'panel-bottom': 'M1.5 9.5h13v2a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2Z',
};

export type IconName = keyof typeof ICONS;

type IconProps = {
  name: IconName;
  className?: string;
  /** Filled as well as stroked (for closed shapes like play). */
  solid?: boolean;
  /** Fills in the icon's marked part, if it has one (a panel's strip). */
  filled?: boolean;
};

export function Icon({
  name,
  className = '',
  solid = false,
  filled = false,
}: IconProps) {
  const fill = filled ? FILLS[name] : undefined;
  return (
    <svg
      viewBox="0 0 16 16"
      className={`size-4 shrink-0 ${className}`}
      fill={solid ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {fill && <path d={fill} fill="currentColor" stroke="none" />}
      <path d={ICONS[name]} />
    </svg>
  );
}
