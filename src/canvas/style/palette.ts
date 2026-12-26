/**
 * Theme colors for canvas drawing, read from the Celestial semantic roles in
 * src/theme.css. Roles (not primitives) so the canvas follows Night/Dawn.
 */
export type Palette = {
  background: string;
  /** Node fills. */
  raised: string;
  foreground: string;
  /** Labels. */
  muted: string;
  /** Grid dots. */
  border: string;
  /** Edges. */
  line: string;
  /** Default node outline and band. */
  track: string;
  /** Algorithm states. */
  active: string;
  visited: string;
  comparing: string;
  removed: string;
};

/** CSS custom property each palette entry is read from. */
export const PALETTE_ROLES: Record<keyof Palette, string> = {
  background: '--background',
  raised: '--popover',
  foreground: '--foreground',
  muted: '--muted-foreground',
  border: '--border',
  line: '--input',
  track: '--track',
  active: '--ring',
  visited: '--success',
  comparing: '--accent',
  removed: '--danger',
};

/** Night values, used when a role can't be read (and in tests). */
export const NIGHT_PALETTE: Palette = {
  background: '#090915',
  raised: '#1e1d36',
  foreground: '#f5f5fb',
  muted: '#aeaecb',
  border: '#2c2b49',
  line: '#8282a7',
  track: '#5c5c83',
  active: '#83a0ff',
  visited: '#3dbea1',
  comparing: '#cc9d50',
  removed: '#ff6f93',
};

export function readPalette(
  getValue: (property: string) => string,
  fallback: Palette = NIGHT_PALETTE,
): Palette {
  const palette = { ...fallback };
  for (const key of Object.keys(PALETTE_ROLES) as (keyof Palette)[]) {
    const value = (getValue(PALETTE_ROLES[key]) ?? '').trim();
    if (value) palette[key] = value;
  }
  return palette;
}

/** All canvas text is Ubuntu Mono (`--font-code` in src/theme.css). */
export const CANVAS_FONT = "'Ubuntu Mono', ui-monospace, monospace";

/**
 * Canvas text doesn't trigger web-font loading reliably, so this face is
 * loaded explicitly before the first full render.
 */
export const CANVAS_FONT_FACES = [`400 16px ${CANVAS_FONT}`];

export function font(size: number): string {
  return `400 ${size}px ${CANVAS_FONT}`;
}
