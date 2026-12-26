import { useEffect, useState } from 'react';
import { Clock } from 'lucide-react';

export default function RoomTimer({ phase, phaseStartedAt, phaseDurationSeconds, onSwitchPhase }) {
  const [remaining, setRemaining] = useState(phaseDurationSeconds || 1800);

  useEffect(() => {
    const compute = () => {
      const normalized =
        typeof phaseStartedAt === 'string' && !/[zZ]|[+-]\d{2}:\d{2}$/.test(phaseStartedAt)
          ? `${phaseStartedAt}Z`
          : phaseStartedAt;
      const startMs = new Date(normalized).getTime();
      const elapsedSec = Math.max(0, Math.floor((Date.now() - startMs) / 1000));
      setRemaining(Math.max(0, (phaseDurationSeconds || 1800) - elapsedSec));
    };
    compute();
    const id = setInterval(compute, 1000);
    return () => clearInterval(id);
  }, [phaseStartedAt, phaseDurationSeconds]);

  const mins = String(Math.floor(remaining / 60)).padStart(2, '0');
  const secs = String(remaining % 60).padStart(2, '0');
  const isReview = phase === 'peer_review';
  const lowTime = remaining < 120;

  return (
    <div className="flex items-center gap-2">
      <div
        className={`flex items-center gap-2 px-3 py-1.5 rounded-[10px] border font-mono text-xs font-medium ${
          lowTime
            ? 'bg-medium/12 border-medium/35 text-medium'
            : isReview
              ? 'bg-easy/12 border-easy/30 text-easy'
              : 'bg-slate-100 dark:bg-surface border-slate-200 dark:border-border/45 text-slate-900 dark:text-text'
        }`}
      >
        <Clock className="w-3.5 h-3.5" strokeWidth={1.5} />
        <span>
          {mins}:{secs}
        </span>
        <span className="font-sans text-[11px] font-normal opacity-80 pl-2 border-l border-current/20">
          {isReview ? 'Review' : 'Solo'}
        </span>
      </div>

      <button
        type="button"
        onClick={() => onSwitchPhase(isReview ? 'solo_solve' : 'peer_review')}
        className="obs-btn-ghost text-[11px] px-2.5 py-1.5"
      >
        {isReview ? '30m Solo' : '15m Review'}
      </button>
    </div>
  );
}
