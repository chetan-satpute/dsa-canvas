import { Icon, type IconName } from '#components/Icon';

import { type TooltipSide, useTooltip } from './useTooltip';

type IconButtonProps = {
  /** Names the button, and is its tooltip. */
  label: string;
  icon: IconName;
  onClick?: () => void;
  side?: TooltipSide;
  /** For toggle buttons: shown highlighted and announced as pressed. */
  pressed?: boolean;
};

/** An icon on its own, named by a tooltip (the theme's IconButton). */
export function IconButton({
  label,
  icon,
  onClick,
  side = 'top',
  pressed,
}: IconButtonProps) {
  const tip = useTooltip(label, { side });
  return (
    <>
      <button
        type="button"
        aria-labelledby={tip.id}
        aria-pressed={pressed}
        onClick={onClick}
        {...tip.triggerProps}
        className="grid size-10 shrink-0 pressable cursor-pointer place-items-center rounded-lg hover:bg-hover aria-pressed:bg-selected"
      >
        <Icon name={icon} />
      </button>
      {tip.tooltip}
    </>
  );
}
