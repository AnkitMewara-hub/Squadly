import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Radar, Sparkles, UserCheck, Users, X, Zap } from 'lucide-react';
import api from '../api/client';
import { useNotifications } from '../context/NotificationContext';

export default function AutoMatchCard({ problems: externalProblems = null, compact = false }) {
  const { queueState, joinQueue, fillQueueNow, leaveQueue, pushToast } = useNotifications();
  const [selectedMode, setSelectedMode] = useState('squad');
  const [problemSlug, setProblemSlug] = useState('pair-sum-sorted');
  const [internalProblems, setInternalProblems] = useState([]);
  const [busy, setBusy] = useState(false);
  const [elapsed, setElapsed] = useState(0);

  const problems = externalProblems && externalProblems.length > 0 ? externalProblems : internalProblems;

  useEffect(() => {
    if (externalProblems) return;
    api
      .get('/dsa/problems')
      .then(({ data }) => {
        setInternalProblems(data);
        if (data.length > 0) setProblemSlug(data[0].slug);
      })
      .catch(() => {});
  }, [externalProblems]);

  const isSearching = queueState?.status === 'searching';

  useEffect(() => {
    if (!isSearching) {
      setElapsed(0);
      return undefined;
    }
    const startRaw = queueState?.joined_at;
    const normalized =
      typeof startRaw === 'string' && !/[zZ]|[+-]\d{2}:\d{2}$/.test(startRaw)
        ? `${startRaw}Z`
        : startRaw;
    const startMs = normalized ? new Date(normalized).getTime() : Date.now();
    const tick = () => setElapsed(Math.max(0, Math.floor((Date.now() - startMs) / 1000)));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [isSearching, queueState?.joined_at]);

  const mins = String(Math.floor(elapsed / 60)).padStart(2, '0');
  const secs = String(elapsed % 60).padStart(2, '0');

  const handleStartMatch = async () => {
    setBusy(true);
    try {
      await joinQueue(selectedMode, problemSlug);
    } catch (err) {
      pushToast(err?.response?.data?.detail || 'Could not enter pairing queue.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleFillNow = async () => {
    setBusy(true);
    try {
      await fillQueueNow();
    } catch (err) {
      pushToast(err?.response?.data?.detail || 'Could not pair demo peers right now.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleCancel = async () => {
    setBusy(true);
    try {
      await leaveQueue();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={`obs-card overflow-hidden ${compact ? 'p-4' : 'p-5'}`}>
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-accent/12 border border-accent/30 text-[10px] font-mono uppercase tracking-wider text-accent-text dark:text-accent-text mb-2">
            <Sparkles className="w-3 h-3" strokeWidth={1.5} />
            Smart Peer Pairing · Weighted Cosine
          </div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-text tracking-[-0.02em]">
            Auto-pair into a study room
          </h2>
          <p className="text-xs text-slate-500 dark:text-text-muted mt-0.5">
            Matches by primary language (2× weight) and pattern proficiency.
          </p>
        </div>

        <div className="flex items-center gap-2 text-[11px] font-mono">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 dark:bg-surface border border-slate-200 dark:border-border/40 text-text-muted">
            <span className="w-1.5 h-1.5 rounded-full bg" />
            Pair <strong className="text-slate-900 dark:text-text">{queueState?.duo_searching_total || 0}</strong>
          </span>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 dark:bg-surface border border-slate-200 dark:border-border/40 text-text-muted">
            <span className="w-1.5 h-1.5 rounded-full bg-easy" />
            Quad <strong className="text-slate-900 dark:text-text">{queueState?.squad_searching_total || 0}</strong>
          </span>
        </div>
      </div>

      {!isSearching ? (
        <div className="space-y-3.5">
          <div className="grid sm:grid-cols-2 gap-2.5">
            {[
              {
                id: 'duo',
                title: 'Study Pair (Duo)',
                sub: '2 peers · Focused 1-on-1 debate',
                icon: UserCheck,
                activeCls: 'border-accent bg-blue-50 dark:bg-raised',
                badgeCls: 'bg-accent/15 text-accent-text dark:text-accent-text border-accent/35',
              },
              {
                id: 'squad',
                title: 'Study Group (Quad)',
                sub: '4 peers · Compare 4 approaches blind',
                icon: Users,
                activeCls: 'border-accent bg-blue-50 dark:bg-raised',
                badgeCls: 'bg-easy/15 text-easy border-easy/30',
              },
            ].map(({ id, title, sub, icon: Icon, activeCls, badgeCls }) => {
              const active = selectedMode === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setSelectedMode(id)}
                  className={`p-3.5 rounded-[12px] border text-left transition-colors ${
                    active
                      ? activeCls
                      : 'border-slate-200 dark:border-border/35 bg-slate-50 dark:bg-surface hover:bg-slate-100 dark:hover:bg-raised'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <Icon className={`w-4 h-4 ${active ? 'text-accent-text dark:text-accent-text' : 'text-text-muted'}`} strokeWidth={1.5} />
                    <span
                      className={`text-[10px] font-mono px-2 py-0.5 rounded-full border ${
                        active ? badgeCls : 'bg-slate-200/70 dark:bg-surface border-slate-200 dark:border-border/40 text-text-muted'
                      }`}
                    >
                      {id === 'duo' ? '2 peers' : '4 peers'}
                    </span>
                  </div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-text tracking-tight">{title}</div>
                  <div className="text-xs text-slate-500 dark:text-text-muted mt-0.5">{sub}</div>
                </button>
              );
            })}
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <select
              value={problemSlug}
              onChange={(e) => setProblemSlug(e.target.value)}
              className="obs-input flex-1 px-3 py-2 text-xs sm:text-sm"
            >
              {problems.length === 0 && <option value="pair-sum-sorted">Pair Sum in Sorted Array</option>}
              {problems.map((p) => (
                <option key={p.slug} value={p.slug} className="bg-surface text-text">
                  [{p.pattern_name} · L{p.level}] {p.title} ({p.difficulty})
                </option>
              ))}
            </select>

            <motion.button
              whileTap={{ scale: 0.96 }}
              type="button"
              disabled={busy}
              onClick={handleStartMatch}
              className="obs-btn-primary px-5 py-2 text-xs sm:text-sm inline-flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <Zap className="w-3.5 h-3.5" strokeWidth={1.5} />
              {busy ? 'Pairing...' : selectedMode === 'duo' ? 'Find Partner' : 'Auto-Pair Quad'}
            </motion.button>
          </div>
        </div>
      ) : (
        <div className="rounded-[12px] bg-blue-50/70 dark:bg-surface border border-accent/40 p-4 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-[10px] bg-accent/15 border border-accent/35 flex items-center justify-center">
                <Radar
                  className="w-4 h-4 text-accent-text animate-spin"
                  strokeWidth={1.5}
                  style={{ animationDuration: '2.6s' }}
                />
              </div>
              <div>
                <div className="text-sm font-semibold text-slate-900 dark:text-text">
                  Matching {queueState.mode === 'duo' ? 'Pair (2)' : 'Quad (4)'}{' '}
                  <span className="font-mono text-accent-text ml-1">{mins}:{secs}</span>
                </div>
                <div className="text-xs text-slate-600 dark:text-text-muted">
                  {queueState.waiting_count}/{queueState.target_size} ready — opens a lobby when full.
                </div>
              </div>
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={handleCancel}
              className="obs-btn-ghost px-2.5 py-1.5 text-xs inline-flex items-center gap-1"
            >
              <X className="w-3.5 h-3.5" strokeWidth={1.5} />
              Cancel
            </button>
          </div>

          <div className={`grid gap-2 ${queueState.target_size === 2 ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-4'}`}>
            {Array.from({ length: queueState.target_size || 4 }).map((_, idx) => {
              const player = queueState.waiting_users?.[idx];
              return (
                <div
                  key={idx}
                  className={`px-3 py-2 rounded-[10px] border text-xs flex items-center gap-2 ${
                    player
                      ? 'bg-card dark:bg-surface border-easy/45 text-slate-900 dark:text-text'
                      : 'bg-foreground/50 dark:bg-bg border-dashed border-slate-300 dark:border-border/55 text-text-muted'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                      player ? 'bg-easy' : 'bg animate-pulse'
                    }`}
                  />
                  <span className="truncate font-mono text-[11px]">
                    {player ? `@${player.username}` : 'Waiting...'}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-slate-200 dark:border-border/35">
            <span className="text-[11px] text-text-muted">
              Fill open seats now with top-matching demo peers:
            </span>
            <motion.button
              whileTap={{ scale: 0.96 }}
              type="button"
              disabled={busy}
              onClick={handleFillNow}
              className="obs-btn-primary px-3.5 py-1.5 text-xs inline-flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5" strokeWidth={1.5} />
              Pair &amp; Open Now
            </motion.button>
          </div>
        </div>
      )}
    </div>
  );
}
