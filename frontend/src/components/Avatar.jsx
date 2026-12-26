import ProgressRing from './ProgressRing';

/**
 * @param {{ user?: { name?: string; username?: string; avatar_url?: string | null } | null; size?: 'xs'|'sm'|'md'|'lg'|'xl'; className?: string; progressPct?: number }} props
 */
export default function Avatar({ user, size = 'sm', className = '', progressPct = undefined }) {
  const sizes = {
    xs: { px: 24, box: 'w-6 h-6 text-[12px]' },
    sm: { px: 28, box: 'w-7 h-7 text-[12px]' },
    md: { px: 34, box: 'w-[34px] h-[34px] text-[12px]' },
    lg: { px: 44, box: 'w-11 h-11 text-[14px]' },
    xl: { px: 56, box: 'w-14 h-14 text-[18px]' },
  }[size] || { px: 28, box: 'w-7 h-7 text-[12px]' };

  const rawName = user?.name || user?.username || 'Q';
  const initials = rawName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  const circle = user?.avatar_url ? (
    <img
      src={user.avatar_url}
      alt={rawName}
      className={`${sizes.box} rounded-full object-cover border border-border shrink-0 ${className}`}
    />
  ) : (
    <div
      aria-label={rawName}
      className={`${sizes.box} rounded-full bg-avatar-bg text-avatar-fg font-semibold flex items-center justify-center shrink-0 select-none ${className}`}
    >
      {initials || 'Q'}
    </div>
  );

  if (typeof progressPct === 'number') {
    return (
      <ProgressRing
        pct={progressPct}
        size={sizes.px + 10}
        strokeWidth={2.5}
        tone="achievement"
        label={`${rawName} level progress ${progressPct}%`}
      >
        {circle}
      </ProgressRing>
    );
  }
  return circle;
}
