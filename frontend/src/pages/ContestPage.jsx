import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Clock, Play, Send, Wifi, WifiOff } from 'lucide-react';
import api, { getStoredToken } from '../api/client';
import Layout from '../components/Layout';
import PageHeader from '../components/PageHeader';
import { DifficultyBadge } from '../components/Badge';
import { QcCheckbox, SegmentedControl } from '../components/ui';
import { useNotifications } from '../context/NotificationContext';
import { pluralize } from '../utils/format';

function formatClock(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds || 0));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function ContestPage() {
  const { roomCode } = useParams();
  if (!roomCode) return <ContestLobby />;
  return <ContestArena roomCode={roomCode.toUpperCase()} />;
}

function ContestLobby() {
  const navigate = useNavigate();
  const { pushToast } = useNotifications();
  const [contests, setContests] = useState([]);
  const [problems, setProblems] = useState([]);
  const [title, setTitle] = useState('Weekly practice round');
  const [duration, setDuration] = useState(45);
  const [selectedIds, setSelectedIds] = useState([]);
  const [joinCode, setJoinCode] = useState('');
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    Promise.all([api.get('/contest/list'), api.get('/dsa/problems')])
      .then(([cRes, pRes]) => {
        setContests(Array.isArray(cRes.data) ? cRes.data : []);
        const probs = Array.isArray(pRes.data) ? pRes.data : [];
        setProblems(probs);
        setSelectedIds(probs.slice(0, 2).map((p) => p.id));
      })
      .catch(() => {});
  }, []);

  const toggleProblem = (pid) => {
    setSelectedIds((prev) => {
      if (prev.includes(pid)) return prev.filter((id) => id !== pid);
      if (prev.length >= 3) {
        pushToast('Select up to 3 problems per contest.', 'info');
        return prev;
      }
      return [...prev, pid];
    });
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (selectedIds.length === 0) {
      pushToast('Select at least 1 problem.', 'error');
      return;
    }
    setCreating(true);
    try {
      const { data } = await api.post('/contest/create', {
        title: title.trim() || 'Practice contest',
        duration_minutes: duration,
        problem_ids: selectedIds,
      });
      navigate(`/contest/${data.room_code}`);
    } catch (err) {
      pushToast(err?.response?.data?.detail || 'Could not create contest.', 'error');
    } finally {
      setCreating(false);
    }
  };

  const handleJoin = async (e) => {
    e.preventDefault();
    const code = joinCode.trim().toUpperCase();
    if (!code) return;
    try {
      await api.post(`/contest/join/${code}`);
      navigate(`/contest/${code}`);
    } catch (err) {
      pushToast(err?.response?.data?.detail || 'Could not join contest.', 'error');
    }
  };

  return (
    <Layout>
      <div className="space-y-8">
        <PageHeader
          title="Timed contests"
          description="Fixed-clock rounds with live standings and ICPC-style penalty scoring."
          actions={
            <form onSubmit={handleJoin} className="flex gap-1.5">
              <input
                type="text"
                maxLength={8}
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="Contest code"
                aria-label="Join contest by code"
                className="qc-input px-2.5 py-1.5 w-32 font-mono text-[13px] uppercase"
              />
              <button type="submit" className="qc-btn-secondary px-3 py-1.5 text-[13px]">
                Join
              </button>
            </form>
          }
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left: Create contest form */}
          <form onSubmit={handleCreate} className="lg:col-span-7 qc-panel p-5 space-y-5">
            <h2 className="text-[16px] font-semibold text-text">Create contest</h2>

            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label htmlFor="contest-title" className="block text-[13px] font-medium text-text">
                  Title
                </label>
                <input
                  id="contest-title"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="qc-input w-full px-3 py-2 text-[14px]"
                />
              </div>

              <div className="space-y-1">
                <span className="block text-[13px] font-medium text-text">Duration</span>
                <SegmentedControl
                  ariaLabel="Contest duration"
                  value={duration}
                  onChange={setDuration}
                  className="w-full"
                  options={[
                    { value: 30, label: '30m' },
                    { value: 45, label: '45m' },
                    { value: 60, label: '60m' },
                    { value: 90, label: '90m' },
                  ]}
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-[13px]">
                <span className="font-medium text-text">Problems (max 3)</span>
                <span className="text-text-muted tabular-nums">
                  {pluralize(selectedIds.length, 'problem')} selected
                </span>
              </div>
              <div className="border border-border rounded-[6px] overflow-hidden max-h-64 overflow-y-auto qc-scroll">
                <table className="w-full text-left border-collapse text-[13px]">
                  <thead className="sticky top-0 bg-raised border-b border-border text-[12px] text-text-muted">
                    <tr>
                      <th className="py-2 px-3 w-10">Pick</th>
                      <th className="py-2 px-2">Title</th>
                      <th className="py-2 px-3 text-right">Difficulty</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {problems.map((p) => {
                      const checked = selectedIds.includes(p.id);
                      return (
                        <tr key={p.id} className={checked ? 'bg-raised/70' : 'hover:bg-raised/40'}>
                          <td className="py-2 px-3">
                            <QcCheckbox
                              checked={checked}
                              onCheckedChange={() => toggleProblem(p.id)}
                              ariaLabel={`Select ${p.title}`}
                            />
                          </td>
                          <td className="py-2 px-2 text-text">{p.title}</td>
                          <td className="py-2 px-3 text-right">
                            <DifficultyBadge difficulty={p.difficulty} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            <button type="submit" disabled={creating} className="qc-btn-primary px-4 py-2 text-[13px]">
              {creating ? 'Creating...' : 'Create contest'}
            </button>
          </form>

          {/* Right: Recent & upcoming contests */}
          <section className="lg:col-span-5 space-y-3">
            <h2 className="text-[16px] font-semibold text-text">Recent and upcoming</h2>
            {contests.length === 0 ? (
              <div className="qc-panel p-6 text-[13px] text-text-muted">
                No contests yet. Create one to share a code with peers.
              </div>
            ) : (
              <div className="divide-y divide-border border-y border-border">
                {contests.map((c) => (
                  <div key={c.id} className="py-3.5 flex items-center justify-between gap-3">
                    <div className="min-w-0 space-y-0.5">
                      <div className="text-[14px] font-medium text-text truncate">{c.title}</div>
                      <div className="text-[12px] text-text-muted tabular-nums">
                        <span className="font-mono">{c.room_code}</span> · {pluralize(c.problem_count, 'problem')} · {pluralize(c.participant_count, 'participant')} · {c.status}
                      </div>
                    </div>
                    <Link to={`/contest/${c.room_code}`} className="text-[13px] font-medium text-accent-text hover:underline shrink-0">
                      {c.is_participant || c.status === 'ended' ? 'Open' : 'Join'}
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </Layout>
  );
}

function ContestArena({ roomCode }) {
  const { pushToast } = useNotifications();
  const [contest, setContest] = useState(null);
  const [review, setReview] = useState(null);
  const [activeIdx, setActiveIdx] = useState(0);
  const [language, setLanguage] = useState('Python');
  const [code, setCode] = useState('');
  const [remaining, setRemaining] = useState(0);
  const [wsConnected, setWsConnected] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [lastVerdict, setLastVerdict] = useState(null);
  const wsRef = useRef(null);

  const loadContest = useCallback(() => {
    api
      .get(`/contest/${roomCode}`)
      .then(({ data }) => {
        setContest(data);
        setRemaining(data.remaining_seconds || 0);
        const firstProb = data.problems?.[activeIdx];
        if (firstProb && !code) {
          setCode(firstProb.starter_code?.[language] || '');
        }
        if (data.status === 'ended') {
          api.get(`/contest/${roomCode}/review`).then(({ data: r }) => setReview(r)).catch(() => {});
        }
      })
      .catch(() => {});
  }, [roomCode, activeIdx, language, code]);

  useEffect(() => {
    loadContest();
    const token = getStoredToken();
    if (!token) return undefined;
    const protocol = window.location.protocol === 'https:' ? 'wss' : 'ws';
    const ws = new WebSocket(`${protocol}://${window.location.host}/ws/contest/${roomCode}?token=${encodeURIComponent(token)}`);
    wsRef.current = ws;
    ws.onopen = () => setWsConnected(true);
    ws.onclose = () => setWsConnected(false);
    ws.onmessage = () => loadContest();
    return () => ws.close();
  }, [roomCode]);

  useEffect(() => {
    if (!contest || contest.status !== 'live') return undefined;
    const id = setInterval(() => setRemaining((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(id);
  }, [contest]);

  const handleStart = async () => {
    try {
      const { data } = await api.post(`/contest/${roomCode}/start`);
      setContest(data);
      setRemaining(data.remaining_seconds || 0);
    } catch (err) {
      pushToast(err?.response?.data?.detail || 'Could not start contest.', 'error');
    }
  };

  const handleEnd = async () => {
    try {
      const { data } = await api.post(`/contest/${roomCode}/end`);
      setContest(data);
      const { data: r } = await api.get(`/contest/${roomCode}/review`);
      setReview(r);
    } catch (err) {
      pushToast(err?.response?.data?.detail || 'Could not end contest.', 'error');
    }
  };

  const handleSubmit = async () => {
    const prob = contest?.problems?.[activeIdx];
    if (!prob) return;
    setSubmitting(true);
    try {
      const { data } = await api.post(`/contest/${roomCode}/submit`, {
        problem_id: prob.id,
        language,
        code,
      });
      setLastVerdict(data);
      loadContest();
    } catch (err) {
      pushToast(err?.response?.data?.detail || 'Submission failed.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (!contest) {
    return (
      <Layout>
        <div className="qc-skeleton h-64 w-full" />
      </Layout>
    );
  }

  const activeProblem = contest.problems?.[activeIdx];

  return (
    <Layout>
      <div className="space-y-6">
        <PageHeader
          title={contest.title}
          description={`Code ${roomCode} · ${pluralize(contest.participants?.length || 0, 'participant')} · ${contest.status}`}
          actions={
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 font-mono text-[13px] px-2.5 py-1 border border-border rounded-[6px] text-text">
                <Clock className="w-3.5 h-3.5 text-text-muted" strokeWidth={1.5} />
                {formatClock(remaining)}
              </span>
              <span className="text-[12px] text-text-muted inline-flex items-center gap-1">
                {wsConnected ? <Wifi className="w-3.5 h-3.5 text-easy" /> : <WifiOff className="w-3.5 h-3.5 text-hard" />}
              </span>
              {contest.status === 'waiting' && contest.is_host && (
                <button type="button" onClick={handleStart} className="qc-btn-primary px-3 py-1.5 text-[13px] inline-flex items-center gap-1">
                  <Play className="w-3.5 h-3.5" /> Start
                </button>
              )}
              {contest.status === 'live' && contest.is_host && (
                <button type="button" onClick={handleEnd} className="qc-btn-secondary px-3 py-1.5 text-[13px]">
                  End contest
                </button>
              )}
            </div>
          }
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 space-y-4">
            <div className="flex items-center gap-1 border-b border-border overflow-x-auto">
              {(contest.problems || []).map((p, idx) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setActiveIdx(idx);
                    setCode(p.starter_code?.[language] || '');
                    setLastVerdict(null);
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
              <div className="qc-panel p-5 space-y-4">
                <p className="text-[14px] text-text leading-relaxed whitespace-pre-line">
                  {(activeProblem.statement || '').replace(/\*\*/g, '').replace(/`/g, '')}
                </p>
                <div className="flex items-center justify-between gap-2">
                  <select value={language} onChange={(e) => setLanguage(e.target.value)} className="qc-input px-2.5 py-1 text-[13px]">
                    <option value="Python">Python</option>
                    <option value="C++">C++</option>
                    <option value="Java">Java</option>
                  </select>
                  <button
                    type="button"
                    disabled={submitting || contest.status !== 'live'}
                    onClick={handleSubmit}
                    className="qc-btn-primary px-3.5 py-1.5 text-[13px] inline-flex items-center gap-1.5"
                  >
                    <Send className="w-3.5 h-3.5" />
                    {submitting ? 'Submitting...' : 'Submit'}
                  </button>
                </div>
                <textarea
                  rows={12}
                  spellCheck={false}
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  className="qc-input w-full p-3 font-mono text-[13px]"
                />
                {lastVerdict && (
                  <div className={`text-[13px] font-medium ${lastVerdict.verdict === 'AC' || lastVerdict.verdict === 'Accepted' ? 'text-easy' : 'text-hard'}`}>
                    Verdict: {lastVerdict.verdict} ({lastVerdict.passed_tests}/{lastVerdict.total_tests})
                  </div>
                )}
              </div>
            )}

            {review && (
              <div className="qc-panel p-5 space-y-3">
                <h2 className="text-[15px] font-semibold text-text">Post-contest review</h2>
                <p className="text-[13px] text-text-muted">Submissions are now unlocked for comparison.</p>
              </div>
            )}
          </div>

          {/* Standings */}
          <aside className="lg:col-span-4 qc-panel p-4 space-y-3">
            <h2 className="text-[14px] font-semibold text-text">Standings</h2>
            <table className="w-full text-left text-[13px]">
              <thead className="border-b border-border text-[12px] text-text-muted">
                <tr>
                  <th className="py-1.5">#</th>
                  <th className="py-1.5">User</th>
                  <th className="py-1.5 text-right">Solved</th>
                  <th className="py-1.5 text-right">Penalty</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border tabular-nums">
                {(contest.participants || []).map((pt, i) => (
                  <tr key={pt.user_id}>
                    <td className="py-2 text-text-muted">{i + 1}</td>
                    <td className="py-2 font-medium text-text">{pt.username}</td>
                    <td className="py-2 text-right text-text">{pt.solved_count}</td>
                    <td className="py-2 text-right text-text-muted">{pt.total_penalty_minutes}m</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </aside>
        </div>
      </div>
    </Layout>
  );
}
