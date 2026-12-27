import { Icon } from '#components/Icon';

import { FEEDBACK_URL } from '../feedback';
import { useTooltip } from './useTooltip';

/** What a screen reader hears: where the link goes, and that it's a new tab. */
const LABEL = 'Send feedback on GitHub (opens in a new tab)';

/** Opens a new tab, with no link back to this page or where it came from. */
const NEW_TAB = { target: '_blank', rel: 'noopener noreferrer' } as const;

/**
 * Phones: an icon in the bottom bar, beside the panel toggle, opening a
 * new feedback discussion on GitHub. Its tooltip (mouse and keyboard
 * only) says what it is.
 */
export function FeedbackIconLink() {
  const tip = useTooltip('Send feedback');
  return (
    <>
      <a
        href={FEEDBACK_URL}
        {...NEW_TAB}
        aria-label={LABEL}
        {...tip.triggerProps}
        className="grid size-10 shrink-0 pressable place-items-center rounded-lg hover:bg-hover"
      >
        <Icon name="message" />
      </a>
      {tip.tooltip}
    </>
  );
}

/** Wide screens: a quiet text link at the foot of the open sidebar. */
export function FeedbackTextLink({ className = '' }: { className?: string }) {
  return (
    <a
      href={FEEDBACK_URL}
      {...NEW_TAB}
      aria-label={LABEL}
      className={`flex h-9 items-center justify-center gap-1.5 rounded-lg text-xs text-muted-foreground hover:bg-hover hover:text-foreground ${className}`}
    >
      <Icon name="message" className="size-3.5" />
      Send feedback
    </a>
  );
}
