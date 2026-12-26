import { Icon } from '#components/Icon';
import { type Status, StatusIcon } from '#components/Status';

type ToastProps = {
  status: Status;
  text: string;
  onDismiss?: () => void;
  /** Names the dismiss button; "Dismiss" unless dismissing means more. */
  dismissLabel?: string;
};

/** The theme's toast (celestial-theme Toast): glass, a status icon, a line of text. */
export function Toast({
  status,
  text,
  onDismiss,
  dismissLabel = 'Dismiss',
}: ToastProps) {
  return (
    <div className="flex min-h-13 items-center gap-3 rounded-xl veil py-2.5 pr-2.5 pl-4 text-sm shadow-md">
      <StatusIcon status={status} />
      <p className="flex-1 font-semibold">{text}</p>
      {onDismiss && (
        <button
          type="button"
          aria-label={dismissLabel}
          onClick={onDismiss}
          className="grid size-8 pressable cursor-pointer place-items-center rounded-lg text-muted-foreground hover:bg-hover hover:text-foreground"
        >
          <Icon name="close" />
        </button>
      )}
    </div>
  );
}
