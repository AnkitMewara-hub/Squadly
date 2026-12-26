/**
 * Muted status and difficulty indicators.
 * Difficulty renders as a small dot + colored text (no loud filled pills).
 */

export function DifficultyBadge({ difficulty }) {
  const styles = {
    Easy: { text: 'text-easy', dot: 'bg-easy' },
    Medium: { text: 'text-medium', dot: 'bg-medium' },
    Hard: { text: 'text-hard', dot: 'bg-hard' },
  };
  const cfg = styles[difficulty] || { text: 'text-text-muted', dot: 'bg-text-subtle' };
  return (
    <span className={`inline-flex items-center gap-1.5 text-[12px] font-medium shrink-0 ${cfg.text}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} aria-hidden="true" />
      {difficulty}
    </span>
  );
}

export function StatusPill({ status }) {
  const map = {
    solving: { label: 'Thinking', cls: 'text-text-muted', dot: 'bg-accent' },
    stuck: { label: 'Blocked', cls: 'text-medium', dot: 'bg-medium' },
    ready: { label: 'Locked', cls: 'text-accent-text', dot: 'bg-accent' },
    revealed: { label: 'Revealed', cls: 'text-easy', dot: 'bg-easy' },
    done: { label: 'Solved', cls: 'text-easy', dot: 'bg-easy' },
  };
  const cfg = map[status] || map.solving;
  return (
    <span className={`inline-flex items-center gap-1.5 text-[12px] font-medium shrink-0 ${cfg.cls}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} aria-hidden="true" />
      {cfg.label}
    </span>
  );
}

export function LangBadge({ language }) {
  return (
    <span className="inline-flex items-center px-1.5 py-0.5 rounded-[6px] text-[12px] font-medium bg-raised border border-border text-text-muted shrink-0">
      {language || 'Python'}
    </span>
  );
}
