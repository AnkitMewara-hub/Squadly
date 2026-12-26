import { CheckCircle2, Lock, MessageSquare, Users } from 'lucide-react';

const STEPS = [
  { id: 1, label: 'Gather Squad', desc: 'Up to 4 peers & pick a pattern level', icon: Users },
  { id: 2, label: 'Blind Approach Lock', desc: 'Submit your logic before seeing others', icon: Lock },
  { id: 3, label: 'Peer Review & Debate', desc: 'Challenge edge cases & complexity', icon: MessageSquare },
];

export default function StudyStepBar({ activeStep = 1 }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
      {STEPS.map(({ id, label, desc, icon: Icon }) => {
        const done = activeStep > id;
        const current = activeStep === id;
        return (
          <div
            key={id}
            className={`rounded-[12px] border px-3.5 py-2.5 flex items-center gap-3 transition-colors duration-150 ${
              current
                ? 'bg-blue-50 dark:bg-surface border-accent dark:border-accent/70 border-l-2 '
                : done
                  ? 'bg-emerald-50/70 dark:bg-surface border-easy/35 '
                  : 'bg-foreground/80 dark:bg-surface border-slate-200 dark:border-border/35'
            }`}
          >
            <div
              className={`w-8 h-8 rounded-[8px] flex items-center justify-center shrink-0 border ${
                current
                  ? 'bg-accent/15 border-accent/40 text-accent-text dark:text-accent-text'
                  : done
                    ? 'bg-easy/15 border-easy/30 text-easy'
                    : 'bg-slate-100 dark:bg-raised border-slate-200 dark:border-border/40 text-text-muted'
              }`}
            >
              {done ? (
                <CheckCircle2 className="w-4 h-4" strokeWidth={1.5} />
              ) : (
                <Icon className="w-4 h-4" strokeWidth={1.5} />
              )}
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-900 dark:text-text flex items-center gap-1.5 tracking-tight">
                <span
                  className={`font-mono text-[10px] ${
                    done ? 'text-easy' : current ? 'text-accent-text dark:text-accent-text' : 'text-text-muted'
                  }`}
                >
                  0{id}
                </span>
                <span className="truncate">{label}</span>
              </div>
              <div className="text-[11px] text-slate-500 dark:text-text-muted/80 truncate">{desc}</div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
