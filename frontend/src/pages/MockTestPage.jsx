import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Clock, Send } from 'lucide-react';
import api from '../api/client';
import Layout from '../components/Layout';
import PageHeader from '../components/PageHeader';
import { DifficultyBadge } from '../components/Badge';
import { QcSelect, SegmentedControl } from '../components/ui';
import { useNotifications } from '../context/NotificationContext';
import { formatMockScore, formatPatternName, formatShortDate, pluralize } from '../utils/format';

function formatClock(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  if (h > 0) return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export default function MockTestPage() {
  const { testId } = useParams();
  if (!testId) return <MockTestSetup />;
  return <MockTestRunner testId={testId} />;
}

function MockTestSetup() {
  const navigate = useNavigate();
  const { pushToast } = useNotifications();
  const [activeTest, setActiveTest] = useState(null);
  const [history, setHistory] = useState([]);
  const [topics, setTopics] = useState([]);

  const [title, setTitle] = useState('Placement coding mock');
  const [duration, setDuration] = useState(60);
  const [topicFilter, setTopicFilter] = useState('');
  const [problemCount, setProblemCount] = useState(2);
  const [starting, setStarting] = useState(false);

  useEffect(() => {
    Promise.all([api.get('/mock-test/active'), api.get('/mock-test/history'), api.get('/dsa/topics')])
      .then(([aRes, hRes, tRes]) => {
        setActiveTest(aRes.data || null);
        setHistory(Array.isArray(hRes.data) ? hRes.data : []);
        setTopics(Array.isArray(tRes.data) ? tRes.data : []);
      })
      .catch(() => {});
  }, []);

  const handleStart = async (e) => {
    e.preventDefault();
    setStarting(true);
    const mix =
      problemCount === 1
        ? '1 Medium'
        : problemCount === 2
        ? '1 Easy, 1 Medium'
        : '1 Easy, 1 Medium, 1 Hard';
    try {
      const { data } = await api.post('/mock-test/start', {
        title: title.trim() || 'Placement coding mock',
        duration_minutes: duration,
        topic_filter: topicFilter || null,
        difficulty_mix: mix,
        problem_count: problemCount,
      });
      navigate(`/mock-test/${data.id}`);
    } catch (err) {
      pushToast(err?.response?.data?.detail || 'Could not start mock test.', 'error');
    } finally {
      setStarting(false);
    }
  };

  const selectedTopicName = topicFilter
    ? topics.find((t) => t.slug === topicFilter)?.name || topicFilter
    : 'Mixed topics';

  return (
    <Layout>
      <div className="space-y-8">
        <PageHeader
          title="Mock tests"
          description="Timed assessments with no hints and a post-test pattern scorecard."
        />

        {activeTest && (
          <div className="qc-panel p-4 flex flex-wrap items-center justify-between gap-3 border-accent/40">
            <div className="text-[14px] text-text">
              In progress: <span className="font-medium">{activeTest.title}</span> ·{' '}
              <span className="font-mono text-text-muted">{formatClock(activeTest.remaining_seconds)} left</span>
            </div>
            <Link to={`/mock-test/${activeTest.id}`} className="qc-btn-primary px-3.5 py-1.5 text-[13px]">
              Resume test
            </Link>
          </div>
        )}

        <form onSubmit={handleStart} className="qc-panel p-6 space-y-5 max-w-2xl">
          <h2 className="text-[16px] font-semibold text-text">Configure test</h2>

          <div className="space-y-1">
            <label htmlFor="mock-title" className="block text-[13px] font-medium text-text">
              Title
            </label>
            <input
              id="mock-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="qc-input w-full px-3 py-2 text-[14px]"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <span className="block text-[13px] font-medium text-text">Duration</span>
              <SegmentedControl
                ariaLabel="Mock test duration"
                value={duration}
                onChange={setDuration}
                className="w-full"
                options={[
                  { value: 45, label: '45 min' },
                  { value: 60, label: '60 min' },
                  { value: 90, label: '90 min' },
                ]}
              />
            </div>

            <div className="space-y-1.5">
              <span className="block text-[13px] font-medium text-text">Questions</span>
              <SegmentedControl
                ariaLabel="Number of mock questions"
                value={problemCount}
                onChange={setProblemCount}
                className="w-full"
                options={[
                  { value: 1, label: '1 question' },
                  { value: 2, label: '2 questions' },
                  { value: 3, label: '3 questions' },
                ]}
              />
            </div>
          </div>

          <div className="space-y-1">
            <label htmlFor="mock-topic" className="block text-[13px] font-medium text-text">
              Topic focus
            </label>
            <QcSelect
              id="mock-topic"
              value={topicFilter}
              onValueChange={setTopicFilter}
              ariaLabel="Topic focus"
              className="w-full"
              options={[
                { value: '', label: 'Mixed topics' },
                ...topics.map((t) => ({ value: t.slug, label: t.name })),
              ]}
            />
          </div>

          <div className="pt-2 border-t border-border flex flex-wrap items-center justify-between gap-3">
            <span className="text-[13px] text-text-muted tabular-nums">
              {duration} min · {pluralize(problemCount, 'question')} · {selectedTopicName}
            </span>
            <button type="submit" disabled={starting} className="qc-btn-primary px-4 py-2 text-[13px]">
              {starting ? 'Starting...' : 'Start mock test'}
            </button>
          </div>
        </form>

        {/* History table */}
        <section className="space-y-3">
          <h2 className="text-[16px] font-semibold text-text">History</h2>
          {history.length === 0 ? (
            <p className="text-[13px] text-text-muted">No completed mock tests yet.</p>
          ) : (
            <div className="border border-border rounded-[8px] bg-surface overflow-x-auto qc-scroll">
              <table className="w-full text-left border-collapse min-w-[640px]">
                <thead className="bg-raised border-b border-border text-[12px] font-medium text-text-muted uppercase tracking-wide">
                  <tr>
                    <th className="py-2.5 px-4">Title</th>
                    <th className="py-2.5 px-3">Date</th>
                    <th className="py-2.5 px-3">Duration</th>
                    <th className="py-2.5 px-3">Score</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border text-[13px]">
                  {history.map((h) => {
                    const attemptedCount = h.attempted_count ?? (h.attempts ? h.attempts.length : h.score > 0 ? 1 : 0);
                    return (
                      <tr key={h.id} className="hover:bg-raised/60">
                        <td className="py-2.5 px-4 font-medium text-text">{h.title}</td>
                        <td className="py-2.5 px-3 text-text-muted tabular-nums">{formatShortDate(h.started_at)}</td>
                        <td className="py-2.5 px-3 text-text-muted tabular-nums">{h.duration_minutes} min</td>
                        <td className="py-2.5 px-3 text-text tabular-nums">
                          {formatMockScore(h.score, h.total_possible_score, h.status, attemptedCount)}
                        </td>
                        <td className="py-2.5 px-3 text-text-muted capitalize">{(h.status || '').replace('_', ' ')}</td>
                        <td className="py-2.5 px-4 text-right">
                          <Link to={`/mock-test/${h.id}`} className="text-accent-text hover:underline font-medium">
                            {h.status === 'in_progress' ? 'Resume' : 'Scorecard'}
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </Layout>
  );
}

function MockTestRunner({ testId }) {
  const { pushToast } = useNotifications();
  const [test, setTest] = useState(null);
  const [activeIdx, setActiveIdx] = useState(0);
  const [language, setLanguage] = useState('Python');
  const [code, setCode] = useState('');
  const [remaining, setRemaining] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  const loadTest = () => {
    api
      .get(`/mock-test/${testId}`)
      .then(({ data }) => {
        setTest(data);
        setRemaining(data.remaining_seconds || 0);
        const prob = data.problems?.[activeIdx];
        if (prob && !code) {
          setCode(prob.starter_code?.[language] || '');
        }
      })
      .catch(() => {});
  };

  useEffect(() => {
    loadTest();
  }, [testId]);

  useEffect(() => {
    if (!test || test.status !== 'in_progress') return undefined;
    const id = setInterval(() => setRemaining((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(id);
  }, [test]);

  const handleSubmitProblem = async () => {
    const prob = test?.problems?.[activeIdx];
    if (!prob) return;
    setSubmitting(true);
    try {
      await api.post(`/mock-test/${testId}/submit-problem`, {
        problem_id: prob.id,
        language,
        code,
        time_spent_seconds: 60,
      });
      pushToast('Attempt recorded.', 'success');
      loadTest();
    } catch (err) {
      pushToast(err?.response?.data?.detail || 'Could not submit problem.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleFinish = async () => {
    try {
      const { data } = await api.post(`/mock-test/${testId}/finish`);
      setTest(data);
    } catch (err) {
      pushToast(err?.response?.data?.detail || 'Could not finish test.', 'error');
    }
  };

  if (!test) {
    return (
      <Layout>
        <div className="qc-skeleton h-64 w-full" />
      </Layout>
    );
  }

  if (test.status !== 'in_progress') {
    const attempted = (test.attempts || []).length;
    return (
      <Layout>
        <div className="space-y-6 max-w-3xl">
          <PageHeader
            title={`${test.title} scorecard`}
            description={formatMockScore(test.score, test.total_possible_score, test.status, attempted)}
            actions={
              <Link to="/mock" className="qc-btn-secondary px-3.5 py-1.5 text-[13px]">
                Back to mock tests
              </Link>
            }
          />
          <div className="border border-border rounded-[8px] bg-surface overflow-hidden divide-y divide-border">
            {(test.problems || []).map((p) => {
              const attempt = (test.attempts || []).find((a) => a.problem_id === p.id);
              return (
                <div key={p.id} className="p-4 flex items-center justify-between gap-4 text-[13px]">
                  <div>
                    <div className="font-medium text-text">{p.title}</div>
                    <div className="text-[12px] text-text-muted">{formatPatternName(p.pattern_name)}</div>
                  </div>
                  <div className="text-right tabular-nums">
                    <div className={attempt?.verdict === 'Accepted' ? 'text-easy font-medium' : 'text-text-muted'}>
                      {attempt ? attempt.verdict : 'Not attempted'}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </Layout>
    );
  }

  const activeProblem = test.problems?.[activeIdx];

  return (
    <Layout>
      <div className="space-y-5">
        <PageHeader
          title={test.title}
          description="No hints mode."
          actions={
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 font-mono text-[13px] px-2.5 py-1 border border-border rounded-[6px] text-text">
                <Clock className="w-3.5 h-3.5 text-text-muted" strokeWidth={1.5} />
                {formatClock(remaining)}
              </span>
              <button type="button" onClick={handleFinish} className="qc-btn-secondary px-3 py-1.5 text-[13px]">
                Finish test
              </button>
            </div>
          }
        />

        <div className="flex items-center gap-1 border-b border-border overflow-x-auto">
          {(test.problems || []).map((p, idx) => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                setActiveIdx(idx);
                setCode(p.starter_code?.[language] || '');
              }}
              className={`px-3 py-2 text-[13px] border-b-2 whitespace-nowrap ${
                activeIdx === idx ? 'border-accent text-text font-medium' : 'border-transparent text-text-muted'
              }`}
            >
              Q{idx + 1}. {p.title}
            </button>
          ))}
        </div>

        {activeProblem && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-5 qc-panel p-5 space-y-3 text-[14px]">
              <div className="flex items-center gap-2">
                <DifficultyBadge difficulty={activeProblem.difficulty} />
              </div>
              <p className="text-text leading-relaxed whitespace-pre-line">
                {(activeProblem.statement || '').replace(/\*\*/g, '').replace(/`/g, '')}
              </p>
            </div>
            <div className="lg:col-span-7 qc-panel p-4 space-y-3">
              <div className="flex items-center justify-between">
                <select value={language} onChange={(e) => setLanguage(e.target.value)} className="qc-input px-2.5 py-1 text-[13px]">
                  <option value="Python">Python</option>
                  <option value="C++">C++</option>
                  <option value="Java">Java</option>
                </select>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleSubmitProblem}
                  className="qc-btn-primary px-3.5 py-1.5 text-[13px] inline-flex items-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5" />
                  {submitting ? 'Submitting...' : 'Submit solution'}
                </button>
              </div>
              <textarea
                rows={16}
                spellCheck={false}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="qc-input w-full p-3 font-mono text-[13px]"
              />
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}
