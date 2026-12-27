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
}: SidebarProps) {
  const panelId = useId();
  const wide = useMediaQuery(WIDE_QUERY);
  const aside = useRef<HTMLElement>(null);
  const bar = useRef<HTMLElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  // On wide screens the open panel already lists every action.
  const actionsHidden = wide && open;
  // The toggle shows its heading only when wide and open; otherwise it's an
  // icon and gets a tooltip.
  const toggleTip = useTooltip(open ? 'Collapse' : 'Expand', {
    side: wide ? 'right' : 'top',
    disabled: wide && open,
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
        'pointer-events-none fixed inset-x-3 bottom-3 z-10 flex flex-col-reverse gap-2',
        // Wide: the frame is the island, full height with a margin. It stays
        // full height as content swaps, so the island never resizes.
        `md:pointer-events-auto md:inset-x-auto md:top-4 md:bottom-4 md:left-4 md:flex-col md:gap-0 md:overflow-hidden md:rounded-2xl md:veil md:shadow-md md:transition-[width] ${TRANSITION}`,
        open ? 'md:w-[clamp(20rem,100vw/3,27.5rem)]' : 'md:w-16',
      ].join(' ')}
    >
      <header
        ref={bar}
        className="pointer-events-auto flex h-16 shrink-0 flex-row-reverse items-center justify-between rounded-2xl veil px-3 shadow-md md:flex-row md:justify-start md:rounded-none md:border-0 md:bg-transparent md:shadow-none md:backdrop-filter-none"
      >
        {/* Wide: the whole row (chevron and heading) is the toggle.
            Phones: an icon at the end of the bar, beside the actions. */}
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          aria-label={`${heading} panel`}
          {...toggleTip.triggerProps}
          onClick={() => {
            toggleTip.hide();
            onToggle();
          }}
          className="flex h-10 shrink-0 pressable cursor-pointer items-center gap-2 rounded-lg px-3 hover:bg-hover md:min-w-0 md:flex-1"
        >
          {/* Points the way the sidebar will move: down/up on phones, left/right when wide. */}
          <Icon
            name="chevron"
            className={`transition-[rotate] ${TRANSITION} ${open ? 'md:rotate-90' : 'rotate-180 md:-rotate-90'}`}
          />
          <span
            className={`hidden min-w-0 flex-1 truncate text-left font-en-display text-sm font-semibold text-muted-foreground transition-opacity md:block ${TRANSITION} ${
              open ? '' : 'opacity-0'
            }`}
          >
            {heading}
          </span>
        </button>
        {toggleTip.tooltip}
        <div
          inert={actionsHidden}
          className={`flex gap-1 transition-opacity md:absolute md:top-16 md:left-3 md:flex-col ${TRANSITION} ${
            actionsHidden ? 'opacity-0' : ''
          }`}
        >
          {actions}
        </div>
      </header>
      <div
        ref={panel}
        id={panelId}
        role="region"
        aria-label={heading}
        inert={!open}
        className={[
          // Phones: the second island, fading up from just below its place.
          'flex h-[calc(50dvh-4.5rem)] flex-col rounded-2xl veil p-3 shadow-md',
          `transition-[opacity,translate] ${TRANSITION}`,
          open ? 'pointer-events-auto' : 'translate-y-4 opacity-0',
          // Wide: plain content inside the island, at a fixed width so it
          // clips (not reflows) while the island narrows. Its width is the
          // open island's minus the 1px border on each side.
          'md:h-auto md:min-h-0 md:w-[calc(clamp(20rem,100vw/3,27.5rem)-2px)] md:flex-1 md:translate-y-0 md:rounded-none md:border-0 md:bg-transparent md:px-3 md:pt-0 md:shadow-none md:backdrop-filter-none',
        ].join(' ')}
      >
        <div className="min-h-0 flex-1 overflow-y-auto">
          {/* On phones the bar holds the actions, so the heading sits here. */}
          <h2 className="px-1 pt-1 pb-2 font-en-display text-sm font-semibold text-muted-foreground md:hidden">
            {heading}
          </h2>
          {children}
        </div>
        {footer && <div className="shrink-0">{footer}</div>}
      </div>
    </aside>
  );
}
