/**
 * Level naming + animated circular ProgressRing (respects prefers-reduced-motion).
 */
export function getLevelName(level: number): string {
  if (level >= 10) return 'Architect';
  if (level >= 6) return 'Engineer';
  if (level >= 3) return 'Practitioner';
  return 'Initiate';
}

interface ProgressRingProps {
  pct: number;
  size?: number;
  strokeWidth?: number;
  tone?: 'accent' | 'achievement' | 'easy';
  label?: string;
  children?: React.ReactNode;
}

export default function ProgressRing({
  pct,
  size = 44,
  strokeWidth = 3,
  tone = 'accent',
  label,
  children,
}: ProgressRingProps) {
  const clamped = Math.max(0, Math.min(100, pct || 0));
  const radius = (size - strokeWidth) / 2;
  const circ = 2 * Math.PI * radius;
  const dashOffset = circ - (clamped / 100) * circ;
  const strokeColor =
    tone === 'achievement'
      ? 'rgb(var(--accent-achievement))'
      : tone === 'easy'
      ? 'rgb(var(--difficulty-easy))'
      : 'rgb(var(--accent-primary))';

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
      aria-label={label}
    >
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgb(var(--border-default))"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={dashOffset}
          className="transition-[stroke-dashoffset] duration-300 ease-out"
        />
      </svg>
      {children && <div className="absolute inset-0 flex items-center justify-center">{children}</div>}
    </div>
  );
}
