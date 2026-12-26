import { Component, Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Clock,
  Keyboard,
  Loader2,
  Maximize2,
  MessageSquare,
  Minimize2,
  PanelLeftClose,
  PanelLeftOpen,
  Play,
  RotateCcw,
  Send,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import api from '../api/client';
import Layout from '../components/Layout';
import MentorPanel from '../components/MentorPanel';
import { DifficultyBadge } from '../components/Badge';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useProgress } from '../context/ProgressContext';
import { useNotifications } from '../context/NotificationContext';
import { formatPatternName, formatShortDate } from '../utils/format';

const MonacoEditor = lazy(() => import('@monaco-editor/react'));
const MENTOR_ENABLED = import.meta.env.VITE_MENTOR_ENABLED === 'true';

const PATTERN_RECAP = {
  'two-pointers': {
    trigger: 'Sorted array or monotonic condition where pairs or bounds shrink from either end.',
    template: 'left, right = 0, len(arr) - 1\nwhile left < right:\n    cur = arr[left] + arr[right]\n    if cur == target:\n        return [left, right]\n    if cur < target:\n        left += 1\n    else:\n        right -= 1',
  },
  'sliding-window': {
    trigger: 'Contiguous subarray or substring optimizing sum, length, or distinct count.',
    template: 'left = 0\nfor right, val in enumerate(arr):\n    # expand window with val\n    while invalid():\n        # shrink window from left\n        left += 1\n    best = max(best, right - left + 1)',
  },
  'prefix-sum': {
    trigger: 'Range or subarray sum queries with zeros or negative numbers.',
    template: 'seen = {0: 1}\nprefix = 0\nfor x in nums:\n    prefix += x\n    ans += seen.get(prefix - k, 0)\n    seen[prefix] = seen.get(prefix, 0) + 1',
  },
  'binary-search-arrays': {
    trigger: 'Discard half the search space each iteration using a monotonic predicate.',
    template: 'lo, hi = 0, len(nums) - 1\nwhile lo <= hi:\n    mid = lo + (hi - lo) // 2\n    if nums[mid] == target:\n        return mid\n    if nums[mid] < target:\n        lo = mid + 1\n    else:\n        hi = mid - 1',
  },
};

const COMPLEXITY_OPTS = ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)', 'O(n^2)'];

class EditorErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

function formatClock(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export default function WorkspacePage() {
  const { problemSlug } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { isDark } = useTheme();
  const { problems, refreshProgress } = useProgress();
  const { pushToast } = useNotifications();

  const [problem, setProblem] = useState(null);
  const [submissions, setSubmissions] = useState([]);
  const [language, setLanguage] = useState(user?.preferred_language || 'Python');
  const [fontSize, setFontSize] = useState(13);
  const [code, setCode] = useState('');
  const [usePlainEditor, setUsePlainEditor] = useState(false);

  const [leftTab, setLeftTab] = useState('description'); // description | hints | notes | submissions | discussion
  const [consoleTab, setConsoleTab] = useState('cases'); // cases | custom | output
  const [mobilePane, setMobilePane] = useState('description'); // description | editor
  const [activeCaseIdx, setActiveCaseIdx] = useState(0);

  const [customInputRaw, setCustomInputRaw] = useState('');
  const [customExpectedRaw, setCustomExpectedRaw] = useState('');

  const [hintsRevealed, setHintsRevealed] = useState(0);
  const [notes, setNotes] = useState('');
  const [notesSavedAt, setNotesSavedAt] = useState('');

  const [running, setRunning] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  // Layout controls
  const [splitPct, setSplitPct] = useState(44);
  const [consoleHeight, setConsoleHeight] = useState(230);
  const [leftCollapsed, setLeftCollapsed] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const [showRecap, setShowRecap] = useState(false);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [showMentor, setShowMentor] = useState(false);
  const [timerOn, setTimerOn] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);

  // Complexity self-check after AC
  const [selfTime, setSelfTime] = useState('O(n)');
  const [selfSpace, setSelfSpace] = useState('O(1)');
  const [selfChecked, setSelfChecked] = useState(false);

  const containerRef = useRef(null);

  const draftKey = (slug, lang) => `qc_draft_${slug}_${lang}`;
  const notesKey = (slug) => `qc_notes_${slug}`;
  const hintsKey = (slug) => `qc_hints_log_${slug}`;

  const loadSubmissions = useCallback(() => {
    api
      .get(`/judge/submissions?problem_slug=${encodeURIComponent(problemSlug)}`)
      .then(({ data }) => setSubmissions(Array.isArray(data) ? data : []))
      .catch(() => {});
  }, [problemSlug]);

  useEffect(() => {
    setResult(null);
    setError('');
    setActiveCaseIdx(0);
    setConsoleTab('cases');
    setSelfChecked(false);
    setElapsedSec(0);

    try {
      setNotes(localStorage.getItem(notesKey(problemSlug)) || '');
      const logged = JSON.parse(localStorage.getItem(hintsKey(problemSlug)) || '[]');
      setHintsRevealed(Array.isArray(logged) ? logged.length : 0);
    } catch {
      setNotes('');
      setHintsRevealed(0);
    }

    api
      .get(`/dsa/problem/${problemSlug}`)
      .then(({ data }) => {
        setProblem(data);
        const preferred = user?.preferred_language || 'Python';
        const initialLang = data.starter_code?.[preferred] ? preferred : 'Python';
        setLanguage(initialLang);
        let savedDraft = null;
        try {
          savedDraft = localStorage.getItem(draftKey(problemSlug, initialLang));
        } catch {}
        setCode(savedDraft ?? data.starter_code?.[initialLang] ?? '');
        const first = data.sample_cases?.[0];
        if (first) {
          setCustomInputRaw(JSON.stringify(first.input));
          setCustomExpectedRaw(JSON.stringify(first.expected ?? first.output));
        }
      })
      .catch(() => setError('Problem not found.'));
    loadSubmissions();
  }, [problemSlug, loadSubmissions]);

  // Autosave code draft locally
  useEffect(() => {
    if (!problemSlug || !language || !code) return;
    try {
      localStorage.setItem(draftKey(problemSlug, language), code);
    } catch {}
  }, [problemSlug, language, code]);

  // Autosave notes locally
  useEffect(() => {
    if (!problemSlug) return;
    const t = setTimeout(() => {
      try {
        localStorage.setItem(notesKey(problemSlug), notes);
        if (notes.trim()) setNotesSavedAt('Saved locally');
      } catch {}
    }, 350);
    return () => clearTimeout(t);
  }, [problemSlug, notes]);

  // Optional session timer
  useEffect(() => {
    if (!timerOn) return undefined;
    const id = setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [timerOn]);

  const handleRun = useCallback(async () => {
    if (!problem || running || submitting) return;
    setRunning(true);
    setError('');
    setConsoleTab('output');
    setActiveCaseIdx(0);
    try {
      const payload = { problem_slug: problemSlug, language, code };
      if (consoleTab === 'custom' && customInputRaw.trim()) {
        try {
          const parsedIn = JSON.parse(customInputRaw);
          const parsedExp = JSON.parse(customExpectedRaw);
          payload.custom_cases = [{ input: parsedIn, expected: parsedExp, output: parsedExp }];
        } catch {
          setError('Custom input and expected output must be valid JSON.');
          setRunning(false);
          return;
        }
      }
      const { data } = await api.post('/judge/run', payload);
      setResult({ ...data, mode: payload.custom_cases ? 'Custom' : 'Sample' });
      const firstFail = (data.results || []).findIndex((r) => !r.passed);
      if (firstFail >= 0) setActiveCaseIdx(firstFail);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Execution failed.');
    } finally {
      setRunning(false);
    }
  }, [problem, running, submitting, problemSlug, language, code, consoleTab, customInputRaw, customExpectedRaw]);

  const handleSubmit = useCallback(async () => {
    if (!problem || running || submitting) return;
    setSubmitting(true);
    setError('');
    setConsoleTab('output');
    setActiveCaseIdx(0);
    try {
      const { data } = await api.post('/judge/submit', {
        problem_slug: problemSlug,
        language,
        code,
        approach_note: notes.slice(0, 400),
      });
      setResult({ ...data, mode: 'Submit' });
      const firstFail = (data.results || []).findIndex((r) => !r.passed);
      if (firstFail >= 0) setActiveCaseIdx(firstFail);
      loadSubmissions();
      await refreshProgress();
      if (data.verdict === 'Accepted') {
        setProblem((prev) => (prev ? { ...prev, solved: true } : prev));
        pushToast('Solution accepted.', 'success');
      }
    } catch (err) {
      setError(err?.response?.data?.detail || 'Submission failed.');
    } finally {
      setSubmitting(false);
    }
  }, [problem, running, submitting, problemSlug, language, code, notes, loadSubmissions, refreshProgress, pushToast]);

  // Global keyboard shortcuts: Ctrl+Enter run, Ctrl+Shift+Enter submit
  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        if (e.shiftKey) handleSubmit();
        else handleRun();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleRun, handleSubmit]);

  const handleLanguageChange = (newLang) => {
    setLanguage(newLang);
    let draft = null;
    try {
      draft = localStorage.getItem(draftKey(problemSlug, newLang));
    } catch {}
    setCode(draft ?? problem?.starter_code?.[newLang] ?? '');
    setResult(null);
  };

  const handleReset = () => {
    const starter = problem?.starter_code?.[language] || '';
    setCode(starter);
    try {
      localStorage.removeItem(draftKey(problemSlug, language));
    } catch {}
    pushToast('Reset to starter code.', 'info');
  };

  const handleRevealHint = (idx) => {
    const nextCount = idx + 1;
    setHintsRevealed(nextCount);
    try {
      const prev = JSON.parse(localStorage.getItem(hintsKey(problemSlug)) || '[]');
      const entry = { index: idx, at: new Date().toISOString() };
      const updated = Array.isArray(prev) ? [...prev.filter((h) => h.index !== idx), entry] : [entry];
      localStorage.setItem(hintsKey(problemSlug), JSON.stringify(updated));
    } catch {}
  };

  const handleCreateSquad = async () => {
    try {
      const { data } = await api.post('/squad/rooms', { problem_slug: problemSlug });
      await refreshProgress();
      navigate(`/squad/${data.room_code}`);
    } catch (err) {
      pushToast(err?.response?.data?.detail || 'Could not create room.', 'error');
    }
  };

  const startHorizontalDrag = (e) => {
    e.preventDefault();
    const onMove = (ev) => {
      if (!containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const pct = ((ev.clientX - rect.left) / rect.width) * 100;
      setSplitPct(Math.max(26, Math.min(68, pct)));
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const startVerticalDrag = (e) => {
    e.preventDefault();
    const startY = e.clientY;
    const startH = consoleHeight;
    const onMove = (ev) => {
      setConsoleHeight(Math.max(140, Math.min(440, startH + (startY - ev.clientY))));
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const nextInPattern = useMemo(() => {
    if (!problem) return null;
    const samePat = problems.filter((p) => p.pattern_slug === problem.pattern_slug && p.slug !== problem.slug);
    return samePat.find((p) => !p.solved) || samePat[0] || null;
  }, [problems, problem]);

  const recap = problem
    ? PATTERN_RECAP[problem.pattern_slug] || {
        trigger: `Use ${formatPatternName(problem.pattern_name)} when its invariant simplifies brute force.`,
        template: '# Outline the invariant before coding.\n',
      }
    : null;

  const monacoLang = language === 'C++' ? 'cpp' : language === 'Java' ? 'java' : 'python';
  const resultCases = result?.results || [];
  const activeResult = resultCases[Math.min(activeCaseIdx, Math.max(0, resultCases.length - 1))];

  if (error && !problem) {
    return (
      <Layout>
        <div className="qc-panel p-8 text-center space-y-3">
          <p className="text-hard text-[14px]">{error}</p>
          <Link to="/tracks" className="text-accent-text text-[13px] hover:underline">
            Back to pattern tracks
          </Link>
        </div>
      </Layout>
    );
  }

  if (!problem) {
    return (
      <Layout fullWidth>
        <div className="p-4 grid grid-cols-1 lg:grid-cols-2 gap-4 min-h-[calc(100vh-48px)]">
          <div className="qc-skeleton h-[70vh]" />
          <div className="qc-skeleton h-[70vh]" />
        </div>
      </Layout>
    );
  }

  const plainEditorFallback = (
    <textarea
      aria-label="Code editor"
      spellCheck={false}
      value={code}
      onChange={(e) => setCode(e.target.value)}
      style={{ fontSize }}
      className="w-full h-full bg-bg text-text font-mono p-4 leading-relaxed resize-none focus:outline-none"
    />
  );

  const shellContent = (
    <div className={`flex flex-col bg-bg ${focusMode ? 'fixed inset-0 z-50 h-screen' : 'h-[calc(100vh-48px)]'}`}>
      {/* Top strip */}
      <div className="h-[46px] px-3 border-b border-border bg-surface flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <Link to="/tracks" className="text-text-muted hover:text-text p-1 rounded-[6px]" aria-label="Back to tracks" title="Back to tracks">
            <ArrowLeft className="w-4 h-4" strokeWidth={1.5} />
          </Link>
          <span className="text-[14px] font-semibold text-text truncate">{problem.title}</span>
          <DifficultyBadge difficulty={problem.difficulty} />
          <span className="hidden md:inline text-[12px] text-text-muted truncate">
            {formatPatternName(problem.pattern_name)}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setTimerOn((t) => !t)}
            title="Toggle session timer"
            className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] border border-border text-[12px] text-text-muted hover:text-text font-mono tabular-nums"
          >
            <Clock className="w-3.5 h-3.5" strokeWidth={1.5} />
            {timerOn || elapsedSec > 0 ? formatClock(elapsedSec) : 'Timer'}
          </button>

          <button
            type="button"
            onClick={() => setShowRecap(true)}
            className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] border border-border text-[12px] text-text-muted hover:text-text"
          >
            <BookOpen className="w-3.5 h-3.5" strokeWidth={1.5} />
            Pattern recap
          </button>

          <button
            type="button"
            onClick={() => setLeftCollapsed((c) => !c)}
            aria-label={leftCollapsed ? 'Show description pane' : 'Collapse description pane'}
            title={leftCollapsed ? 'Show description' : 'Collapse description'}
            className="hidden lg:inline-flex p-1.5 rounded-[6px] text-text-muted hover:text-text hover:bg-raised"
          >
            {leftCollapsed ? <PanelLeftOpen className="w-4 h-4" strokeWidth={1.5} /> : <PanelLeftClose className="w-4 h-4" strokeWidth={1.5} />}
          </button>

          <button
            type="button"
            onClick={() => setShowShortcuts(true)}
            aria-label="Keyboard shortcuts"
            title="Keyboard shortcuts"
            className="p-1.5 rounded-[6px] text-text-muted hover:text-text hover:bg-raised"
          >
            <Keyboard className="w-4 h-4" strokeWidth={1.5} />
          </button>

          <button
            type="button"
            onClick={() => setFocusMode((f) => !f)}
            aria-label={focusMode ? 'Exit focus mode' : 'Enter focus mode'}
            title={focusMode ? 'Exit focus mode' : 'Focus mode'}
            className="p-1.5 rounded-[6px] text-text-muted hover:text-text hover:bg-raised"
          >
            {focusMode ? <Minimize2 className="w-4 h-4" strokeWidth={1.5} /> : <Maximize2 className="w-4 h-4" strokeWidth={1.5} />}
          </button>

          {MENTOR_ENABLED && (
            <button
              type="button"
              onClick={() => setShowMentor((s) => !s)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[8px] border border-accent/50 bg-accent-soft text-[12px] font-medium text-accent-text hover:border-accent"
            >
              <MessageSquare className="w-3.5 h-3.5" strokeWidth={1.6} />
              Ask Mentor
            </button>
          )}

          <button
            type="button"
            onClick={handleCreateSquad}
            className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] border border-border text-[12px] text-text hover:bg-raised"
          >
            <Users className="w-3.5 h-3.5" strokeWidth={1.5} />
            Squad
          </button>
        </div>
      </div>

      {/* Mobile pane switch */}
      <div className="lg:hidden grid grid-cols-2 border-b border-border bg-surface text-[13px]">
        <button
          type="button"
          onClick={() => setMobilePane('description')}
          className={`py-2 font-medium border-b-2 ${mobilePane === 'description' ? 'border-accent text-text' : 'border-transparent text-text-muted'}`}
        >
          Description
        </button>
        <button
          type="button"
          onClick={() => setMobilePane('editor')}
          className={`py-2 font-medium border-b-2 ${mobilePane === 'editor' ? 'border-accent text-text' : 'border-transparent text-text-muted'}`}
        >
          Editor
        </button>
      </div>

      {/* Resizable 3-zone body */}
      <div ref={containerRef} className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        {/* Left pane */}
        {!leftCollapsed && (
          <section
            style={{ '--left-w': `${splitPct}%` }}
            className={`${
              mobilePane === 'description' ? 'flex' : 'hidden'
            } lg:flex flex-col min-h-0 border-r border-border bg-surface lg:w-[var(--left-w)] shrink-0`}
            data-testid="workspace-left-pane"
          >
            <div className="flex items-center gap-1 px-3 border-b border-border overflow-x-auto qc-scroll shrink-0">
              {[
                { id: 'description', label: 'Description' },
                { id: 'hints', label: 'Hints' },
                { id: 'notes', label: 'Notes' },
                { id: 'submissions', label: `Submissions (${submissions.length})` },
                { id: 'discussion', label: 'Discussion' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setLeftTab(t.id)}
                  className={`py-2.5 px-2.5 text-[13px] whitespace-nowrap border-b-2 transition-colors duration-150 ${
                    leftTab === t.id
                      ? 'border-accent text-text font-medium'
                      : 'border-transparent text-text-muted hover:text-text'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5 qc-scroll text-[14px]">
              {leftTab === 'description' && (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-[12px] font-mono text-text-muted">
                      Target: {problem.optimal_complexity || '—'}
                    </div>
                    {problem.solved && (
                      <span className="inline-flex items-center gap-1 text-[12px] text-easy font-medium">
                        <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.5} /> Solved
                      </span>
                    )}
                  </div>

                  <div className="text-text leading-[1.6] whitespace-pre-line">
                    {(problem.statement || '').replace(/\*\*/g, '').replace(/`/g, '')}
                  </div>

                  <div className="space-y-3">
                    {(problem.sample_cases || []).map((sc, idx) => (
                      <div key={idx} className="p-3.5 rounded-[6px] bg-bg border border-border font-mono text-[12px] space-y-1">
                        <div className="text-text-subtle font-sans text-[12px] font-medium">Example {idx + 1}</div>
                        <div className="text-text break-all">
                          <span className="text-text-subtle">Input: </span>
                          {JSON.stringify(sc.input)}
                        </div>
                        <div className="text-text break-all">
                          <span className="text-text-subtle">Output: </span>
                          {JSON.stringify(sc.expected ?? sc.output)}
                        </div>
                        {sc.explanation && (
                          <div className="text-text-muted font-sans text-[12px] pt-1">{sc.explanation}</div>
                        )}
                      </div>
                    ))}
                  </div>

                  {problem.constraints && (
                    <div className="space-y-1.5">
                      <div className="text-[12px] font-medium text-text-muted">Constraints</div>
                      <ul className="space-y-1 font-mono text-[12px] text-text-muted">
                        {problem.constraints
                          .split('\n')
                          .filter(Boolean)
                          .map((line, i) => (
                            <li key={i}>{line}</li>
                          ))}
                      </ul>
                    </div>
                  )}
                </>
              )}

              {leftTab === 'hints' && (
                <div className="space-y-3">
                  <p className="text-[13px] text-text-muted">
                    Hints reveal one at a time. Each reveal is logged locally for this problem.
                  </p>
                  {(problem.hints || []).map((h, idx) => {
                    const open = idx < hintsRevealed;
                    return open ? (
                      <div key={idx} className="p-3.5 rounded-[6px] bg-bg border border-border text-[13px] text-text">
                        <div className="text-[12px] text-text-subtle mb-1">Hint {idx + 1}</div>
                        {h}
                      </div>
                    ) : (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => handleRevealHint(idx)}
                        className="w-full p-3 rounded-[6px] border border-border text-[13px] text-text-muted hover:text-text hover:bg-raised text-left"
                      >
                        Reveal hint {idx + 1}
                      </button>
                    );
                  })}
                  {(problem.hints || []).length === 0 && (
                    <p className="text-[13px] text-text-muted">No hints available for this problem.</p>
                  )}
                </div>
              )}

              {leftTab === 'notes' && (
                <div className="space-y-2 h-full flex flex-col">
                  <div className="flex items-center justify-between text-[12px] text-text-muted">
                    <span>Markdown notes (autosaved locally)</span>
                    <span>{notesSavedAt}</span>
                  </div>
                  <textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Write your invariant, edge cases, and complexity reasoning..."
                    aria-label="Problem notes"
                    className="qc-input flex-1 min-h-[260px] p-3 font-mono text-[13px] resize-none"
                  />
                </div>
              )}

              {leftTab === 'submissions' && (
                <div className="divide-y divide-border border-t border-border">
                  {submissions.length === 0 ? (
                    <p className="text-[13px] text-text-muted py-6">No submissions yet.</p>
                  ) : (
                    submissions.map((sub) => (
                      <div key={sub.id} className="py-3 flex items-center justify-between gap-3 text-[13px]">
                        <div>
                          <div className={sub.verdict === 'Accepted' ? 'text-easy font-medium' : 'text-hard font-medium'}>
                            {sub.verdict}
                          </div>
                          <div className="text-[12px] text-text-muted tabular-nums">
                            {sub.language} · {formatShortDate(sub.created_at)}
                          </div>
                        </div>
                        <div className="text-[12px] font-mono text-text-muted">
                          {sub.passed_count}/{sub.total_count} · {sub.runtime_ms}ms
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {leftTab === 'discussion' && (
                <div className="space-y-3 py-2">
                  <p className="text-[13px] text-text-muted leading-relaxed">
                    Discussion happens inside four-person squad rooms after every peer locks their approach.
                  </p>
                  <button type="button" onClick={handleCreateSquad} className="qc-btn-secondary px-3.5 py-2 text-[13px]">
                    Start squad room for this problem
                  </button>
                </div>
              )}
            </div>
          </section>
        )}

        {/* Horizontal drag handle */}
        {!leftCollapsed && (
          <div
            role="separator"
            aria-orientation="vertical"
            onMouseDown={startHorizontalDrag}
            className="hidden lg:block w-1 cursor-col-resize bg-border hover:bg-accent transition-colors duration-150 shrink-0"
          />
        )}

        {/* Right pane: Editor + Console */}
        <section
          className={`${mobilePane === 'editor' ? 'flex' : 'hidden'} lg:flex flex-1 min-w-0 min-h-0 flex-col bg-bg`}
        >
          {/* Editor toolbar */}
          <div className="h-[42px] px-3 border-b border-border bg-surface flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2">
              <select
                value={language}
                onChange={(e) => handleLanguageChange(e.target.value)}
                aria-label="Language"
                className="qc-input px-2 py-1 text-[12px]"
              >
                <option value="Python">Python</option>
                <option value="C++">C++</option>
                <option value="Java">Java</option>
              </select>

              <select
                value={fontSize}
                onChange={(e) => setFontSize(Number(e.target.value))}
                aria-label="Font size"
                className="qc-input px-2 py-1 text-[12px] tabular-nums"
              >
                {[12, 13, 14, 16].map((sz) => (
                  <option key={sz} value={sz}>
                    {sz}px
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={handleReset}
                aria-label="Reset starter code"
                title="Reset starter code"
                className="p-1.5 rounded-[6px] text-text-muted hover:text-text hover:bg-raised"
              >
                <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.5} />
              </button>

              <button
                type="button"
                onClick={() => setUsePlainEditor((v) => !v)}
                className="hidden sm:inline text-[12px] text-text-subtle hover:text-text"
              >
                {usePlainEditor ? 'Use Monaco' : 'Plain mode'}
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleRun}
                disabled={running || submitting}
                className="qc-btn-secondary px-3 py-1 text-[13px] inline-flex items-center gap-1.5"
              >
                {running ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" strokeWidth={1.5} />}
                Run
              </button>
              <button
                type="button"
                onClick={handleSubmit}
                disabled={running || submitting}
                className="qc-btn-primary px-3.5 py-1 text-[13px] inline-flex items-center gap-1.5"
              >
                {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" strokeWidth={1.5} />}
                Submit
              </button>
            </div>
          </div>

          {/* Editor area */}
          <div className="flex-1 min-h-[200px] bg-bg overflow-hidden">
            {usePlainEditor ? (
              plainEditorFallback
            ) : (
              <EditorErrorBoundary fallback={plainEditorFallback}>
                <Suspense fallback={plainEditorFallback}>
                  <MonacoEditor
                    height="100%"
                    language={monacoLang}
                    theme={isDark ? 'vs-dark' : 'light'}
                    value={code}
                    onChange={(v) => setCode(v ?? '')}
                    loading={plainEditorFallback}
                    options={{
                      fontSize,
                      fontFamily: "'JetBrains Mono', monospace",
                      minimap: { enabled: false },
                      scrollBeyondLastLine: false,
                      automaticLayout: true,
                      tabSize: 4,
                      padding: { top: 12 },
                    }}
                  />
                </Suspense>
              </EditorErrorBoundary>
            )}
          </div>

          {/* Vertical drag handle */}
          <div
            role="separator"
            aria-orientation="horizontal"
            onMouseDown={startVerticalDrag}
            className="h-1 cursor-row-resize bg-border hover:bg-accent transition-colors duration-150 shrink-0"
          />

          {/* Console area */}
          <div
            style={{ height: consoleHeight }}
            className="flex flex-col bg-surface shrink-0 min-h-[140px]"
          >
            <div className="flex items-center justify-between px-3 border-b border-border shrink-0">
              <div className="flex items-center gap-1">
                {[
                  { id: 'cases', label: 'Test cases' },
                  { id: 'custom', label: 'Custom input' },
                  { id: 'output', label: 'Output' },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setConsoleTab(t.id)}
                    className={`py-2 px-2.5 text-[12px] font-medium border-b-2 transition-colors duration-150 ${
                      consoleTab === t.id
                        ? 'border-accent text-text'
                        : 'border-transparent text-text-muted hover:text-text'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              {result && (
                <span className="text-[12px] font-mono text-text-muted">
                  {result.runtime_ms ?? 0}ms
                </span>
              )}
            </div>

            <div className="flex-1 overflow-y-auto p-3.5 qc-scroll text-[13px]">
              {consoleTab === 'cases' && (
                <div className="space-y-3">
                  <div className="flex flex-wrap gap-1.5">
                    {(problem.sample_cases || []).map((_, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setActiveCaseIdx(idx)}
                        className={`px-2.5 py-1 rounded-[6px] text-[12px] border ${
                          activeCaseIdx === idx
                            ? 'border-accent bg-raised text-text font-medium'
                            : 'border-border text-text-muted hover:text-text'
                        }`}
                      >
                        Case {idx + 1}
                      </button>
                    ))}
                  </div>
                  {problem.sample_cases?.[activeCaseIdx] && (
                    <div className="grid sm:grid-cols-2 gap-3 font-mono text-[12px]">
                      <div className="p-2.5 rounded-[6px] bg-bg border border-border">
                        <div className="font-sans text-[12px] text-text-subtle mb-1">Input</div>
                        <div className="text-text break-all">
                          {JSON.stringify(problem.sample_cases[activeCaseIdx].input)}
                        </div>
                      </div>
                      <div className="p-2.5 rounded-[6px] bg-bg border border-border">
                        <div className="font-sans text-[12px] text-text-subtle mb-1">Expected</div>
                        <div className="text-text break-all">
                          {JSON.stringify(
                            problem.sample_cases[activeCaseIdx].expected ??
                              problem.sample_cases[activeCaseIdx].output
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {consoleTab === 'custom' && (
                <div className="grid sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label htmlFor="custom-in" className="text-[12px] text-text-muted">
                      Input (JSON)
                    </label>
                    <textarea
                      id="custom-in"
                      rows={3}
                      value={customInputRaw}
                      onChange={(e) => setCustomInputRaw(e.target.value)}
                      className="qc-input w-full p-2 font-mono text-[12px]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="custom-exp" className="text-[12px] text-text-muted">
                      Expected (JSON)
                    </label>
                    <textarea
                      id="custom-exp"
                      rows={3}
                      value={customExpectedRaw}
                      onChange={(e) => setCustomExpectedRaw(e.target.value)}
                      className="qc-input w-full p-2 font-mono text-[12px]"
                    />
                  </div>
                </div>
              )}

              {consoleTab === 'output' && (
                <div className="space-y-3">
                  {(running || submitting) && (
                    <div className="flex items-center gap-2 text-text-muted py-4">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>{submitting ? 'Running hidden test suite...' : 'Running sample tests...'}</span>
                    </div>
                  )}

                  {!running && !submitting && error && (
                    <pre className="p-3 rounded-[6px] bg-bg border border-hard/40 font-mono text-[12px] text-hard whitespace-pre-wrap">
                      {error}
                    </pre>
                  )}

                  {!running && !submitting && !result && !error && (
                    <p className="text-text-muted py-4">Run or submit your code to see test output.</p>
                  )}

                  {!running && !submitting && result && (
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 font-semibold ${
                            result.verdict === 'Accepted' ? 'text-easy' : 'text-hard'
                          }`}
                        >
                          {result.verdict === 'Accepted' ? (
                            <CheckCircle2 className="w-4 h-4" strokeWidth={1.5} />
                          ) : (
                            <XCircle className="w-4 h-4" strokeWidth={1.5} />
                          )}
                          {result.verdict} · {result.passed_count ?? result.passed ?? 0}/
                          {result.total_count ?? result.total ?? 0} passed
                        </span>
                        <span className="font-mono text-[12px] text-text-muted">
                          {result.runtime_ms ?? 0}ms
                        </span>
                      </div>

                      {/* Accepted panel: complexity self-check + next problem */}
                      {result.verdict === 'Accepted' && result.mode === 'Submit' && (
                        <div className="p-3 rounded-[6px] bg-bg border border-easy/40 space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
                            <span className="text-text font-medium">Complexity self-check</span>
                            {nextInPattern && (
                              <Link
                                to={`/problem/${nextInPattern.slug}`}
                                className="text-accent-text hover:underline font-medium"
                              >
                                Next: {nextInPattern.title}
                              </Link>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-2 text-[12px]">
                            <select
                              aria-label="Estimated time complexity"
                              value={selfTime}
                              onChange={(e) => {
                                setSelfTime(e.target.value);
                                setSelfChecked(false);
                              }}
                              className="qc-input px-2 py-1 font-mono"
                            >
                              {COMPLEXITY_OPTS.map((c) => (
                                <option key={c} value={c}>
                                  Time {c}
                                </option>
                              ))}
                            </select>
                            <select
                              aria-label="Estimated space complexity"
                              value={selfSpace}
                              onChange={(e) => {
                                setSelfSpace(e.target.value);
                                setSelfChecked(false);
                              }}
                              className="qc-input px-2 py-1 font-mono"
                            >
                              {COMPLEXITY_OPTS.map((c) => (
                                <option key={c} value={c}>
                                  Space {c}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              onClick={() => setSelfChecked(true)}
                              className="qc-btn-secondary px-2.5 py-1 text-[12px]"
                            >
                              Compare
                            </button>
                            {selfChecked && (
                              <span className="font-mono text-text-muted">
                                Target: {problem.optimal_complexity || '—'}
                              </span>
                            )}
                          </div>
                        </div>
                      )}

                      {resultCases.length > 0 && (
                        <>
                          <div className="flex flex-wrap gap-1.5">
                            {resultCases.map((tc, idx) => (
                              <button
                                key={idx}
                                type="button"
                                onClick={() => setActiveCaseIdx(idx)}
                                className={`px-2 py-1 rounded-[6px] text-[12px] border inline-flex items-center gap-1 ${
                                  activeCaseIdx === idx
                                    ? 'border-accent bg-raised text-text'
                                    : 'border-border text-text-muted'
                                }`}
                              >
                                <span className={`w-1.5 h-1.5 rounded-full ${tc.passed ? 'bg-easy' : 'bg-hard'}`} />
                                {tc.is_hidden ? `Hidden ${idx + 1}` : `Case ${idx + 1}`}
                              </button>
                            ))}
                          </div>

                          {activeResult && !activeResult.is_hidden && (
                            <div className="grid sm:grid-cols-3 gap-2 font-mono text-[12px]">
                              <div className="p-2 rounded-[6px] bg-bg border border-border">
                                <div className="font-sans text-text-subtle mb-0.5">Input</div>
                                <div className="text-text break-all">
                                  {JSON.stringify(activeResult.input)}
                                </div>
                              </div>
                              <div className="p-2 rounded-[6px] bg-bg border border-border">
                                <div className="font-sans text-text-subtle mb-0.5">Expected</div>
                                <div className="text-text break-all">
                                  {JSON.stringify(activeResult.expected)}
                                </div>
                              </div>
                              <div className="p-2 rounded-[6px] bg-bg border border-border">
                                <div className="font-sans text-text-subtle mb-0.5">Actual</div>
                                <div className={`break-all ${activeResult.passed ? 'text-easy' : 'text-hard'}`}>
                                  {JSON.stringify(activeResult.actual)}
                                </div>
                              </div>
                            </div>
                          )}

                          {activeResult?.stdout && (
                            <pre className="p-2.5 rounded-[6px] bg-bg border border-border font-mono text-[12px] text-text-muted whitespace-pre-wrap">
                              {activeResult.stdout}
                            </pre>
                          )}

                          {activeResult?.error && (
                            <pre className="p-2.5 rounded-[6px] bg-bg border border-hard/40 font-mono text-[12px] text-hard whitespace-pre-wrap">
                              {activeResult.error}
                            </pre>
                          )}
                        </>
                      )}

                      {resultCases.length === 0 && (result.error || result.message) && (
                        <pre className="p-2.5 rounded-[6px] bg-bg border border-hard/40 font-mono text-[12px] text-hard whitespace-pre-wrap">
                          {result.error || result.message}
                        </pre>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </section>
      </div>

      {/* Pattern recap drawer */}
      {showRecap && recap && (
        <div className="fixed inset-0 z-50 bg-overlay/50 flex justify-end" onClick={() => setShowRecap(false)}>
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md h-full bg-surface border-l border-border p-6 space-y-5 overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h2 className="text-[16px] font-semibold text-text">
                {formatPatternName(problem.pattern_name)}
              </h2>
              <button type="button" onClick={() => setShowRecap(false)} aria-label="Close recap" className="text-text-muted hover:text-text">
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>
            <div className="space-y-1.5">
              <div className="text-[12px] font-medium text-text-muted">When to use</div>
              <p className="text-[14px] text-text leading-relaxed">{recap.trigger}</p>
            </div>
            <div className="space-y-1.5">
              <div className="text-[12px] font-medium text-text-muted">Template</div>
              <pre className="p-3.5 rounded-[6px] bg-bg border border-border font-mono text-[12px] text-text overflow-x-auto">
                {recap.template}
              </pre>
            </div>
          </div>
        </div>
      )}

      {/* Shortcuts dialog */}
      {showShortcuts && (
        <div className="fixed inset-0 z-50 bg-overlay/50 flex items-center justify-center p-4" onClick={() => setShowShortcuts(false)}>
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-sm qc-panel p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-2.5">
              <h2 className="text-[15px] font-semibold text-text">Keyboard shortcuts</h2>
              <button type="button" onClick={() => setShowShortcuts(false)} aria-label="Close shortcuts" className="text-text-muted hover:text-text">
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>
            <div className="space-y-2 text-[13px]">
              <div className="flex items-center justify-between">
                <span className="text-text-muted">Run sample tests</span>
                <kbd className="font-mono text-[12px] px-1.5 py-0.5 rounded-[4px] bg-raised border border-border text-text">Ctrl+Enter</kbd>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-text-muted">Submit solution</span>
                <kbd className="font-mono text-[12px] px-1.5 py-0.5 rounded-[4px] bg-raised border border-border text-text">Ctrl+Shift+Enter</kbd>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-text-muted">Command palette</span>
                <kbd className="font-mono text-[12px] px-1.5 py-0.5 rounded-[4px] bg-raised border border-border text-text">Ctrl+K</kbd>
              </div>
            </div>
          </div>
        </div>
      )}

      {MENTOR_ENABLED && (
        <MentorPanel
          open={showMentor}
          onClose={() => setShowMentor(false)}
          problemId={problem.id}
          problemTitle={problem.title}
          functionName={problem.function_name || 'solve'}
          sampleCases={problem.sample_cases || []}
          code={code}
          language={language}
        />
      )}
    </div>
  );

  return focusMode ? shellContent : <Layout fullWidth>{shellContent}</Layout>;
}
