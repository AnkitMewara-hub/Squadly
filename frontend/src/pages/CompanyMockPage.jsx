import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Code2,
  Flag,
  Loader2,
  Play,
  RotateCcw,
  Send,
  Terminal,
  Trophy,
  XCircle,
} from 'lucide-react';
import api from '../api/client';
import Layout from '../components/Layout';
import { DifficultyBadge } from '../components/Badge';
import { useAuth } from '../context/AuthContext';

function formatClock(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds || 0));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function fmtVal(val) {
  if (val === null || val === undefined) return '';
  return typeof val === 'string' ? val : JSON.stringify(val);
}

export default function CompanyMockPage() {
  const { slug, mockCode } = useParams();
  const { user } = useAuth();
  const storageKey = `qc_company_mock_${slug}_${mockCode}`;

  const [mockMeta, setMockMeta] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [activeIdx, setActiveIdx] = useState(0);
  const [language, setLanguage] = useState(user?.preferred_language || 'Python');
  const [codes, setCodes] = useState({});
  const [results, setResults] = useState({});
  const [endsAt, setEndsAt] = useState(null);
  const [startedAt, setStartedAt] = useState(null);
  const [remaining, setRemaining] = useState(0);
  const [finished, setFinished] = useState(false);
  const [finishedAt, setFinishedAt] = useState(null);

  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [confirmFinish, setConfirmFinish] = useState(false);
  const [error, setError] = useState('');

  const persistSession = useCallback(
    (patch) => {
      try {
        const raw = localStorage.getItem(storageKey);
        const cur = raw ? JSON.parse(raw) : {};
        localStorage.setItem(storageKey, JSON.stringify({ ...cur, ...patch }));
      } catch {
        // Ignore storage quota issues
      }
    },
    [storageKey]
  );

  useEffect(() => {
    setLoading(true);
    setError('');
    api
      .get(`/company-tracks/${slug}/mocks`)
      .then(async ({ data }) => {
        const found = (data || []).find(
          (m) => m.code.toUpperCase() === (mockCode || '').toUpperCase()
        );
        if (!found) {
          setError(`Mock set "${mockCode}" not found.`);
          return;
        }
        setMockMeta(found);

        const details = await Promise.all(
          (found.questions || []).map((q) =>
            api.get(`/company-tracks/questions/${q.id}`).then((r) => r.data)
          )
        );
        setQuestions(details);

        let saved;
        try {
          const raw = localStorage.getItem(storageKey);
          saved = raw ? JSON.parse(raw) : null;
        } catch {
          saved = null;
        }

        const now = Date.now();
        const defaultCodes = {};
        details.forEach((d) => {
          const pref = user?.preferred_language || 'Python';
          const langKey = d.starter_code?.[pref] ? pref : 'Python';
          defaultCodes[`${d.id}:${langKey}`] = d.starter_code?.[langKey] || '';
        });

        if (saved && saved.endsAt) {
          setStartedAt(saved.startedAt || now);
          setEndsAt(saved.endsAt);
          setCodes({ ...defaultCodes, ...(saved.codes || {}) });
          setResults(saved.results || {});
          const isExpired = saved.endsAt <= now;
          const isDone = Boolean(saved.finished || isExpired);
          setFinished(isDone);
          setFinishedAt(saved.finishedAt || (isExpired ? saved.endsAt : null));
          setRemaining(Math.max(0, Math.floor((saved.endsAt - now) / 1000)));
        } else {
          const durMs = (found.duration_minutes || 75) * 60 * 1000;
          const nextEnd = now + durMs;
          setStartedAt(now);
          setEndsAt(nextEnd);
          setCodes(defaultCodes);
          setResults({});
          setFinished(false);
          setFinishedAt(null);
          setRemaining(Math.floor(durMs / 1000));
          persistSession({
            startedAt: now,
            endsAt: nextEnd,
            codes: defaultCodes,
            results: {},
            finished: false,
            finishedAt: null,
          });
        }
      })
      .catch((err) => setError(err?.response?.data?.detail || 'Failed to load mock test.'))
      .finally(() => setLoading(false));
  }, [slug, mockCode, storageKey, persistSession]);

  const finishMock = useCallback(() => {
    const now = Date.now();
    setFinished(true);
    setFinishedAt(now);
    setConfirmFinish(false);
    persistSession({ finished: true, finishedAt: now });
  }, [persistSession]);

  useEffect(() => {
    if (!endsAt || finished) return;
    const tick = () => {
      const rem = Math.max(0, Math.floor((endsAt - Date.now()) / 1000));
      setRemaining(rem);
      if (rem <= 0) finishMock();
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [endsAt, finished, finishMock]);

  const handleRestart = () => {
    if (!mockMeta) return;
    const now = Date.now();
    const durMs = (mockMeta.duration_minutes || 75) * 60 * 1000;
    const nextEnd = now + durMs;
    const freshCodes = {};
    questions.forEach((d) => {
      const pref = user?.preferred_language || 'Python';
      const langKey = d.starter_code?.[pref] ? pref : 'Python';
      freshCodes[`${d.id}:${langKey}`] = d.starter_code?.[langKey] || '';
    });
    setStartedAt(now);
    setEndsAt(nextEnd);
    setCodes(freshCodes);
    setResults({});
    setFinished(false);
    setFinishedAt(null);
    setActiveIdx(0);
    setRemaining(Math.floor(durMs / 1000));
    persistSession({
      startedAt: now,
      endsAt: nextEnd,
      codes: freshCodes,
      results: {},
      finished: false,
      finishedAt: null,
    });
  };

  if (loading) {
    return (
      <Layout fullWidth>
        <div className="p-6 max-w-5xl mx-auto space-y-4">
          <div className="qc-skeleton h-10 w-1/2" />
          <div className="qc-skeleton h-72 w-full" />
        </div>
      </Layout>
    );
  }

  if (error || !mockMeta) {
    return (
      <Layout>
        <div className="obs-card p-10 text-center space-y-3">
          <p className="text-hard font-medium">{error || 'Mock test not found.'}</p>
          <Link to={`/companies/${slug}`} className="text-accent-text hover:underline text-sm">
            ← Back to Track
          </Link>
        </div>
      </Layout>
    );
  }

  const activeQ = questions[activeIdx];
  const codeKey = activeQ ? `${activeQ.id}:${language}` : '';
  const currentCode =
    activeQ && codes[codeKey] !== undefined
      ? codes[codeKey]
      : activeQ?.starter_code?.[language] || '';
  const activeRes = activeQ ? results[activeQ.id] : null;

  const updateCode = (val) => {
    const next = { ...codes, [codeKey]: val };
    setCodes(next);
    persistSession({ codes: next });
  };

  const handleRun = async () => {
    if (!activeQ) return;
    setRunning(true);
    try {
      const { data } = await api.post(`/company-tracks/questions/${activeQ.id}/run`, {
        language,
        code: currentCode,
      });
      const next = { ...results, [activeQ.id]: { ...data, isSubmit: false } };
      setResults(next);
      persistSession({ results: next });
    } catch (err) {
      const next = {
        ...results,
        [activeQ.id]: {
          verdict: 'Runtime Error',
          passed_count: 0,
          total_count: 0,
          runtime_ms: 0,
          message: err?.response?.data?.detail || 'Execution failed.',
          results: [],
          isSubmit: false,
        },
      };
      setResults(next);
    } finally {
      setRunning(false);
    }
  };

  const handleSubmit = async () => {
    if (!activeQ) return;
    setSubmitting(true);
    try {
      const { data } = await api.post(`/company-tracks/questions/${activeQ.id}/submit`, {
        language,
        code: currentCode,
      });
      const next = { ...results, [activeQ.id]: { ...data, isSubmit: true } };
      setResults(next);
      persistSession({ results: next });
    } catch (err) {
      const next = {
        ...results,
        [activeQ.id]: {
          verdict: 'Runtime Error',
          passed_count: 0,
          total_count: 0,
          runtime_ms: 0,
          message: err?.response?.data?.detail || 'Submission failed.',
          results: [],
          isSubmit: true,
        },
      };
      setResults(next);
    } finally {
      setSubmitting(false);
    }
  };

  // SCORECARD VIEW
  if (finished) {
    const solvedInMock = questions.filter((q) => results[q.id]?.verdict === 'Accepted').length;
    const totalScore = solvedInMock * 100;
    const maxScore = questions.length * 100;
    const elapsedSec = startedAt && finishedAt ? Math.max(1, Math.floor((finishedAt - startedAt) / 1000)) : 0;

    return (
      <Layout>
        <div className="max-w-3xl mx-auto space-y-5">
          <div className="obs-card p-6 sm:p-8 text-center relative overflow-hidden space-y-3">
            <div className="absolute top-0 inset-x-0 h-[3px] bg-accent" />
            <div className="w-12 h-12 rounded-[14px] bg-easy/12 border border-easy/30 text-easy flex items-center justify-center mx-auto">
              <Trophy className="w-6 h-6" strokeWidth={1.6} />
            </div>
            <div className="text-[11px] font-mono uppercase tracking-wider text-accent-text">
              {mockMeta.code} Scorecard · {mockMeta.role_target}
            </div>
            <h1 className="text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-text tracking-tight">
              {mockMeta.title}
            </h1>
            <div className="grid grid-cols-3 gap-3 pt-4 max-w-md mx-auto">
              <div className="p-3 rounded-[10px] bg-slate-100 dark:bg-surface border border-slate-200 dark:border-border/35">
                <div className="text-[10px] font-mono text-slate-500 dark:text-text-muted">Score</div>
                <div className="text-xl font-mono font-bold text-easy">
                  {totalScore}
                  <span className="text-xs text-text-muted">/{maxScore}</span>
                </div>
              </div>
              <div className="p-3 rounded-[10px] bg-slate-100 dark:bg-surface border border-slate-200 dark:border-border/35">
                <div className="text-[10px] font-mono text-slate-500 dark:text-text-muted">Accepted</div>
                <div className="text-xl font-mono font-bold text-accent-text">
                  {solvedInMock}/{questions.length}
                </div>
              </div>
              <div className="p-3 rounded-[10px] bg-slate-100 dark:bg-surface border border-slate-200 dark:border-border/35">
                <div className="text-[10px] font-mono text-slate-500 dark:text-text-muted">Time Used</div>
                <div className="text-xl font-mono font-bold text-slate-900 dark:text-text">
                  {formatClock(elapsedSec)}
                </div>
              </div>
            </div>
          </div>

          <div className="obs-card divide-y divide-slate-200 dark:divide-border/30 overflow-hidden">
            {questions.map((q, idx) => {
              const r = results[q.id];
              const ok = r?.verdict === 'Accepted';
              return (
                <div
                  key={q.id}
                  className="p-4 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-accent-text">
                        Q{idx + 1} · {q.code}
                      </span>
                      <span className="text-sm font-medium text-slate-900 dark:text-text">
                        {q.title}
                      </span>
                      <DifficultyBadge difficulty={q.difficulty} pill />
                    </div>
                    <div className="text-xs font-mono text-slate-500 dark:text-text-muted">
                      {r
                        ? `${r.verdict} · ${r.passed_count ?? r.passed ?? 0}/${r.total_count ?? r.total ?? 0} passed · ${r.runtime_ms ?? 0}ms`
                        : 'Unattempted'}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-mono border ${
                        ok
                          ? 'bg-easy/12 border-easy/30 text-easy'
                          : 'bg-hard/10 border-hard/30 text-hard'
                      }`}
                    >
                      {ok ? (
                        <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.6} />
                      ) : (
                        <XCircle className="w-3.5 h-3.5" strokeWidth={1.6} />
                      )}
                      {ok ? 'AC' : r ? r.short_verdict || 'FAIL' : 'SKIP'}
                    </span>
                    <Link
                      to={
                        q.is_stdin_mode
                          ? `/companies/${slug}/solve/${q.id}`
                          : `/workspace/${q.linked_problem_slug}`
                      }
                      className="obs-btn-ghost px-3 py-1.5 text-xs inline-flex items-center gap-1"
                    >
                      Review <ArrowRight className="w-3 h-3" strokeWidth={1.6} />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link to={`/companies/${slug}`} className="obs-btn-ghost px-4 py-2 text-xs inline-flex items-center gap-1.5">
              <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
              Back to TCS NQT Track
            </Link>
            <button
              type="button"
              onClick={handleRestart}
              className="obs-btn-primary px-4 py-2 text-xs inline-flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.6} />
              Retake Mock Fresh
            </button>
          </div>
        </div>
      </Layout>
    );
  }

  const urgent = remaining <= 300;
  const lineCount = Math.max(14, currentCode.split('\n').length);

  return (
    <Layout fullWidth>
      {/* Exam Topbar */}
      <div className="bg-surface/95  px-3 py-2 flex flex-wrap items-center justify-between gap-2 border-b border-border/35">
        <div className="flex items-center gap-2 min-w-0">
          <Link
            to={`/companies/${slug}`}
            className="obs-btn-ghost px-2.5 py-1.5 text-xs inline-flex items-center gap-1 shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
            <span className="hidden sm:inline">Track</span>
          </Link>
          <span className="text-xs font-mono font-semibold text-medium px-2 py-0.5 rounded-[6px] bg-medium/12 border border-medium/30 shrink-0">
            {mockMeta.code}
          </span>
          <div className="flex items-center gap-1">
            {questions.map((q, idx) => {
              const r = results[q.id];
              const ok = r?.verdict === 'Accepted';
              const active = activeIdx === idx;
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setActiveIdx(idx)}
                  className={`px-2.5 py-1 rounded-[7px] text-xs font-mono inline-flex items-center gap-1.5 border transition ${
                    active
                      ? 'bg-raised border-accent/60 text-text'
                      : 'bg-surface border-border/40 text-text-muted hover:text-text'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      ok ? 'bg-easy' : r ? 'bg-medium' : 'bg'
                    }`}
                  />
                  Q{idx + 1}: {q.code}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div
            className={`px-3 py-1 rounded-full font-mono text-xs font-semibold inline-flex items-center gap-1.5 border ${
              urgent
                ? 'bg-hard/15 border-hard/45 text-hard animate-pulse'
                : 'bg-surface border-border/45 text-text'
            }`}
          >
            <Clock className={`w-3.5 h-3.5 ${urgent ? 'text-hard' : 'text-accent-text'}`} strokeWidth={1.6} />
            {formatClock(remaining)}
          </div>

          <button
            type="button"
            disabled={running || submitting}
            onClick={handleRun}
            className="px-3 py-1.5 rounded-[8px] bg-raised hover:bg-raised text-text text-xs font-medium inline-flex items-center gap-1.5 disabled:opacity-50"
          >
            {running ? <Loader2 className="w-3 h-3 animate-spin" /> : <Play className="w-3 h-3 fill-current text-accent-text" />}
            Run
          </button>
          <button
            type="button"
            disabled={running || submitting}
            onClick={handleSubmit}
            className="px-3 py-1.5 rounded-[8px] bg-easy hover:bg-easy text-accent-fg text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
          >
            {submitting ? <Loader2 className="w-3 h-3 animate-spin" /> : <Send className="w-3 h-3" />}
            Submit
          </button>
          <button
            type="button"
            onClick={() => setConfirmFinish(true)}
            className="px-3 py-1.5 rounded-[8px] bg-medium/15 border border-medium/40 text-medium hover:bg-medium/25 text-xs font-medium inline-flex items-center gap-1"
          >
            <Flag className="w-3 h-3" strokeWidth={1.6} />
            Finish
          </button>
        </div>
      </div>

      {/* Arena Split Pane */}
      {activeQ && (
        <div className="bg-bg p-2.5 grid grid-cols-1 lg:grid-cols-12 gap-2.5 min-h-[calc(100vh-7rem)]">
          {/* Problem */}
          <section className="lg:col-span-5 obs-card p-5 overflow-y-auto qc-scroll-dark space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[11px] font-semibold text-accent-text px-2 py-0.5 rounded-[6px] bg-accent/12 border border-accent/30">
                {activeQ.code}
              </span>
              <DifficultyBadge difficulty={activeQ.difficulty} pill />
              <span className="inline-flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded-full bg-surface border border-border/40 text-text-muted">
                {activeQ.is_stdin_mode ? (
                  <>
                    <Terminal className="w-2.5 h-2.5 text-accent-text" /> STDIN
                  </>
                ) : (
                  <>
                    <Code2 className="w-2.5 h-2.5 text-easy" /> FUNCTION
                  </>
                )}
              </span>
            </div>

            <h1 className="text-lg font-semibold text-text tracking-tight">
              {activeQ.title}
            </h1>

            <div className="text-sm text-text-muted leading-7 whitespace-pre-line">
              {activeQ.description.replace(/\*\*/g, '').replace(/`/g, '')}
            </div>

            <div className="space-y-2.5">
              {(activeQ.sample_cases || []).map((sc, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-[9px] bg-bg border border-border/35 font-mono text-xs space-y-1.5"
                >
                  <div className="text-[10px] uppercase tracking-wider text-text-muted">
                    Sample {idx + 1}
                  </div>
                  <div className="text-text whitespace-pre-wrap break-all">
                    <span className="text-text-muted">{activeQ.is_stdin_mode ? 'stdin: ' : 'in: '}</span>
                    {fmtVal(sc.stdin ?? sc.input)}
                  </div>
                  <div className="text-easy whitespace-pre-wrap break-all">
                    <span className="text-text-muted">expected: </span>
                    {fmtVal(sc.expected ?? sc.output)}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Editor + Results */}
          <section className="lg:col-span-7 flex flex-col gap-2.5 min-h-[540px]">
            <div className="flex-1 flex flex-col obs-card overflow-hidden min-h-[320px]">
              <div className="px-3 py-2 bg-surface border-b border-border/35 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Code2 className="w-3.5 h-3.5 text-accent-text" strokeWidth={1.5} />
                  <select
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                    className="obs-input px-2.5 py-1 text-xs"
                  >
                    <option value="Python" className="bg-surface">Python 3</option>
                    <option value="C++" className="bg-surface">C++17</option>
                    <option value="Java" className="bg-surface">Java 21</option>
                  </select>
                </div>
                <span className="text-[10px] font-mono text-text-muted">
                  Auto-saved locally · No hints mode
                </span>
              </div>

              <div className="flex-1 flex overflow-auto qc-scroll-dark font-mono text-[13px] bg-bg">
                <div className="select-none py-3.5 px-3 text-right text-text-muted bg-surface border-r border-border/25 leading-6 text-xs">
                  {Array.from({ length: lineCount }).map((_, i) => (
                    <div key={i}>{i + 1}</div>
                  ))}
                </div>
                <textarea
                  spellCheck={false}
                  value={currentCode}
                  onChange={(e) => updateCode(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Tab') {
                      e.preventDefault();
                      const s = e.target.selectionStart;
                      const end = e.target.selectionEnd;
                      updateCode(currentCode.substring(0, s) + '    ' + currentCode.substring(end));
                      requestAnimationFrame(() => {
                        e.target.selectionStart = e.target.selectionEnd = s + 4;
                      });
                    }
                  }}
                  className="flex-1 bg-transparent text-text p-3.5 leading-6 resize-none focus:outline-none min-h-[260px]"
                />
              </div>
            </div>

            <div className="min-h-[180px] max-h-[260px] obs-card p-4 overflow-y-auto qc-scroll-dark">
              {!activeRes ? (
                <p className="text-xs text-text-muted text-center py-6">
                  Use <strong className="text-text">Run</strong> to test samples or{' '}
                  <strong className="text-easy">Submit</strong> to grade this question.
                </p>
              ) : (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-xs font-medium ${
                        activeRes.verdict === 'Accepted'
                          ? 'bg-easy/12 border-easy/30 text-easy'
                          : 'bg-hard/12 border-hard/30 text-hard'
                      }`}
                    >
                      {activeRes.verdict === 'Accepted' ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : (
                        <XCircle className="w-3.5 h-3.5" />
                      )}
                      {activeRes.verdict}
                    </span>
                    <span className="text-xs font-mono text-text-muted">
                      {activeRes.isSubmit ? 'Full Suite' : 'Sample Run'} ·{' '}
                      {activeRes.passed_count ?? activeRes.passed ?? 0}/
                      {activeRes.total_count ?? activeRes.total ?? 0} · {activeRes.runtime_ms ?? 0}ms
                    </span>
                  </div>
                  {activeRes.error && (
                    <pre className="p-2.5 rounded-[8px] bg-hard/10 border border-hard/25 font-mono text-xs text-hard whitespace-pre-wrap">
                      {activeRes.error}
                    </pre>
                  )}
                  {(activeRes.results || []).slice(0, 4).map((tc, i) => (
                    <div
                      key={i}
                      className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-[8px] bg-bg border border-border/30 font-mono text-xs"
                    >
                      <span className="text-text-muted">
                        {tc.is_hidden ? `Hidden #${tc.case_index || i + 1}` : `Case #${tc.case_index || i + 1}`}
                      </span>
                      <span className={tc.passed ? 'text-easy' : 'text-hard'}>
                        {tc.passed ? 'PASS' : 'FAIL'} · {tc.runtime_ms ?? 0}ms
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        </div>
      )}

      {/* Finish Confirmation Modal */}
      <AnimatePresence>
        {confirmFinish && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-overlay/60  flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              className="obs-card max-w-sm w-full p-5 space-y-4 "
            >
              <h2 className="text-base font-semibold text-text">Finish {mockMeta.code}?</h2>
              <p className="text-xs text-text-muted leading-relaxed">
                This stops the timer and opens your scorecard. Make sure you clicked{' '}
                <strong className="text-easy">Submit</strong> on each question you want graded.
              </p>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmFinish(false)}
                  className="obs-btn-ghost px-3.5 py-1.5 text-xs"
                >
                  Keep Coding
                </button>
                <button
                  type="button"
                  onClick={finishMock}
                  className="obs-btn-primary px-4 py-1.5 text-xs"
                >
                  Finish & View Scorecard
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </Layout>
  );
}
