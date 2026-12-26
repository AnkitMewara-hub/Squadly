import { useEffect, useRef, useState } from 'react';
import { HelpCircle, Loader2, MessageSquare, X } from 'lucide-react';
import api from '../api/client';
import { runPythonTestsInWorker, type MentorTestCase } from '../utils/pyodideRunner';

interface MentorReply {
  checked: string;
  failing_case: string;
  hint: string;
  next_step: string;
  hintLevel: number;
  remainingToday: number;
  interactionId: number;
}

interface MentorPanelProps {
  open: boolean;
  onClose: () => void;
  problemId: number | string;
  problemTitle: string;
  functionName?: string;
  sampleCases?: MentorTestCase[];
  code: string;
  language: string;
}

function formatError(err: any): string {
  const detail = err?.response?.data?.detail;
  if (typeof detail === 'string' && detail.trim()) return detail;
  if (Array.isArray(detail) && detail.length > 0) {
    return detail.map((d) => d?.msg || 'Invalid request').join(' ');
  }
  if (!err?.response) return 'Could not reach the server. Please try again.';
  return 'AI Mentor request failed. Please try again.';
}

export default function MentorPanel({
  open,
  onClose,
  problemId,
  problemTitle,
  functionName = 'solve',
  sampleCases = [],
  code,
  language,
}: MentorPanelProps) {
  const [question, setQuestion] = useState('');
  const [hintLevel, setHintLevel] = useState(0);
  const [loadingStage, setLoadingStage] = useState<'idle' | 'testing' | 'thinking'>('idle');
  const [error, setError] = useState('');
  const [replies, setReplies] = useState<MentorReply[]>([]);
  const [remainingToday, setRemainingToday] = useState<number | null>(null);
  const inFlightRef = useRef(false);

  // Reset hint progression when switching problems
  useEffect(() => {
    setHintLevel(0);
    setReplies([]);
    setError('');
    setQuestion('');
  }, [problemId]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const busy = loadingStage !== 'idle';

  const requestHint = async (stillConfused: boolean) => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setError('');

    try {
      let testResults: Array<{ input: unknown; expected: unknown; actual: unknown; error: string | null }> = [];
      if (language === 'Python' && sampleCases.length > 0 && code.trim()) {
        setLoadingStage('testing');
        const run = await runPythonTestsInWorker({
          code,
          functionName: functionName || 'solve',
          testCases: sampleCases.slice(0, 10),
          timeoutMs: 5000,
        });
        testResults = run.results.map(({ input, expected, actual, error: errText }) => ({
          input,
          expected,
          actual,
          error: errText,
        }));
      }

      setLoadingStage('thinking');
      const { data } = await api.post<MentorReply>('/api/mentor', {
        problemId,
        code,
        testResults,
        message: question.trim(),
        hintLevel: stillConfused ? Math.min(3, Math.max(1, hintLevel)) : hintLevel,
        stillConfused,
      });

      setReplies((prev) => [...prev, data]);
      setHintLevel(data.hintLevel);
      setRemainingToday(data.remainingToday);
      setQuestion('');
    } catch (err) {
      setError(formatError(err));
    } finally {
      inFlightRef.current = false;
      setLoadingStage('idle');
    }
  };

  const nextHintNum = Math.min(3, hintLevel + 1);

  return (
    <div className="fixed inset-0 z-50 lg:pointer-events-none" role="dialog" aria-modal="true" aria-label="AI DSA Mentor">
      <div
        className="absolute inset-0 bg-surface-app/60 lg:hidden"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className="pointer-events-auto absolute inset-x-0 bottom-0 max-h-[82vh] rounded-t-[16px] lg:rounded-none lg:inset-y-0 lg:left-auto lg:right-0 lg:max-h-none lg:w-[400px] bg-surface border-t lg:border-t-0 lg:border-l border-border shadow-dialog flex flex-col">
        {/* Header */}
        <div className="px-4 py-3 border-b border-border flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <MessageSquare className="w-4 h-4 text-accent-text shrink-0" strokeWidth={1.6} />
            <div className="min-w-0">
              <h2 className="text-[14px] font-semibold text-text truncate">DSA Mentor</h2>
              <p className="text-[12px] text-text-muted truncate">{problemTitle}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {remainingToday !== null && (
              <span className="text-[12px] text-text-muted tabular-nums">
                {remainingToday} left today
              </span>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close mentor panel"
              className="p-1.5 rounded-[8px] text-text-muted hover:text-text hover:bg-raised"
            >
              <X className="w-4 h-4" strokeWidth={1.5} />
            </button>
          </div>
        </div>

        {/* Privacy notice */}
        <div className="px-4 py-2 border-b border-border bg-raised text-[12px] text-text-muted shrink-0">
          Your code, test results, and question are sent to an AI service (no name or email).
        </div>

        {/* Hints feed */}
        <div className="flex-1 overflow-y-auto qc-scroll p-4 space-y-3">
          {replies.length === 0 && !busy && !error && (
            <div className="p-4 rounded-[12px] border border-border bg-surface-app text-[13px] text-text-muted space-y-1.5">
              <p className="text-text font-medium">Step-by-step hints, never full solutions.</p>
              <p>
                {language === 'Python'
                  ? 'Your Python code runs locally in your browser before the mentor checks the failing case.'
                  : 'Switch to Python for local browser test verification, or ask a conceptual question.'}
              </p>
            </div>
          )}

          {replies.map((r) => (
            <div key={r.interactionId} className="qc-card p-3.5 space-y-2.5 text-[13px]">
              <div className="flex items-center justify-between text-[12px]">
                <span className="font-medium text-accent-text">Hint {r.hintLevel} of 3</span>
              </div>
              {r.checked && (
                <div>
                  <div className="text-[12px] font-medium text-text-muted">What I checked</div>
                  <p className="text-text-secondary mt-0.5">{r.checked}</p>
                </div>
              )}
              {r.failing_case && (
                <div>
                  <div className="text-[12px] font-medium text-text-muted">Failing case</div>
                  <pre className="mt-1 p-2 rounded-[6px] bg-surface-app border border-border font-mono text-[12px] text-hard whitespace-pre-wrap break-words">
                    {r.failing_case}
                  </pre>
                </div>
              )}
              <div>
                <div className="text-[12px] font-medium text-text-muted">Hint</div>
                <p className="text-text mt-0.5 leading-relaxed">{r.hint}</p>
              </div>
              {r.next_step && (
                <div>
                  <div className="text-[12px] font-medium text-text-muted">Try this next</div>
                  <p className="text-text-secondary mt-0.5">{r.next_step}</p>
                </div>
              )}
            </div>
          ))}

          {busy && (
            <div role="status" className="p-3 rounded-[8px] border border-border bg-raised text-[13px] text-text-muted inline-flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-accent-text" strokeWidth={1.75} />
              {loadingStage === 'testing'
                ? 'Running sample tests in browser...'
                : 'Thinking through the next hint...'}
            </div>
          )}

          {error && (
            <div role="alert" className="p-3 rounded-[8px] border border-hard/40 bg-hard/10 text-[13px] text-hard">
              {error}
            </div>
          )}
        </div>

        {/* Footer controls */}
        <div className="p-4 border-t border-border bg-surface space-y-2.5 shrink-0">
          <textarea
            rows={2}
            maxLength={1000}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Optional: what feels stuck or what did you expect?"
            aria-label="Question for DSA Mentor"
            disabled={busy}
            className="qc-input w-full px-3 py-2 text-[13px] resize-none"
          />
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => requestHint(false)}
              className="qc-btn-primary flex-1 py-2 px-3 text-[13px] inline-flex items-center justify-center gap-1.5"
            >
              {busy ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={1.75} />
              ) : (
                <MessageSquare className="w-3.5 h-3.5" strokeWidth={1.6} />
              )}
              {hintLevel === 0 ? 'Get hint 1' : `Next hint (${nextHintNum}/3)`}
            </button>
            {replies.length > 0 && (
              <button
                type="button"
                disabled={busy}
                onClick={() => requestHint(true)}
                className="qc-btn-secondary py-2 px-3 text-[13px] inline-flex items-center gap-1.5 shrink-0"
              >
                <HelpCircle className="w-3.5 h-3.5" strokeWidth={1.6} />
                Still confused
              </button>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
}
