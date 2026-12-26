import {
  type FocusEvent,
  type KeyboardEvent,
  type PointerEvent,
  useId,
  useRef,
} from 'react';

export type TooltipSide = 'top' | 'right';

const SIDE: Record<TooltipSide, string> = {
  top: 'my-1.5 [--from:0_0.25rem] [position-area:top] [position-try-fallbacks:flip-block]',
  right:
    'mx-1.5 [--from:-0.25rem_0] [position-area:right] [position-try-fallbacks:flip-inline]',
};

/**
 * A glass tooltip anchored to its trigger, as in the theme's IconButton:
 * shown on mouse hover or keyboard focus (never on a tap, which would leave
 * nothing to close it), hidden on leave, blur or Escape. Spread
 * `triggerProps` on the trigger and render `tooltip` beside it.
 */
export function useTooltip(
  text: string,
  { side = 'top' as TooltipSide, disabled = false } = {},
) {
  const id = useId();
  const anchor = `--${id}`;
  const ref = useRef<HTMLSpanElement>(null);

  const show = () => {
    const el = ref.current;
    if (!disabled && el && !el.matches(':popover-open')) el.showPopover();
  };
  const hide = () => {
    const el = ref.current;
    if (el?.matches(':popover-open')) el.hidePopover();
  };

  const triggerProps = {
    style: { anchorName: anchor },
    onPointerEnter: (e: PointerEvent) => {
      if (e.pointerType === 'mouse') show();
    },
    onPointerLeave: hide,
    onFocus: (e: FocusEvent<HTMLElement>) => {
      if (e.currentTarget.matches(':focus-visible')) show();
    },
    onBlur: hide,
    onKeyDown: (e: KeyboardEvent) => {
      if (e.key === 'Escape') hide();
    },
  };

  const tooltip = (
    <span
      ref={ref}
      id={id}
      role="tooltip"
      popover="manual"
      style={{ positionAnchor: anchor }}
      className={`pointer-events-none reveal rounded-md veil px-2.5 py-1 text-xs font-semibold text-popover-foreground shadow-md ${SIDE[side]}`}
    >
      {text}
    </span>
  );

  return { id, triggerProps, tooltip, hide };
}
