import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Circle,
  Code2,
  Eye,
  EyeOff,
  Search,
  Sparkles,
  Terminal,
  Timer,
} from 'lucide-react';
import api from '../api/client';
import Layout from '../components/Layout';
import { DifficultyBadge } from '../components/Badge';

const ROLE_FILTERS = ['All', 'Ninja', 'Digital', 'Prime'];
const STATUS_FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'todo', label: 'Todo' },
  { id: 'solved', label: 'Solved' },
  { id: 'review', label: 'Reviewed' },
];

const ROLE_BADGE = {
  Ninja: 'text-easy bg-easy/10 border-easy/25',
  Digital: 'text-accent-text bg-accent/12 border-accent/30',
  Prime: 'text-medium bg-medium/10 border-medium/25',
};

export default function CompanyTrackPage() {
  const { slug } = useParams();
  const [track, setTrack] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [roleFilter, setRoleFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [openChapters, setOpenChapters] = useState({ 0: true, 6: true, 9: true });
  const [expandedCards, setExpandedCards] = useState({});
  const [expandedPrompts, setExpandedPrompts] = useState({});
  const [togglingId, setTogglingId] = useState(null);

  const loadTrack = useCallback(() => {
    setError('');
    api
      .get(`/company-tracks/${slug}`)
      .then(({ data }) => setTrack(data))
      .catch((err) => setError(err?.response?.data?.detail || 'Company track not found.'))
      .finally(() => setLoading(false));
  }, [slug]);

  useEffect(() => {
    setLoading(true);
    loadTrack();
  }, [loadTrack]);

  const handleToggle = async (questionId, explicitStatus = undefined) => {
    setTogglingId(questionId);
    try {
      const payload = explicitStatus ? { status: explicitStatus } : {};
      const { data } = await api.post(`/company-tracks/questions/${questionId}/toggle`, payload);
      setTrack((prev) => {
        if (!prev) return prev;
        let solvedDelta = 0;
        let reviewDelta = 0;
        const nextChapters = prev.chapters.map((ch) => {
          let chSolved = 0;
          const nextQs = ch.questions.map((q) => {
            if (q.id !== questionId) {
              if (q.status === 'solved') chSolved += 1;
              return q;
            }
            if (q.status === 'solved') solvedDelta -= 1;
            if (q.status === 'review') reviewDelta -= 1;
            if (data.status === 'solved') solvedDelta += 1;
            if (data.status === 'review') reviewDelta += 1;
            if (data.status === 'solved') chSolved += 1;
            return { ...q, status: data.status, solved_at: data.solved_at };
          });
          return { ...ch, solved_count: chSolved, questions: nextQs };
        });
        const nextSolved = Math.max(0, prev.solved_count + solvedDelta);
        const nextReview = Math.max(0, prev.review_count + reviewDelta);
        const nextPct = prev.total_questions
          ? Math.round((nextSolved / prev.total_questions) * 100)
          : 0;
        const nextMocks = (prev.mock_sets || []).map((m) => ({
          ...m,
          questions: (m.questions || []).map((q) =>
            q.id === questionId ? { ...q, status: data.status, solved_at: data.solved_at } : q
          ),
        }));
        return {
          ...prev,
          solved_count: nextSolved,
          review_count: nextReview,
          progress_pct: nextPct,
          chapters: nextChapters,
          mock_sets: nextMocks,
        };
      });
    } catch (err) {
      setError(err?.response?.data?.detail || 'Could not update progress.');
    } finally {
      setTogglingId(null);
    }
  };

  const toggleChapter = (num) => {
    setOpenChapters((prev) => ({ ...prev, [num]: !prev[num] }));
  };

  const expandAll = () => {
    if (!track) return;
    const next = {};
    track.chapters.forEach((ch) => {
      next[ch.chapter_number] = true;
    });
    setOpenChapters(next);
  };

  const collapseAll = () => setOpenChapters({});

  const jumpToChapterZero = () => {
    setOpenChapters((prev) => ({ ...prev, 0: true }));
    requestAnimationFrame(() => {
      document.getElementById('chapter-0')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  const hasActiveFilter =
    roleFilter !== 'All' || statusFilter !== 'all' || searchQuery.trim().length > 0;

  const filteredChapters = useMemo(() => {
    if (!track) return [];
    const needle = searchQuery.trim().toLowerCase();
    return track.chapters.map((ch) => {
      if (ch.chapter_number === 9) {
        return { ...ch, visibleQuestions: [] };
      }
      const visible = ch.questions.filter((q) => {
        if (roleFilter !== 'All' && q.role_tag.toLowerCase() !== roleFilter.toLowerCase()) {
          return false;
        }
        if (statusFilter !== 'all' && q.status !== statusFilter) {
          return false;
        }
        if (needle) {
          const hit =
            q.title.toLowerCase().includes(needle) ||
            q.code.toLowerCase().includes(needle) ||
            q.pattern_tag.toLowerCase().includes(needle);
          if (!hit) return false;
        }
        return true;
      });
      return { ...ch, visibleQuestions: visible };
    });
  }, [track, roleFilter, statusFilter, searchQuery]);

  if (loading) {
    return (
      <Layout>
        <div className="space-y-4">
          <div className="qc-skeleton h-8 w-40" />
          <div className="obs-card p-6 space-y-3">
            <div className="qc-skeleton h-8 w-1/3" />
            <div className="qc-skeleton h-4 w-2/3" />
            <div className="qc-skeleton h-2 w-full" />
          </div>
          {[0, 1, 2].map((i) => (
            <div key={i} className="obs-card p-5 space-y-2">
              <div className="qc-skeleton h-6 w-1/2" />
              <div className="qc-skeleton h-10 w-full" />
            </div>
          ))}
        </div>
      </Layout>
    );
  }

  if (error && !track) {
    return (
      <Layout>
        <div className="obs-card p-10 text-center space-y-3">
          <p className="text-hard font-medium">{error}</p>
          <Link to="/companies" className="text-accent-text hover:underline text-sm">
            ← Back to Company Prep
          </Link>
        </div>
      </Layout>
    );
  }

  if (!track) return null;

  return (
    <Layout>
      {/* Back Link */}
      <div className="mb-4">
        <Link
          to="/companies"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-text-muted hover:text-slate-900 dark:hover:text-text transition"
        >
          <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
          All Companies
        </Link>
      </div>

      {/* Top Progress Header */}
      <div className="obs-card p-5 sm:p-6 mb-4 relative overflow-hidden">
        <div className="absolute top-0 inset-x-0 h-[2px] bg-accent" />

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2 min-w-0 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-text tracking-[-0.03em]">
                {track.name} Question Book
              </h1>
              {(track.tracks || []).map((r) => (
                <span
                  key={r}
                  className={`px-2 py-0.5 rounded-full text-[10px] font-mono border ${
                    ROLE_BADGE[r] || 'text-text-muted bg-raised border-border/40'
                  }`}
                >
                  {r}
                </span>
              ))}
            </div>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-text-muted leading-relaxed">
              {track.description}
            </p>
          </div>

          <div className="obs-card bg-slate-50 dark:bg-surface px-4 py-3 min-w-[210px] space-y-2 shrink-0">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="text-slate-500 dark:text-text-muted">Overall Progress</span>
              <span className="text-easy font-semibold">
                {track.solved_count}/{track.total_questions} ({track.progress_pct}%)
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-bg overflow-hidden">
              <div
                className="h-full rounded-full bg-accent transition-all duration-300"
                style={{ width: `${Math.max(0, Math.min(100, track.progress_pct))}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[10px] font-mono text-slate-500 dark:text-text-muted">
              <span>{track.chapters.length} Chapters</span>
              <span>{track.review_count || 0} Flashcards Reviewed</span>
            </div>
          </div>
        </div>
      </div>

      {/* Chapter 0 Reminder Banner */}
      <div className="mb-5 rounded-[12px] border border-accent/35 bg-accent/10 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          <Terminal className="w-4 h-4 text-accent-text shrink-0 mt-0.5" strokeWidth={1.6} />
          <div className="text-xs sm:text-[13px] text-slate-800 dark:text-text">
            <strong className="font-semibold text-accent-text dark:text-accent-text">
              Start with Chapter 0 — TCS gives no function template.
            </strong>{' '}
            <span className="text-slate-600 dark:text-text-muted">
              Practice raw <code className="font-mono text-[11px]">stdin</code> parsing and exact{' '}
              <code className="font-mono text-[11px]">stdout</code> formatting before jumping to story PYQs.
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={jumpToChapterZero}
          className="obs-btn-ghost px-3 py-1.5 text-xs inline-flex items-center gap-1.5 shrink-0"
        >
          Jump to Ch. 0
          <ArrowRight className="w-3 h-3" strokeWidth={1.6} />
        </button>
      </div>

      {error && (
        <div className="mb-4 p-3 rounded-[10px] border border-hard/30 bg-hard/10 text-xs text-hard flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.5} />
          <span>{error}</span>
        </div>
      )}

      {/* Filter & Search Bar */}
      <div className="obs-card p-3 mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 bg-slate-100 dark:bg-surface p-1 rounded-[10px] border border-slate-200 dark:border-border/35">
            {ROLE_FILTERS.map((role) => {
              const active = roleFilter === role;
              return (
                <button
                  key={role}
                  type="button"
                  onClick={() => setRoleFilter(role)}
                  className={`px-2.5 py-1 rounded-[7px] text-xs font-medium transition ${
                    active
                      ? 'bg-accent text-primary-foreground'
                      : 'text-slate-600 dark:text-text-muted hover:text-slate-900 dark:hover:text-text'
                  }`}
                >
                  {role}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1 bg-slate-100 dark:bg-surface p-1 rounded-[10px] border border-slate-200 dark:border-border/35">
            {STATUS_FILTERS.map(({ id, label }) => {
              const active = statusFilter === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setStatusFilter(id)}
                  className={`px-2.5 py-1 rounded-[7px] text-xs font-medium transition ${
                    active
                      ? 'bg-card dark:bg-raised text-slate-900 dark:text-text'
                      : 'text-slate-500 dark:text-text-muted hover:text-slate-900 dark:hover:text-text'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-2 flex-1 sm:flex-initial justify-end min-w-[220px]">
          <div className="relative flex-1 sm:w-56">
            <Search
              className="w-3.5 h-3.5 text-text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              strokeWidth={1.5}
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search code, title, pattern..."
              className="obs-input w-full pl-8 pr-3 py-1.5 text-xs"
            />
          </div>
          <button
            type="button"
            onClick={expandAll}
            className="obs-btn-ghost px-2.5 py-1.5 text-[11px] whitespace-nowrap"
          >
            Expand
          </button>
          <button
            type="button"
            onClick={collapseAll}
            className="obs-btn-ghost px-2.5 py-1.5 text-[11px] whitespace-nowrap"
          >
            Collapse
          </button>
        </div>
      </div>

      {/* Chapters 0 -> 9 Accordion */}
      <div className="space-y-3">
        {filteredChapters.map((ch) => {
          const isMockChapter = ch.chapter_number === 9;
          const isInterview = ch.is_interview_only;
          const isOpen = hasActiveFilter
            ? isMockChapter || ch.visibleQuestions.length > 0
            : Boolean(openChapters[ch.chapter_number]);

          const reviewedCount = isInterview
            ? ch.questions.filter((q) => q.status === 'review' || q.status === 'solved').length
            : 0;
          const doneCount = isInterview ? reviewedCount : ch.solved_count;
          const totalCount = isMockChapter ? (track.mock_sets || []).length : ch.total_count;
          const pct = !isMockChapter && totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;

          if (hasActiveFilter && !isMockChapter && ch.visibleQuestions.length === 0) {
            return null;
          }

          return (
            <section
              key={ch.id}
              id={`chapter-${ch.chapter_number}`}
              className="obs-card overflow-hidden scroll-mt-20"
            >
              {/* Chapter Header */}
              <button
                type="button"
                onClick={() => toggleChapter(ch.chapter_number)}
                className="w-full px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-raised/60 transition"
              >
                <div className="flex items-start sm:items-center gap-3 min-w-0">
                  <span
                    className={`shrink-0 px-2 py-1 rounded-[8px] font-mono text-[10px] font-semibold border ${
                      ch.chapter_number === 0
                        ? 'bg-accent/15 border-accent/40 text-accent-text'
                        : isMockChapter
                        ? 'bg-medium/12 border-medium/35 text-medium'
                        : isInterview
                        ? 'bg-easy/12 border-easy/30 text-easy'
                        : 'bg-slate-100 dark:bg-surface border-slate-200 dark:border-border/45 text-slate-600 dark:text-text-muted'
                    }`}
                  >
                    CH {ch.chapter_number}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-sm sm:text-[15px] font-semibold text-slate-900 dark:text-text tracking-tight">
                        {ch.title}
                      </h2>
                      {isInterview && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono bg-easy/10 border border-easy/25 text-easy">
                          <BookOpen className="w-2.5 h-2.5" strokeWidth={1.6} /> Flashcards
                        </span>
                      )}
                      {isMockChapter && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono bg-medium/10 border border-medium/25 text-medium">
                          <Timer className="w-2.5 h-2.5" strokeWidth={1.6} /> Timed
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-text-muted mt-0.5 line-clamp-1">
                      {ch.subtitle}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  {!isMockChapter ? (
                    <div className="hidden sm:flex items-center gap-2">
                      <div className="w-20 h-1.5 rounded-full bg-slate-200 dark:bg-bg overflow-hidden">
                        <div
                          className="h-full rounded-full bg-easy transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="text-[11px] font-mono text-slate-500 dark:text-text-muted min-w-[44px] text-right">
                        {doneCount}/{totalCount}
                      </span>
                    </div>
                  ) : (
                    <span className="hidden sm:inline text-[11px] font-mono text-medium">
                      {totalCount} Sets
                    </span>
                  )}
                  <ChevronDown
                    className={`w-4 h-4 text-text-muted transition-transform duration-200 ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                    strokeWidth={1.6}
                  />
                </div>
              </button>

              {/* Chapter Content */}
              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.2, ease: 'easeOut' }}
                    className="overflow-hidden border-t border-slate-200 dark:border-border/30"
                  >
                    {/* CHAPTER 9: Timed Mock Sets */}
                    {isMockChapter ? (
                      <div className="p-4 sm:p-5 grid grid-cols-1 md:grid-cols-3 gap-3.5 bg-slate-50/50 dark:bg-surface/40">
                        {(track.mock_sets || []).map((mock) => (
                          <div
                            key={mock.id}
                            className="obs-card p-4 flex flex-col justify-between gap-4 border-medium/25"
                          >
                            <div className="space-y-2.5">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-[6px] bg-medium/12 border border-medium/30 text-medium">
                                  {mock.code}
                                </span>
                                <span className="inline-flex items-center gap-1 text-[11px] font-mono text-slate-600 dark:text-text-muted">
                                  <Timer className="w-3.5 h-3.5 text-medium" strokeWidth={1.5} />
                                  {mock.duration_minutes}m
                                </span>
                              </div>
                              <div>
                                <h3 className="text-sm font-semibold text-slate-900 dark:text-text">
                                  {mock.title}
                                </h3>
                                <p className="text-xs text-slate-500 dark:text-text-muted mt-1 leading-relaxed">
                                  {mock.subtitle}
                                </p>
                              </div>
                              <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400 dark:text-text-muted">
                                Target: {mock.role_target}
                              </div>
                              <div className="space-y-1.5">
                                {(mock.questions || []).map((mq) => (
                                  <div
                                    key={mq.id}
                                    className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-[8px] bg-card dark:bg-bg border border-slate-200 dark:border-border/35 text-[11px]"
                                  >
                                    <div className="flex items-center gap-2 min-w-0">
                                      <span className="font-mono font-semibold text-accent-text shrink-0">
                                        {mq.code}
                                      </span>
                                      <span className="text-slate-700 dark:text-text truncate">
                                        {mq.title}
                                      </span>
                                    </div>
                                    {mq.status === 'solved' ? (
                                      <CheckCircle2
                                        className="w-3.5 h-3.5 text-easy shrink-0"
                                        strokeWidth={1.6}
                                      />
                                    ) : (
                                      <Circle
                                        className="w-3.5 h-3.5 text-text-muted shrink-0"
                                        strokeWidth={1.5}
                                      />
                                    )}
                                  </div>
                                ))}
                              </div>
                            </div>

                            <Link
                              to={`/companies/${track.slug}/mock/${mock.code}`}
                              className="obs-btn-primary w-full py-2 text-xs inline-flex items-center justify-center gap-1.5"
                            >
                              Start {mock.duration_minutes}-Min Mock
                              <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} />
                            </Link>
                          </div>
                        ))}
                      </div>
                    ) : isInterview ? (
                      /* CHAPTER 8: Interactive SQL / OOP / CS Flashcards */
                      <div className="p-4 sm:p-5 grid grid-cols-1 md:grid-cols-2 gap-3 bg-slate-50/50 dark:bg-surface/40">
                        {ch.visibleQuestions.map((card) => {
                          const revealed = Boolean(expandedCards[card.id]);
                          const reviewed = card.status === 'review' || card.status === 'solved';
                          return (
                            <div
                              key={card.id}
                              className={`obs-card p-4 flex flex-col gap-3 transition ${
                                reviewed ? 'border-easy/35' : ''
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="space-y-1 min-w-0">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="font-mono text-[10px] font-semibold text-accent-text px-1.5 py-0.5 rounded-[5px] bg-accent/12 border border-accent/25">
                                      {card.code}
                                    </span>
                                    <span className="text-[10px] font-mono text-slate-500 dark:text-text-muted">
                                      {card.pattern_tag}
                                    </span>
                                    <span
                                      className={`px-1.5 py-0.5 rounded-full text-[9px] font-mono border ${
                                        ROLE_BADGE[card.role_tag] || ''
                                      }`}
                                    >
                                      {card.role_tag}
                                    </span>
                                  </div>
                                  <h3 className="text-xs sm:text-[13px] font-semibold text-slate-900 dark:text-text leading-snug">
                                    {card.title}
                                  </h3>
                                </div>
                                {reviewed && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono bg-easy/10 border border-easy/30 text-easy shrink-0">
                                    <CheckCircle2 className="w-2.5 h-2.5" strokeWidth={1.6} />
                                    Reviewed
                                  </span>
                                )}
                              </div>

                              <AnimatePresence initial={false}>
                                {revealed && (
                                  <motion.div
                                    initial={{ opacity: 0, height: 0 }}
                                    animate={{ opacity: 1, height: 'auto' }}
                                    exit={{ opacity: 0, height: 0 }}
                                    transition={{ duration: 0.16, ease: 'easeOut' }}
                                    className="overflow-hidden"
                                  >
                                    <div className="p-3 rounded-[9px] bg-slate-100 dark:bg-bg border border-slate-200 dark:border-border/35 text-xs text-slate-700 dark:text-text-muted leading-relaxed whitespace-pre-line font-sans">
                                      {card.sql_or_cs_answer || card.description}
                                    </div>
                                  </motion.div>
                                )}
                              </AnimatePresence>

                              <div className="flex items-center justify-between gap-2 pt-1">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedCards((p) => ({ ...p, [card.id]: !p[card.id] }))
                                  }
                                  className="obs-btn-ghost px-3 py-1.5 text-[11px] inline-flex items-center gap-1.5"
                                >
                                  {revealed ? (
                                    <>
                                      <EyeOff className="w-3 h-3" strokeWidth={1.5} /> Hide Answer
                                    </>
                                  ) : (
                                    <>
                                      <Eye className="w-3 h-3 text-accent-text" strokeWidth={1.5} /> Reveal Answer
                                    </>
                                  )}
                                </button>
                                <button
                                  type="button"
                                  disabled={togglingId === card.id}
                                  onClick={() =>
                                    handleToggle(card.id, reviewed ? 'todo' : 'review')
                                  }
                                  className={`px-3 py-1.5 rounded-[8px] text-[11px] font-medium border inline-flex items-center gap-1.5 transition disabled:opacity-50 ${
                                    reviewed
                                      ? 'bg-easy/12 border-easy/35 text-easy'
                                      : 'bg-slate-100 dark:bg-surface border-slate-200 dark:border-border/45 text-slate-600 dark:text-text-muted hover:border-easy/40'
                                  }`}
                                >
                                  <CheckCircle2 className="w-3 h-3" strokeWidth={1.6} />
                                  {reviewed ? 'Reviewed' : 'Mark Reviewed'}
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      /* CHAPTERS 0–7: Question Rows */
                      <div className="divide-y divide-slate-200 dark:divide-border/25">
                        {ch.visibleQuestions.map((q) => {
                          const solved = q.status === 'solved';
                          const hasStdinSolver = q.is_stdin_mode && q.has_runnable_tests;
                          const hasLinkedDsa = Boolean(q.linked_problem_slug);
                          const promptOpen = Boolean(expandedPrompts[q.id]);

                          return (
                            <div key={q.id} className="bg-card dark:bg-surface">
                              <div className="px-4 sm:px-5 py-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-raised/60 transition">
                                <div className="flex items-center gap-3 min-w-0 flex-1">
                                  <button
                                    type="button"
                                    disabled={togglingId === q.id}
                                    onClick={() => handleToggle(q.id)}
                                    title={solved ? 'Mark as todo' : 'Mark as solved'}
                                    className="shrink-0 text-slate-400 hover:text-easy transition disabled:opacity-50"
                                  >
                                    {solved ? (
                                      <CheckCircle2
                                        className="w-[18px] h-[18px] text-easy"
                                        strokeWidth={1.75}
                                      />
                                    ) : (
                                      <Circle className="w-[18px] h-[18px]" strokeWidth={1.5} />
                                    )}
                                  </button>

                                  <span className="font-mono text-[11px] font-semibold text-accent-text px-2 py-0.5 rounded-[6px] bg-accent/10 border border-accent/25 shrink-0 min-w-[54px] text-center">
                                    {q.code}
                                  </span>

                                  <div className="min-w-0 flex-1">
                                    <div className="flex items-center gap-2 flex-wrap">
                                      <span
                                        className={`text-xs sm:text-[13px] font-medium truncate ${
                                          solved
                                            ? 'text-slate-500 dark:text-text-muted line-through decoration-easy/60'
                                            : 'text-slate-900 dark:text-text'
                                        }`}
                                      >
                                        {q.title}
                                      </span>
                                      {hasStdinSolver && (
                                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-[5px] text-[9px] font-mono bg-accent/12 text-accent-text border border-accent/25">
                                          <Terminal className="w-2.5 h-2.5" strokeWidth={1.6} /> STDIN
                                        </span>
                                      )}
                                      {!hasStdinSolver && hasLinkedDsa && (
                                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-[5px] text-[9px] font-mono bg-easy/10 text-easy border border-easy/25">
                                          <Code2 className="w-2.5 h-2.5" strokeWidth={1.6} /> DSA
                                        </span>
                                      )}
                                    </div>
                                    <div className="flex flex-wrap items-center gap-2 mt-1 text-[10px] font-mono text-slate-500 dark:text-text-muted">
                                      <span>{q.pattern_tag}</span>
                                      <span>·</span>
                                      <span>{q.complexity_target}</span>
                                    </div>
                                  </div>
                                </div>

                                <div className="flex items-center gap-2 shrink-0 ml-7 sm:ml-0">
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-mono border ${
                                      ROLE_BADGE[q.role_tag] || ''
                                    }`}
                                  >
                                    {q.role_tag}
                                  </span>
                                  <DifficultyBadge difficulty={q.difficulty} pill />

                                  {hasStdinSolver ? (
                                    <Link
                                      to={`/companies/${track.slug}/solve/${q.id}`}
                                      className="obs-btn-primary px-3 py-1.5 text-[11px] inline-flex items-center gap-1"
                                    >
                                      Solve <ArrowRight className="w-3 h-3" strokeWidth={1.75} />
                                    </Link>
                                  ) : hasLinkedDsa ? (
                                    <Link
                                      to={`/workspace/${q.linked_problem_slug}`}
                                      className="obs-btn-primary px-3 py-1.5 text-[11px] inline-flex items-center gap-1"
                                    >
                                      Solve <ArrowRight className="w-3 h-3" strokeWidth={1.75} />
                                    </Link>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setExpandedPrompts((p) => ({ ...p, [q.id]: !p[q.id] }))
                                      }
                                      className="obs-btn-ghost px-3 py-1.5 text-[11px] inline-flex items-center gap-1"
                                    >
                                      <Sparkles className="w-3 h-3 text-accent-text" strokeWidth={1.5} />
                                      {promptOpen ? 'Hide' : 'Prompt'}
                                    </button>
                                  )}
                                </div>
                              </div>

                              <AnimatePresence initial={false}>
                                {!hasStdinSolver && !hasLinkedDsa && promptOpen && (
                                  <motion.div
                                    initial={{ opacity: 0, height: 0 }}
                                    animate={{ opacity: 1, height: 'auto' }}
                                    exit={{ opacity: 0, height: 0 }}
                                    transition={{ duration: 0.16, ease: 'easeOut' }}
                                    className="overflow-hidden border-t border-slate-200 dark:border-border/20 bg-slate-50/70 dark:bg-surface/70"
                                  >
                                    <div className="px-5 py-3.5 flex flex-wrap items-start justify-between gap-3">
                                      <p className="text-xs text-slate-600 dark:text-text-muted leading-relaxed whitespace-pre-line max-w-3xl">
                                        {q.description}
                                      </p>
                                      <div className="flex items-center gap-2 shrink-0">
                                        <button
                                          type="button"
                                          onClick={() => handleToggle(q.id)}
                                          className="obs-btn-ghost px-3 py-1.5 text-[11px] inline-flex items-center gap-1.5"
                                        >
                                          <CheckCircle2 className="w-3 h-3 text-easy" strokeWidth={1.6} />
                                          {solved ? 'Mark Todo' : 'Mark Solved'}
                                        </button>
                                      </div>
                                    </div>
                                  </motion.div>
                                )}
                              </AnimatePresence>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </section>
          );
        })}

        {hasActiveFilter &&
          filteredChapters.every((c) => c.chapter_number === 9 || c.visibleQuestions.length === 0) && (
            <div className="obs-card p-8 text-center space-y-2">
              <p className="text-sm font-medium text-slate-800 dark:text-text">
                No questions match those filters.
              </p>
              <button
                type="button"
                onClick={() => {
                  setRoleFilter('All');
                  setStatusFilter('all');
                  setSearchQuery('');
                }}
                className="text-xs font-medium text-accent-text hover:underline"
              >
                Reset filters
              </button>
            </div>
          )}
      </div>
    </Layout>
  );
}
