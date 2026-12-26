import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  BookOpen,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  FileText,
  Loader2,
  Play,
  Plus,
  RotateCcw,
  Send,
  Terminal,
  Trash2,
  XCircle,
} from 'lucide-react';
import api from '../api/client';
import Layout from '../components/Layout';
import { DifficultyBadge } from '../components/Badge';
import { useAuth } from '../context/AuthContext';

const STDIN_CHEATSHEET = [
  {
    label: 'N + space-separated array',
    code: 'import sys\nd = list(map(int, sys.stdin.read().split()))\nn, arr = d[0], d[1:1+d[0]]',
  },
  {
    label: 'Unknown count until EOF',
    code: 'import sys\narr = list(map(int, sys.stdin.read().split()))',
  },
  {
    label: 'Comma-separated / [1, 2, 3]',
    code: 's = input().strip().strip("[]")\narr = [int(x) for x in s.split(",") if x.strip()]',
  },
  {
    label: 'R x C matrix',
    code: 'import sys\nd = list(map(int, sys.stdin.read().split()))\nr, c = d[0], d[1]\ngrid = [d[2+i*c:2+(i+1)*c] for i in range(r)]',
  },
  {
    label: 'Multiple test cases T',
    code: 't = int(input())\nfor _ in range(t):\n    n = int(input())',
  },
];

function formatCaseValue(val) {
  if (val === null || val === undefined) return '';
  return typeof val === 'string' ? val : JSON.stringify(val, null, 0);
}

export default function CompanyWorkspacePage() {
  const { slug, questionId } = useParams();
  const { user } = useAuth();

  const [question, setQuestion] = useState(null);
  const [language, setLanguage] = useState(user?.preferred_language || 'Python');
  const [code, setCode] = useState('');
  const [leftTab, setLeftTab] = useState('brief'); // brief | guide
  const [bottomTab, setBottomTab] = useState('sandbox'); // sandbox | verdict
  const [activeCaseIdx, setActiveCaseIdx] = useState(0);

  const [customCases, setCustomCases] = useState([]);
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [customStdin, setCustomStdin] = useState('');
  const [customExpected, setCustomExpected] = useState('');

  const [running, setRunning] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [toggling, setToggling] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [copiedIdx, setCopiedIdx] = useState(null);

  useEffect(() => {
    setResult(null);
    setError('');
    setActiveCaseIdx(0);
    setBottomTab('sandbox');
    setCustomCases([]);
    setShowCustomForm(false);

    api
      .get(`/company-tracks/questions/${questionId}`)
      .then(({ data }) => {
        setQuestion(data);
        const preferred = user?.preferred_language || 'Python';
        const initialLang = data.starter_code?.[preferred] ? preferred : 'Python';
        setLanguage(initialLang);
        setCode(data.starter_code?.[initialLang] || '');
        const first = data.sample_cases?.[0];
        if (first) {
          setCustomStdin(formatCaseValue(first.stdin ?? first.input));
          setCustomExpected(formatCaseValue(first.expected ?? first.output));
        }
      })
      .catch((err) => setError(err?.response?.data?.detail || 'Question not found.'));
  }, [questionId]);

  const handleLanguageChange = (newLang) => {
    setLanguage(newLang);
    if (question?.starter_code?.[newLang]) setCode(question.starter_code[newLang]);
    setResult(null);
  };

  const handleReset = () => {
    if (question?.starter_code?.[language]) setCode(question.starter_code[language]);
  };

  const handleCopyStdin = (text, idx) => {
    navigator.clipboard?.writeText(text);
    setCopiedIdx(idx);
    setTimeout(() => setCopiedIdx(null), 1200);
  };

  const handleToggleSolved = async () => {
    if (!question) return;
    setToggling(true);
    try {
      const { data } = await api.post(`/company-tracks/questions/${question.id}/toggle`);
      setQuestion((prev) => (prev ? { ...prev, status: data.status } : prev));
    } finally {
      setToggling(false);
    }
  };

  const handleAddCustomCase = (e) => {
    e.preventDefault();
    const entry = question?.is_stdin_mode
      ? {
          stdin: customStdin,
          input: customStdin,
          expected: customExpected,
          output: customExpected,
          isCustom: true,
        }
      : {
          input: (() => {
            try {
              return JSON.parse(customStdin);
            } catch {
              return customStdin;
            }
          })(),
          expected: (() => {
            try {
              return JSON.parse(customExpected);
            } catch {
              return customExpected;
            }
          })(),
          isCustom: true,
        };
    const next = [...customCases, entry];
    setCustomCases(next);
    setActiveCaseIdx((question?.sample_cases?.length || 0) + next.length - 1);
    setShowCustomForm(false);
  };

  const allCases = [...(question?.sample_cases || []), ...customCases];

  const handleRun = async () => {
    if (!question) return;
    setRunning(true);
    setError('');
    setBottomTab('verdict');
    setActiveCaseIdx(0);
    try {
      const payload = { language, code };
      if (customCases.length > 0) {
        payload.custom_cases = allCases.map((tc) => ({
          stdin: tc.stdin ?? tc.input,
          input: tc.input ?? tc.stdin,
          expected: tc.expected ?? tc.output,
          output: tc.output ?? tc.expected,
        }));
      }
      const { data } = await api.post(`/company-tracks/questions/${question.id}/run`, payload);
      setResult({ ...data, mode: customCases.length > 0 ? 'Sample + Custom' : 'Sample Run' });
      const firstFail = (data.results || []).findIndex((r) => !r.passed);
      if (firstFail >= 0) setActiveCaseIdx(firstFail);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Execution failed.');
    } finally {
      setRunning(false);
    }
  };

  const handleSubmit = async () => {
    if (!question) return;
    setSubmitting(true);
    setError('');
    setBottomTab('verdict');
    setActiveCaseIdx(0);
    try {
      const { data } = await api.post(`/company-tracks/questions/${question.id}/submit`, {
        language,
        code,
      });
      setResult({ ...data, mode: 'Full Suite' });
      const firstFail = (data.results || []).findIndex((r) => !r.passed);
      if (firstFail >= 0) setActiveCaseIdx(firstFail);
      if (data.verdict === 'Accepted') {
        setQuestion((prev) => (prev ? { ...prev, status: 'solved' } : prev));
      }
    } catch (err) {
      setError(err?.response?.data?.detail || 'Submission failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleEditorKeyDown = (e) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const s = e.target.selectionStart;
      const end = e.target.selectionEnd;
      setCode(code.substring(0, s) + '    ' + code.substring(end));
      requestAnimationFrame(() => {
        e.target.selectionStart = e.target.selectionEnd = s + 4;
      });
    } else if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      handleRun();
    }
  };

  if (error && !question) {
    return (
      <Layout>
        <div className="obs-card p-10 text-center space-y-3">
          <p className="text-hard font-medium">{error}</p>
          <Link to={`/companies/${slug}`} className="text-accent-text hover:underline text-sm">
            ← Back to Track
          </Link>
        </div>
      </Layout>
    );
  }

  if (!question) {
    return (
      <Layout fullWidth>
        <div className="p-3 grid grid-cols-1 lg:grid-cols-12 gap-3 min-h-[calc(100vh-5rem)] bg-bg">
          <div className="lg:col-span-5 obs-card p-5 space-y-4">
            <div className="qc-skeleton h-6 w-1/3" />
            <div className="qc-skeleton h-8 w-2/3" />
            <div className="qc-skeleton h-28 w-full" />
          </div>
          <div className="lg:col-span-7 obs-card p-5 space-y-3">
            <div className="qc-skeleton h-6 w-40" />
            <div className="qc-skeleton h-72 w-full" />
          </div>
        </div>
      </Layout>
    );
  }

  const lineCount = Math.max(14, code.split('\n').length);
  const resultCases = result?.results || [];
  const activeSandboxCase = allCases[Math.min(activeCaseIdx, Math.max(0, allCases.length - 1))];
  const activeResult = resultCases[Math.min(activeCaseIdx, Math.max(0, resultCases.length - 1))];
  const solved = question.status === 'solved';

  return (
    <Layout fullWidth>
      {/* IDE Top Bar */}
      <div className="bg-surface/90  px-3 py-2 flex flex-wrap items-center justify-between gap-2 border-b border-border/35">
        <div className="flex items-center gap-2 min-w-0">
          <Link
            to={`/companies/${question.company_slug || slug}`}
            className="obs-btn-ghost inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
            <span className="hidden sm:inline">{question.company_name}</span>
          </Link>
          <span className="font-mono text-[11px] font-semibold px-2 py-0.5 rounded-[6px] bg-accent/15 text-accent-text border border-accent/35 shrink-0">
            {question.code}
          </span>
          <span className="hidden md:inline-flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded-full bg-surface border border-border/45 text-text-muted shrink-0">
            {question.is_stdin_mode ? (
              <>
                <Terminal className="w-2.5 h-2.5 text-accent-text" strokeWidth={1.6} /> STDIN MODE
              </>
            ) : (
              <>
                <Code2 className="w-2.5 h-2.5 text-easy" strokeWidth={1.6} /> FUNCTION MODE
              </>
            )}
          </span>
          <span className="text-xs font-medium text-text truncate hidden lg:inline">
            {question.title}
          </span>
        </div>

        <div className="flex items-center gap-1 bg-surface p-1 rounded-[10px] border border-border/45">
          <motion.button
            whileTap={{ scale: 0.96 }}
            type="button"
            onClick={handleRun}
            disabled={running || submitting}
            className="px-3 py-1 rounded-[7px] bg-raised hover:bg-raised text-text text-xs font-medium inline-flex items-center gap-1.5 transition disabled:opacity-50"
          >
            {running ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-accent-text" strokeWidth={1.5} />
            ) : (
              <Play className="w-3 h-3 fill-current text-accent-text" strokeWidth={1.5} />
            )}
            {running ? 'Running...' : 'Run'}
          </motion.button>
          <motion.button
            whileTap={{ scale: 0.96 }}
            type="button"
            onClick={handleSubmit}
            disabled={running || submitting}
            className="px-3.5 py-1 rounded-[7px] bg-easy hover:bg-easy text-accent-fg text-xs font-semibold inline-flex items-center gap-1.5 transition disabled:opacity-50"
          >
            {submitting ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={1.5} />
            ) : (
              <Send className="w-3 h-3" strokeWidth={1.5} />
            )}
            {submitting ? 'Judging...' : 'Submit'}
          </motion.button>
        </div>

        <button
          type="button"
          disabled={toggling}
          onClick={handleToggleSolved}
          className={`px-3 py-1.5 rounded-[9px] text-xs font-medium border inline-flex items-center gap-1.5 transition ${
            solved
              ? 'bg-easy/15 border-easy/40 text-easy'
              : 'bg-surface border-border/45 text-text-muted hover:border-easy/40'
          }`}
        >
          <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.6} />
          {solved ? 'Solved' : 'Mark Solved'}
        </button>
      </div>

      {/* Split Pane */}
      <div className="bg-bg p-2.5 grid grid-cols-1 lg:grid-cols-12 gap-2.5 min-h-[calc(100vh-7rem)]">
        {/* LEFT PANE */}
        <section className="lg:col-span-5 flex flex-col obs-card overflow-hidden min-h-[420px]">
          <div className="px-2 py-1.5 bg-surface border-b border-border/35 flex items-center gap-1">
            {[
              { id: 'brief', label: 'Description', icon: FileText },
              { id: 'guide', label: 'Stdin Guide', icon: BookOpen },
            ].map(({ id, label, icon: Icon }) => {
              const active = leftTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setLeftTab(id)}
                  className={`relative px-3 py-1.5 rounded-[7px] text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                    active ? 'text-text' : 'text-text-muted hover:text-text'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="company-ws-left-tab"
                      transition={{ duration: 0.2, ease: 'easeOut' }}
                      className="absolute inset-x-1.5 -bottom-1.5 h-[2px] rounded-full bg"
                    />
                  )}
                  <Icon className={`w-3.5 h-3.5 ${active ? 'text-accent-text' : ''}`} strokeWidth={1.5} />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex-1 p-5 overflow-y-auto qc-scroll-dark space-y-5">
            {leftTab === 'brief' ? (
              <>
                <div>
                  <div className="text-[10px] font-mono uppercase tracking-wider text-accent-text mb-1">
                    Chapter {question.chapter_number} · {question.chapter_title}
                  </div>
                  <h1 className="text-xl font-semibold text-text tracking-[-0.02em]">
                    {question.code}: {question.title}
                  </h1>
                  <div className="flex flex-wrap items-center gap-2 mt-2.5">
                    <DifficultyBadge difficulty={question.difficulty} pill />
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono bg-accent/12 text-accent-text border border-accent/30">
                      {question.role_tag}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono bg-card/[0.04] text-text-muted border border-border/40">
                      {question.pattern_tag}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono bg-bg text-easy border border-easy/25">
                      {question.complexity_target}
                    </span>
                  </div>
                </div>

                {question.is_stdin_mode && (
                  <div className="p-3 rounded-[10px] bg-accent/10 border border-accent/30 text-xs text-text-muted flex items-start gap-2">
                    <Terminal className="w-3.5 h-3.5 text-accent-text shrink-0 mt-0.5" strokeWidth={1.6} />
                    <span>
                      <strong className="text-accent-text">Raw Stdin Mode:</strong> Read input from{' '}
                      <code className="font-mono">stdin</code> and print exact output to{' '}
                      <code className="font-mono">stdout</code> (trailing spaces/newlines are normalized).
                    </span>
                  </div>
                )}

                <div className="text-sm text-text-muted leading-7 whitespace-pre-line">
                  {question.description.replace(/\*\*/g, '').replace(/`/g, '')}
                </div>

                <div className="space-y-3">
                  {(question.sample_cases || []).map((sc, idx) => {
                    const stdinVal = formatCaseValue(sc.stdin ?? sc.input);
                    const expectedVal = formatCaseValue(sc.expected ?? sc.output);
                    return (
                      <div
                        key={idx}
                        className="rounded-[10px] border border-border/40 bg-bg p-3.5 space-y-2.5"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-mono uppercase tracking-wider text-text-muted">
                            Sample {idx + 1}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCopyStdin(stdinVal, idx)}
                            className="inline-flex items-center gap-1 text-[10px] font-mono text-accent-text hover:underline"
                          >
                            {copiedIdx === idx ? (
                              <>
                                <Check className="w-3 h-3 text-easy" strokeWidth={1.6} /> Copied
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" strokeWidth={1.5} /> Copy Input
                              </>
                            )}
                          </button>
                        </div>

                        <div className="grid sm:grid-cols-2 gap-2 font-mono text-xs">
                          <div>
                            <div className="text-[9px] uppercase tracking-wider text-text-muted mb-1">
                              {question.is_stdin_mode ? 'Stdin' : 'Input'}
                            </div>
                            <pre className="p-2.5 rounded-[8px] bg-surface border border-border/30 text-text whitespace-pre-wrap break-all">
                              {stdinVal}
                            </pre>
                          </div>
                          <div>
                            <div className="text-[9px] uppercase tracking-wider text-text-muted mb-1">
                              {question.is_stdin_mode ? 'Expected Stdout' : 'Expected'}
                            </div>
                            <pre className="p-2.5 rounded-[8px] bg-surface border border-border/30 text-easy whitespace-pre-wrap break-all">
                              {expectedVal}
                            </pre>
                          </div>
                        </div>

                        {sc.explanation && (
                          <p className="text-xs text-text-muted leading-relaxed">{sc.explanation}</p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </>
            ) : (
              <div className="space-y-3">
                <p className="text-xs text-text-muted leading-relaxed">
                  TCS NQT gives no starter function signature — use these safe Python 3 parsing templates directly inside Stdin Mode:
                </p>
                {STDIN_CHEATSHEET.map((item) => (
                  <div
                    key={item.label}
                    className="rounded-[10px] border border-border/40 bg-bg p-3 space-y-1.5"
                  >
                    <div className="text-[11px] font-medium text-accent-text">{item.label}</div>
                    <pre className="font-mono text-[11px] text-text whitespace-pre-wrap leading-relaxed">
                      {item.code}
                    </pre>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* RIGHT PANE: Editor + Testcases */}
        <section className="lg:col-span-7 flex flex-col gap-2.5 min-h-[540px]">
          <div className="flex-1 flex flex-col obs-card overflow-hidden min-h-[300px]">
            <div className="px-3 py-2 bg-surface border-b border-border/35 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-text px-1">
                  <Code2 className="w-3.5 h-3.5 text-accent-text" strokeWidth={1.5} /> Editor
                </span>
                <select
                  value={language}
                  onChange={(e) => handleLanguageChange(e.target.value)}
                  className="obs-input px-2.5 py-1 text-xs"
                >
                  <option value="Python" className="bg-surface">Python 3</option>
                  <option value="C++" className="bg-surface">C++17</option>
                  <option value="Java" className="bg-surface">Java 21</option>
                </select>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono text-text-muted hidden sm:inline">
                  Ctrl+Enter to Run
                </span>
                <button
                  type="button"
                  onClick={handleReset}
                  title="Reset starter template"
                  className="p-1.5 rounded-[7px] text-text-muted hover:text-text hover:bg-raised transition"
                >
                  <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.5} />
                </button>
              </div>
            </div>

            <div className="flex-1 flex overflow-auto qc-scroll-dark font-mono text-[13px] bg-bg">
              <div className="select-none py-3.5 px-3 text-right text-text-muted bg-surface border-r border-border/25 leading-6 text-xs">
                {Array.from({ length: lineCount }).map((_, i) => (
                  <div key={i}>{i + 1}</div>
                ))}
              </div>
              <textarea
                spellCheck={false}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                onKeyDown={handleEditorKeyDown}
                className="flex-1 bg-transparent text-text p-3.5 leading-6 resize-none focus:outline-none min-h-[260px]"
              />
            </div>
          </div>

          {/* Testcase / Test Result Panel */}
          <div className="min-h-[280px] max-h-[380px] flex flex-col obs-card overflow-hidden">
            <div className="px-2 py-1.5 bg-surface border-b border-border/35 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setBottomTab('sandbox')}
                  className={`relative px-3 py-1 rounded-[7px] text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                    bottomTab === 'sandbox' ? 'text-text' : 'text-text-muted hover:text-text'
                  }`}
                >
                  {bottomTab === 'sandbox' && (
                    <motion.span
                      layoutId="company-ws-bottom-tab"
                      transition={{ duration: 0.2, ease: 'easeOut' }}
                      className="absolute inset-x-1.5 -bottom-1.5 h-[2px] rounded-full bg"
                    />
                  )}
                  <CheckCircle2 className="w-3.5 h-3.5 text-accent-text" strokeWidth={1.5} />
                  <span>Testcase</span>
                </button>
                <button
                  type="button"
                  onClick={() => setBottomTab('verdict')}
                  className={`relative px-3 py-1 rounded-[7px] text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                    bottomTab === 'verdict' ? 'text-text' : 'text-text-muted hover:text-text'
                  }`}
                >
                  {bottomTab === 'verdict' && (
                    <motion.span
                      layoutId="company-ws-bottom-tab"
                      transition={{ duration: 0.2, ease: 'easeOut' }}
                      className="absolute inset-x-1.5 -bottom-1.5 h-[2px] rounded-full bg"
                    />
                  )}
                  <Terminal className="w-3.5 h-3.5 text-accent-text" strokeWidth={1.5} />
                  <span>Test Result</span>
                  {result && (
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        result.verdict === 'Accepted'
                          ? 'bg-easy'
                          : result.verdict === 'Time Limit Exceeded'
                          ? 'bg-medium'
                          : 'bg-hard'
                      }`}
                    />
                  )}
                </button>
              </div>
              {result && (
                <span className="text-[11px] font-mono text-text-muted pr-2">
                  {result.mode} · {result.runtime_ms}ms
                </span>
              )}
            </div>

            <div className="flex-1 p-4 overflow-y-auto qc-scroll-dark">
              {bottomTab === 'sandbox' && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {allCases.map((tc, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          setShowCustomForm(false);
                          setActiveCaseIdx(idx);
                        }}
                        className={`px-2.5 py-1 rounded-[7px] text-xs font-medium border transition ${
                          !showCustomForm && activeCaseIdx === idx
                            ? 'bg-raised border-border/60 text-text'
                            : 'bg-surface border-border/35 text-text-muted hover:text-text'
                        }`}
                      >
                        {tc.isCustom
                          ? `Custom ${idx - (question.sample_cases?.length || 0) + 1}`
                          : `Case ${idx + 1}`}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setShowCustomForm(true)}
                      className="px-2.5 py-1 rounded-[7px] border border-dashed border-accent/45 text-accent-text text-xs font-medium inline-flex items-center gap-1 hover:bg-accent/10 transition"
                    >
                      <Plus className="w-3 h-3" strokeWidth={1.6} /> Custom Case
                    </button>
                  </div>

                  {showCustomForm ? (
                    <form onSubmit={handleAddCustomCase} className="space-y-2.5">
                      <div className="grid sm:grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[10px] font-mono uppercase tracking-wider text-text-muted mb-1">
                            {question.is_stdin_mode ? 'Raw Stdin' : 'Input JSON'}
                          </label>
                          <textarea
                            rows={3}
                            required
                            value={customStdin}
                            onChange={(e) => setCustomStdin(e.target.value)}
                            className="obs-input w-full px-3 py-2 font-mono text-xs resize-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-mono uppercase tracking-wider text-text-muted mb-1">
                            {question.is_stdin_mode ? 'Expected Stdout' : 'Expected JSON'}
                          </label>
                          <textarea
                            rows={3}
                            required
                            value={customExpected}
                            onChange={(e) => setCustomExpected(e.target.value)}
                            className="obs-input w-full px-3 py-2 font-mono text-xs resize-none"
                          />
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <button type="submit" className="obs-btn-primary px-3.5 py-1.5 text-xs">
                          Add Custom Case
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowCustomForm(false)}
                          className="obs-btn-ghost px-3 py-1.5 text-xs"
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  ) : activeSandboxCase ? (
                    <div className="grid sm:grid-cols-2 gap-3 font-mono text-xs">
                      <div className="space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] uppercase tracking-wider text-text-muted">
                            {question.is_stdin_mode ? 'Stdin' : 'Input'}
                          </span>
                          {activeSandboxCase.isCustom && (
                            <button
                              type="button"
                              onClick={() => {
                                const cIdx = activeCaseIdx - (question.sample_cases?.length || 0);
                                setCustomCases((prev) => prev.filter((_, i) => i !== cIdx));
                                setActiveCaseIdx(0);
                              }}
                              className="text-[11px] font-sans text-hard hover:underline inline-flex items-center gap-1"
                            >
                              <Trash2 className="w-3 h-3" strokeWidth={1.5} /> Remove
                            </button>
                          )}
                        </div>
                        <pre className="p-3 rounded-[9px] bg-bg border border-border/35 text-text whitespace-pre-wrap break-all">
                          {formatCaseValue(activeSandboxCase.stdin ?? activeSandboxCase.input)}
                        </pre>
                      </div>
                      <div className="space-y-1">
                        <div className="text-[10px] uppercase tracking-wider text-text-muted">
                          {question.is_stdin_mode ? 'Expected Stdout' : 'Expected'}
                        </div>
                        <pre className="p-3 rounded-[9px] bg-bg border border-border/35 text-easy whitespace-pre-wrap break-all">
                          {formatCaseValue(activeSandboxCase.expected ?? activeSandboxCase.output)}
                        </pre>
                      </div>
                    </div>
                  ) : null}
                </div>
              )}

              {bottomTab === 'verdict' && (
                <div className="space-y-3">
                  {(running || submitting) && (
                    <div className="flex items-center gap-2.5 py-6 justify-center text-xs text-text-muted">
                      <Loader2 className="w-4 h-4 animate-spin text-accent-text" strokeWidth={1.5} />
                      {submitting
                        ? 'Evaluating sample + hidden stdin test cases...'
                        : 'Running sample test cases...'}
                    </div>
                  )}

                  {!running && !submitting && error && (
                    <div className="p-3 rounded-[9px] bg-hard/10 border border-hard/30 text-xs text-hard">
                      {error}
                    </div>
                  )}

                  {!running && !submitting && !result && !error && (
                    <p className="text-xs text-text-muted py-8 text-center">
                      Click <strong className="text-text">Run</strong> or{' '}
                      <strong className="text-easy">Submit</strong> to execute your code.
                    </p>
                  )}

                  {!running && !submitting && result && (() => {
                    const isAccepted = result.verdict === 'Accepted';
                    const isTLE = result.verdict === 'Time Limit Exceeded';
                    const isSim = result.verdict?.startsWith('Simulated');
                    const badgeCls = isAccepted
                      ? 'bg-easy/12 border-easy/30 text-easy'
                      : isTLE
                      ? 'bg-medium/12 border-medium/30 text-medium'
                      : isSim
                      ? 'bg-accent/12 border-accent/30 text-accent-text'
                      : 'bg-hard/12 border-hard/30 text-hard';
                    const passedNum = result.passed ?? result.passed_count ?? 0;
                    const totalNum = result.total ?? result.total_count ?? 0;

                    return (
                      <>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <span
                              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-xs font-medium ${badgeCls}`}
                            >
                              {isAccepted ? (
                                <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.6} />
                              ) : (
                                <XCircle className="w-3.5 h-3.5" strokeWidth={1.6} />
                              )}
                              {result.verdict}
                            </span>
                            <span className="text-xs font-mono text-text-muted">
                              {passedNum}/{totalNum} Passed
                            </span>
                          </div>
                          {result.message && !isAccepted && (
                            <span className="text-[11px] text-text-muted truncate max-w-full">
                              {result.message}
                            </span>
                          )}
                        </div>

                        {resultCases.length === 0 && (result.error || result.message) && (
                          <pre className="p-3 rounded-[9px] bg-hard/10 border border-hard/25 text-xs font-mono text-hard whitespace-pre-wrap">
                            {result.error || result.message}
                          </pre>
                        )}

                        {resultCases.length > 0 && (
                          <>
                            <div className="flex flex-wrap gap-1.5">
                              {resultCases.map((tc, idx) => {
                                const labelIdx = tc.case_index || tc.index;
                                return (
                                  <button
                                    key={labelIdx}
                                    type="button"
                                    onClick={() => setActiveCaseIdx(idx)}
                                    className={`px-2.5 py-1 rounded-[7px] text-xs font-medium inline-flex items-center gap-1.5 border transition ${
                                      activeCaseIdx === idx
                                        ? tc.passed
                                          ? 'bg-easy/12 border-easy/35 text-text'
                                          : 'bg-hard/12 border-hard/35 text-text'
                                        : 'bg-surface border-border/35 text-text-muted'
                                    }`}
                                  >
                                    {tc.passed ? (
                                      <CheckCircle2 className="w-3 h-3 text-easy" strokeWidth={1.6} />
                                    ) : (
                                      <XCircle className="w-3 h-3 text-hard" strokeWidth={1.6} />
                                    )}
                                    {tc.is_hidden ? `Hidden ${labelIdx}` : `Case ${labelIdx}`}
                                  </button>
                                );
                              })}
                            </div>

                            {activeResult && activeResult.is_hidden ? (
                              <div className="p-3.5 rounded-[9px] bg-bg border border-border/35 text-xs space-y-1">
                                <div className="flex items-center justify-between">
                                  <span className="font-medium text-text">
                                    Hidden Test Case #{activeResult.case_index || activeResult.index}
                                  </span>
                                  <span
                                    className={`px-2 py-0.5 rounded-full border font-mono text-[10px] ${
                                      activeResult.passed
                                        ? 'bg-easy/10 border-easy/30 text-easy'
                                        : 'bg-hard/10 border-hard/30 text-hard'
                                    }`}
                                  >
                                    {activeResult.passed ? 'PASS' : 'FAIL'} · {activeResult.runtime_ms ?? 0}ms
                                  </span>
                                </div>
                                <p className="text-text-muted">
                                  {activeResult.passed
                                    ? 'Passed hidden edge-case checks.'
                                    : activeResult.error || 'Hidden input and expected output stay private.'}
                                </p>
                              </div>
                            ) : activeResult ? (
                              <div className="space-y-2.5">
                                <div className="grid sm:grid-cols-3 gap-2 font-mono text-xs">
                                  <div className="p-2.5 rounded-[9px] bg-bg border border-border/35 space-y-1">
                                    <div className="text-[10px] uppercase tracking-wider text-text-muted">
                                      {question.is_stdin_mode ? 'Stdin' : 'Input'}
                                    </div>
                                    <pre className="text-text whitespace-pre-wrap break-all">
                                      {formatCaseValue(activeResult.input ?? activeResult.input_preview)}
                                    </pre>
                                  </div>
                                  <div
                                    className={`p-2.5 rounded-[9px] border space-y-1 ${
                                      activeResult.passed
                                        ? 'bg-easy/[0.08] border-easy/30'
                                        : 'bg-hard/[0.08] border-hard/30'
                                    }`}
                                  >
                                    <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-text-muted">
                                      <span>Your Output</span>
                                      <span>{activeResult.passed ? 'PASS' : 'FAIL'} · {activeResult.runtime_ms ?? 0}ms</span>
                                    </div>
                                    <pre
                                      className={`whitespace-pre-wrap break-all font-medium ${
                                        activeResult.passed ? 'text-easy' : 'text-hard'
                                      }`}
                                    >
                                      {formatCaseValue(activeResult.actual ?? activeResult.actual_preview)}
                                    </pre>
                                  </div>
                                  <div className="p-2.5 rounded-[9px] bg-bg border border-border/35 space-y-1">
                                    <div className="text-[10px] uppercase tracking-wider text-text-muted">
                                      Expected
                                    </div>
                                    <pre className="text-text whitespace-pre-wrap break-all">
                                      {formatCaseValue(activeResult.expected ?? activeResult.expected_preview)}
                                    </pre>
                                  </div>
                                </div>

                                {activeResult.error && (
                                  <pre className="p-2.5 rounded-[9px] bg-hard/10 border border-hard/25 text-xs font-mono text-hard whitespace-pre-wrap">
                                    {activeResult.error}
                                  </pre>
                                )}
                              </div>
                            ) : null}
                          </>
                        )}
                      </>
                    );
                  })()}
                </div>
              )}
            </div>
          </div>
        </section>
      </div>
    </Layout>
  );
}
