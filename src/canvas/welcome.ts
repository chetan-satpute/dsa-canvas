import { font, type Palette } from './style/palette';

/**
 * The welcome on an empty canvas: the title, a tagline, how to start, and
 * how to move around. Drawn in the world, centred on the origin (where the
 * canvas first looks), so it pans and zooms like everything else.
 */
export type WelcomeLine = {
  text: string;
  role: 'title' | 'tagline' | 'step' | 'hint';
};

/** The widest a line may be: a 360px phone, less the canvas' margins. */
export const WELCOME_MAX_WIDTH = 328;

/** How long the welcome takes to fade out (or back in). */
export const WELCOME_FADE_MS = 200;

/** The welcome's lines, worded for touch (tap) or a mouse (click). */
export function welcomeLines(touch: boolean): WelcomeLine[] {
  const press = touch ? 'tap' : 'click';
  return [
    { text: 'DSA Canvas', role: 'title' },
    { text: 'Watch algorithms work, step by step', role: 'tagline' },
    { text: `Pick a structure, then ${press} to place it`, role: 'step' },
    {
      text: `${touch ? 'Tap' : 'Click'} it for operations and algorithms`,
      role: 'step',
    },
    {
      text: touch
        ? 'Drag to pan, pinch to zoom'
        : 'Scroll to pan, Ctrl + scroll to zoom',
      role: 'hint',
    },
  ];
}

/** Each role's font size, colour, and space above it (from the line before). */
const STYLE: Record<
  WelcomeLine['role'],
  { size: number; color: 'foreground' | 'muted' | 'track'; gap: number }
> = {
  title: { size: 40, color: 'foreground', gap: 0 },
  tagline: { size: 16, color: 'muted', gap: 12 },
  step: { size: 14, color: 'muted', gap: 8 },
  hint: { size: 14, color: 'track', gap: 20 },
};
/** Extra space between the tagline and the first step. */
const STEPS_GAP = 20;

/** A line placed: centred on x = 0, its middle at `y`. */
export type PlacedLine = WelcomeLine & {
  size: number;
  y: number;
  color: 'foreground' | 'muted' | 'track';
};

/** Stacks `lines` top to bottom, the whole block centred on the origin. */
export function layoutWelcome(lines: readonly WelcomeLine[]): PlacedLine[] {
  let top = 0;
  const placed = lines.map((line, i) => {
    const { size, color, gap } = STYLE[line.role];
    if (i > 0) {
      top += gap;
      if (line.role === 'step' && lines[i - 1].role === 'tagline')
        top += STEPS_GAP;
    }
    const y = top + size / 2;
    top += size;
    return { ...line, size, color, y };
  });
  const shift = top / 2;
  return placed.map((line) => ({ ...line, y: line.y - shift }));
}

/** Draws the welcome at `alpha` opacity (nothing at all once 0). */
export function drawWelcome(
  ctx: CanvasRenderingContext2D,
  lines: readonly WelcomeLine[],
  p: Palette,
  alpha: number,
) {
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const line of layoutWelcome(lines)) {
    ctx.font = font(line.size);
    ctx.fillStyle = p[line.color];
    ctx.fillText(line.text, 0, line.y);
  }
  ctx.restore();
}

/**
 * The welcome's opacity at `now`: heading to 1 when `visible`, else to 0,
 * over `duration` ms from `changedAt` (when it last turned). -Infinity for
 * `changedAt` means it never turned: it's already there.
 */
export function welcomeAlpha(
  visible: boolean,
  changedAt: number,
  now: number,
  duration = WELCOME_FADE_MS,
): number {
  const t =
    duration <= 0 ? 1 : Math.min(1, Math.max(0, (now - changedAt) / duration));
  return visible ? t : 1 - t;
}
