/** Status colours and icons, from the theme (celestial-theme Status). */
const STATUS = {
  success: { tint: 'tint-success', text: 'text-success' },
  info: { tint: 'tint-info', text: 'text-info' },
  warning: { tint: 'tint-warning', text: 'text-warning' },
  danger: { tint: 'tint-danger', text: 'text-danger' },
};

export type Status = keyof typeof STATUS;

const PATHS: Record<Status, string> = {
  success: 'M10 2a8 8 0 1 0 0 16 8 8 0 0 0 0-16Zm-3.2 8.2 2.2 2.2 4.2-4.8',
  info: 'M10 2a8 8 0 1 0 0 16 8 8 0 0 0 0-16Zm0 7v5m0-7.6v.1',
  warning:
    'M8.7 3.3 2 14.8A1.5 1.5 0 0 0 3.3 17h13.4a1.5 1.5 0 0 0 1.3-2.2L11.3 3.3a1.5 1.5 0 0 0-2.6 0ZM10 8v3.5m0 2.4v.1',
  danger: 'M10 2a8 8 0 1 0 0 16 8 8 0 0 0 0-16Zm0 4.5v4.7m0 2.4v.1',
};

export function StatusIcon({
  status,
  className = '',
}: {
  status: Status;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 20 20"
      className={`size-5 shrink-0 ${STATUS[status].text} ${className}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d={PATHS[status]} />
    </svg>
  );
}
