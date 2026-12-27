import {
  type ReactNode,
  type Ref,
  useId,
  useImperativeHandle,
  useRef,
} from 'react';

import { Icon } from '#components/Icon';

import type { Rect } from '../canvas/style/geometry';
import { useMediaQuery, WIDE_QUERY } from './useMediaQuery';
import { useTooltip } from './useTooltip';

export type SidebarHandle = {
  /** The part of the screen the sidebar visibly covers right now. */
  coveredRect: () => Rect | null;
};

type SidebarProps = {
  ref?: Ref<SidebarHandle>;
  /** Names the sidebar for assistive technology. */
  label: string;
  open: boolean;
  onToggle: () => void;
  /**
   * Icon buttons that are always at hand: in the phone bar, and down the
   * collapsed rail on wide screens.
   */
  actions: ReactNode;
  /** Title of the panel's current content. */
  heading: string;
  /** The panel's content; swapped by the caller for different states. */
  children: ReactNode;
  /** Pinned to the bottom of the panel, below the scrolling content. */
  footer?: ReactNode;
  /**
   * A prompt to open the panel, such as "Algorithms". While the sidebar is
   * collapsed it takes over the bar (phones) or rail (wide): gold text and a
   * gold outline, the actions hidden, and the whole bar one button.
   */
  cue?: string;
  /**
   * Phones only: a place in the bottom bar for controls that must stay at
   * hand whether the panel is open or not (an algorithm's Next and Cancel).
   * Content put there (through a portal) takes the bar's free space.
   */
  barSlot?: Ref<HTMLDivElement>;
  /**
   * Phones only: beside the toggle in the bottom bar, open or collapsed
   * (hidden, like the actions, while a cue takes the bar).
   */
  barEnd?: ReactNode;
};

const toRect = (el: Element | null): Rect | null => {
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { x: r.x, y: r.y, w: r.width, h: r.height };
};

const TRANSITION = 'duration-300 ease-silk motion-reduce:transition-none';

/**
 * Floating glass over the canvas.
 *
 * - Wide screens: one full-height island on the left, about a third of
 *   the window wide (320–440px). Collapsing animates its width down to a
 *   slim rail with the toggle and the action buttons; the panel fades out
 *   (keeping its width, so text doesn't reflow).
 * - Phones: two islands, together half the screen height. A bar with the
 *   actions and the toggle stays fixed along the bottom; the panel floats
 *   above it and fades up when opened, down when closed.
 */
export function Sidebar({
  ref,
  label,
  open,
  onToggle,
  actions,
  heading,
  children,
  footer,
  cue,
  barSlot,
  barEnd,
}: SidebarProps) {
  const panelId = useId();
  const wide = useMediaQuery(WIDE_QUERY);
  const aside = useRef<HTMLElement>(null);
  const bar = useRef<HTMLElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  // On wide screens the open panel already lists every action.
  const cueing = !open && !!cue;
  const actionsHidden = (wide && open) || cueing;
  // The toggle shows its heading only when wide and open, or the cue when
  // there is one; otherwise it's an icon and gets a tooltip.
  const toggleTip = useTooltip(open ? 'Collapse' : 'Expand', {
    side: wide ? 'right' : 'top',
    disabled: (wide && open) || cueing,
  });

  useImperativeHandle(ref, () => ({
    coveredRect: () => {
      if (window.matchMedia(WIDE_QUERY).matches) return toRect(aside.current);
      const barRect = toRect(bar.current);
      const panelRect = open ? toRect(panel.current) : null;
      if (!barRect || !panelRect) return barRect;
      // The panel island sits above the bar: cover from its top down.
      return {
        x: barRect.x,
        y: panelRect.y,
        w: barRect.w,
        h: barRect.y + barRect.h - panelRect.y,
      };
    },
  }));

  return (
    <aside
      ref={aside}
      aria-label={label}
      className={[
        // Phones: an invisible frame stacking the two islands, bar at the
        // bottom. It passes pointer events through to the canvas.
        'pointer-events-none fixed inset-x-2 bottom-2 z-10 flex flex-col-reverse gap-2',
        // Wide: the frame is the island, full height with a margin. It stays
        // full height as content swaps, so the island never resizes.
        `wide:pointer-events-auto wide:inset-x-auto wide:top-4 wide:bottom-4 wide:left-4 wide:flex-col wide:gap-0 wide:overflow-hidden wide:rounded-2xl wide:veil wide:shadow-md wide:transition-[width] ${TRANSITION}`,
        open ? 'wide:w-[clamp(20rem,100vw/3,27.5rem)]' : 'wide:w-16',
      ].join(' ')}
    >
      <header
        ref={bar}
        className="pointer-events-auto relative flex h-16 shrink-0 flex-row-reverse items-center justify-between rounded-2xl veil px-3 shadow-md wide:static wide:flex-row wide:justify-start wide:rounded-none wide:border-0 wide:bg-transparent wide:shadow-none wide:backdrop-filter-none"
      >
        {/* The cue's gold outline. Phones: around the bar. Wide: the header
            isn't positioned, so this spans the whole island. */}
        <span
          aria-hidden
          className={`pointer-events-none absolute inset-0 rounded-2xl transition-opacity ${TRANSITION} ${
            cueing ? '' : 'opacity-0'
          }`}
        >
          <span className="frame-gilded block size-full rounded-[inherit]" />
        </span>
        {/* Wide: the whole row (icon and heading) is the toggle.
            Phones: an icon at the end of the bar, beside the actions. */}
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          aria-label={cueing ? cue : `${heading} panel`}
          {...toggleTip.triggerProps}
          onClick={() => {
            toggleTip.hide();
            onToggle();
          }}
          className={`flex shrink-0 pressable cursor-pointer items-center hover:bg-hover ${
            cueing
              ? // The whole bar or rail. The icon stays where it sits
                // otherwise: 24px in from the end of the bar, or from the
                // rail's top-left corner.
                'absolute inset-0 z-10 flex-row-reverse justify-between rounded-2xl px-6 wide:flex-col wide:items-start wide:justify-between wide:px-0 wide:py-6 wide:pl-4'
              : 'h-10 gap-2 rounded-lg px-3 wide:min-w-0 wide:flex-1'
          }`}
        >
          {/* A window with the panel's strip where the sidebar sits (left
              when wide, the bottom on phones), filled in while it's open. */}
          <Icon
            name="panel-left"
            filled={open}
            className={`hidden wide:block ${cueing ? 'wide:ml-2' : ''}`}
          />
          <Icon name="panel-bottom" filled={open} className="wide:hidden" />
          {cueing ? (
            // Wide: at the foot of the rail, reading upwards like a tab on a
            // left edge, its 32px line centered in the rail.
            <span className="text-gilded font-en-display text-sm font-semibold wide:rotate-180 wide:leading-8 wide:[writing-mode:vertical-rl]">
              {cue}
            </span>
          ) : (
            <span
              className={`hidden min-w-0 flex-1 truncate text-left font-en-display text-sm font-semibold text-muted-foreground transition-opacity wide:block ${TRANSITION} ${
                open ? '' : 'opacity-0'
              }`}
            >
              {heading}
            </span>
          )}
        </button>
        {toggleTip.tooltip}
        {barEnd && (
          <div
            inert={cueing}
            // Pinned beside the toggle; the free space goes past it.
            className={`mr-1 ml-auto flex transition-opacity wide:hidden ${TRANSITION} ${
              cueing ? 'opacity-0' : ''
            }`}
          >
            {barEnd}
          </div>
        )}
        <div
          inert={actionsHidden}
          className={`flex gap-1 transition-opacity wide:absolute wide:top-16 wide:left-3 wide:flex-col ${TRANSITION} ${
            actionsHidden ? 'opacity-0' : ''
          }`}
        >
          {actions}
        </div>
        <div
          ref={barSlot}
          className="flex min-w-0 flex-1 gap-2 empty:hidden wide:hidden"
        />
      </header>
      <div
        ref={panel}
        id={panelId}
        role="region"
        aria-label={heading}
        inert={!open}
        className={[
          // Phones: the second island, fading up from just below its place.
          // No side padding: the content's own padding keeps it inset, so the
          // scrollbar sits on the island's edge. Clipped, so the scrollbar
          // stays inside the rounded corners.
          'flex h-[calc(50dvh-4.5rem)] flex-col overflow-hidden rounded-2xl veil py-2 shadow-md',
          `transition-[opacity,translate] ${TRANSITION}`,
          open ? 'pointer-events-auto' : 'translate-y-4 opacity-0',
          // Wide: plain content inside the island, at a fixed width so it
          // clips (not reflows) while the island narrows. Its width is the
          // open island's minus the 1px border on each side.
          'wide:h-auto wide:min-h-0 wide:w-[calc(clamp(20rem,100vw/3,27.5rem)-2px)] wide:flex-1 wide:translate-y-0 wide:rounded-none wide:border-0 wide:bg-transparent wide:pt-0 wide:pb-3 wide:shadow-none wide:backdrop-filter-none',
        ].join(' ')}
      >
        {/* A flex column, so content can fill the height left and scroll
            inside itself instead (an algorithm's code while it runs). */}
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-2 wide:px-3 narrow:scrollbar-none">
          {/* On phones the bar holds the actions, so the heading sits here. */}
          <h2 className="px-1 pb-1.5 text-center font-en-display text-sm font-semibold text-muted-foreground wide:hidden">
            {heading}
          </h2>
          {children}
        </div>
        {footer && <div className="shrink-0 px-2 wide:px-3">{footer}</div>}
      </div>
    </aside>
  );
}
