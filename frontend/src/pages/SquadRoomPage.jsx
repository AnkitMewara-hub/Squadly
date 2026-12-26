import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Check, Copy, Lock, Search, Send, Unlock, Wifi, WifiOff } from 'lucide-react';
import api, { getStoredToken } from '../api/client';
import Layout from '../components/Layout';
import PageHeader from '../components/PageHeader';
import Avatar from '../components/Avatar';
import { DifficultyBadge, StatusPill } from '../components/Badge';
import { QcSelect, SegmentedControl } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useProgress } from '../context/ProgressContext';
import { useNotifications } from '../context/NotificationContext';
import { formatPatternName, pluralize } from '../utils/format';

export default function SquadRoomPage() {
  const { roomCode } = useParams();
  if (!roomCode) return <SquadLobby />;
  return <ActiveSquadRoom roomCode={roomCode.toUpperCase()} />;
}

function SquadLobby() {
  const navigate = useNavigate();
  const { rooms, problems, refreshProgress } = useProgress();
  const { pushToast } = useNotifications();

  const [joinCode, setJoinCode] = useState('');
  const [creating, setCreating] = useState(false);
  const [patternFilter, setPatternFilter] = useState('all');
  const [pickerSlug, setPickerSlug] = useState('pair-sum-sorted');
  const [roomSearch, setRoomSearch] = useState('');
  const [roomDiff, setRoomDiff] = useState('all');

  // Compact Auto-pair state
  const [pairSize, setPairSize] = useState(2); // 2 | 4
  const [pairProblem, setPairProblem] = useState('pair-sum-sorted');
  const [pairing, setPairing] = useState(false);
  const [queueStatus, setQueueStatus] = useState(null);

  useEffect(() => {
    if (problems.length > 0 && !problems.some((p) => p.slug === pickerSlug)) {
      setPickerSlug(problems[0].slug);
      setPairProblem(problems[0].slug);
    }
  }, [problems, pickerSlug]);

  useEffect(() => {
    api
      .get('/match/queue/status')
      .then(({ data }) => setQueueStatus(data))
      .catch(() => {});
  }, []);

  const patterns = useMemo(() => {
    const map = new Map();
    for (const p of problems) {
      if (!map.has(p.pattern_slug)) map.set(p.pattern_slug, formatPatternName(p.pattern_name));
    }
    return Array.from(map.entries());
  }, [problems]);

  const pickerList = useMemo(
    () =>
      problems.filter((p) => patternFilter === 'all' || p.pattern_slug === patternFilter).slice(0, 8),
    [problems, patternFilter]
  );

  const filteredRooms = useMemo(() => {
    const q = roomSearch.trim().toLowerCase();
    return rooms.filter((r) => {
      if (roomDiff !== 'all' && r.difficulty !== roomDiff) return false;
      if (q) {
        const hit =
          (r.room_code || '').toLowerCase().includes(q) ||
          (r.problem_title || '').toLowerCase().includes(q) ||
          formatPatternName(r.pattern_name).toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [rooms, roomSearch, roomDiff]);

  const handleCreateRoom = async (slug = pickerSlug) => {
    setCreating(true);
    try {
      const { data } = await api.post('/squad/rooms', { problem_slug: slug });
      await refreshProgress();
      navigate(`/squad/${data.room_code}`);
    } catch (err) {
      pushToast(err?.response?.data?.detail || 'Could not create room.', 'error');
    } finally {
      setCreating(false);
    }
  };

  const handleJoinCode = async (e) => {
    e.preventDefault();
    const code = joinCode.trim().toUpperCase();
    if (!code) return;
    try {
      const { data } = await api.post(`/squad/rooms/${code}/join`);
      if (data.joined) navigate(`/squad/${code}`);
      else {
        setJoinCode('');
        pushToast(data.message || `Approval request sent to host of ${code}.`, 'info');
      }
    } catch (err) {
      pushToast(err?.response?.data?.detail || 'Room not found or full.', 'error');
    }
  };

  const inQueue = queueStatus?.status === 'searching';

  const handleAutoPair = async () => {
    setPairing(true);
    try {
      if (inQueue) {
        await api.post('/match/queue/leave');
        setQueueStatus({ status: 'idle' });
        pushToast('Left matchmaking queue.', 'info');
      } else {
        const { data } = await api.post('/match/queue/join', {
          mode: pairSize === 2 ? 'duo' : 'squad',
          problem_slug: pairProblem,
        });
        if (data.status === 'matched' && data.matched_room_code) {
          navigate(`/squad/${data.matched_room_code}`);
        } else {
          setQueueStatus(data);
          pushToast(data.message || 'Searching for peers with compatible language.', 'info');
        }
      }
    } catch (err) {
      pushToast(err?.response?.data?.detail || 'Matchmaking unavailable.', 'error');
    } finally {
      setPairing(false);
    }
  };

  return (
    <Layout>
      <div className="space-y-8">
        <PageHeader
          title="Squad rooms"
          description="Gather up to four peers, lock approaches independently, then compare solutions."
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <form onSubmit={handleJoinCode} className="flex gap-1.5">
                <input
                  type="text"
                  maxLength={8}
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="Room code"
                  aria-label="Join with room code"
                  className="qc-input px-2.5 py-1.5 w-32 font-mono text-[13px] uppercase"
                />
                <button type="submit" className="qc-btn-secondary px-3 py-1.5 text-[13px]">
                  Join
                </button>
              </form>
              <button
                type="button"
                disabled={creating}
                onClick={() => handleCreateRoom(pickerSlug)}
                className="qc-btn-primary px-3.5 py-1.5 text-[13px]"
              >
                {creating ? 'Creating...' : 'Create room'}
              </button>
            </div>
          }
        />

        {/* Quiet inline 3-step explanation */}
        <div className="flex flex-wrap items-center gap-3 text-[13px] text-text-muted">
          <span>1. Gather</span>
          <span aria-hidden="true" className="text-border-strong">→</span>
          <span>2. Lock approach</span>
          <span aria-hidden="true" className="text-border-strong">→</span>
          <span>3. Review</span>
        </div>

        {/* Picker + Auto-pair */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Start from a problem */}
          <section className="lg:col-span-8 qc-panel p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-[15px] font-semibold text-text">Start from a problem</h2>
              <QcSelect
                value={patternFilter}
                onValueChange={setPatternFilter}
                ariaLabel="Filter picker by pattern"
                options={[
                  { value: 'all', label: 'All patterns' },
                  ...patterns.map(([slug, label]) => ({ value: slug, label })),
                ]}
              />
            </div>

            <div className="divide-y divide-border border-y border-border max-h-64 overflow-y-auto qc-scroll">
              {pickerList.map((p) => (
                <div key={p.slug} className="py-2.5 px-1 flex items-center justify-between gap-3 text-[13px]">
                  <div className="min-w-0 flex items-center gap-3">
                    <span className="font-medium text-text truncate">{p.title}</span>
                    <span className="hidden sm:inline text-text-muted text-[12px]">
                      {formatPatternName(p.pattern_name)}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <DifficultyBadge difficulty={p.difficulty} />
                    <button
                      type="button"
                      disabled={creating}
                      onClick={() => handleCreateRoom(p.slug)}
                      className="text-accent-text hover:underline font-medium"
                    >
                      Start
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Compact Auto-pair */}
          <section className="lg:col-span-4 qc-panel p-5 space-y-4">
            <h2 className="text-[15px] font-semibold text-text">Auto-pair</h2>
            <SegmentedControl
              ariaLabel="Auto-pair size"
              value={pairSize}
              onChange={setPairSize}
              className="w-full"
              options={[
                { value: 2, label: 'Duo' },
                { value: 4, label: 'Quad' },
              ]}
            />
            <div className="space-y-1">
              <label htmlFor="autopair-problem" className="block text-[12px] text-text-muted">
                Problem
              </label>
              <QcSelect
                id="autopair-problem"
                value={pairProblem}
                onValueChange={setPairProblem}
                ariaLabel="Problem for auto-pair"
                className="w-full"
                options={problems.slice(0, 20).map((p) => ({ value: p.slug, label: p.title }))}
              />
            </div>
            <button
              type="button"
              disabled={pairing}
              onClick={handleAutoPair}
              className={inQueue ? 'qc-btn-secondary w-full py-2 text-[13px]' : 'qc-btn-primary w-full py-2 text-[13px]'}
            >
              {inQueue ? 'Leave queue' : pairing ? 'Matching...' : `Find ${pairSize === 2 ? 'partner' : 'squad'}`}
            </button>
          </section>
        </div>

        {/* Open rooms table-like list */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-[16px] font-semibold text-text">
              Open rooms ({pluralize(filteredRooms.length, 'room')})
            </h2>
            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-text-subtle absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" strokeWidth={1.5} />
                <input
                  type="text"
                  value={roomSearch}
                  onChange={(e) => setRoomSearch(e.target.value)}
                  placeholder="Search rooms"
                  aria-label="Search rooms"
                  className="qc-input pl-8 pr-3 py-1.5 text-[13px] w-44"
                />
              </div>
              <QcSelect
                value={roomDiff}
                onValueChange={setRoomDiff}
                ariaLabel="Filter rooms by difficulty"
                options={[
                  { value: 'all', label: 'All difficulties' },
                  { value: 'Easy', label: 'Easy' },
                  { value: 'Medium', label: 'Medium' },
                  { value: 'Hard', label: 'Hard' },
                ]}
              />
            </div>
          </div>

          <div className="border border-border rounded-[8px] bg-surface overflow-x-auto qc-scroll">
            <table className="w-full text-left border-collapse min-w-[720px]">
              <thead className="bg-raised border-b border-border text-[12px] font-medium text-text-muted uppercase tracking-wide">
                <tr>
                  <th className="py-2.5 px-4">Code</th>
                  <th className="py-2.5 px-3">Problem</th>
                  <th className="py-2.5 px-3">Pattern</th>
                  <th className="py-2.5 px-3">Difficulty</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3">Seats</th>
                  <th className="py-2.5 px-3">Host</th>
                  <th className="py-2.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border text-[13px]">
                {filteredRooms.map((r) => (
                  <tr key={r.id} className="hover:bg-raised/60">
                    <td className="py-2.5 px-4 font-mono text-[12px] text-text">{r.room_code}</td>
                    <td className="py-2.5 px-3 font-medium text-text">{r.problem_title}</td>
                    <td className="py-2.5 px-3 text-text-muted">{formatPatternName(r.pattern_name)}</td>
                    <td className="py-2.5 px-3"><DifficultyBadge difficulty={r.difficulty} /></td>
                    <td className="py-2.5 px-3 text-text-muted">
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            r.status === 'active' ? 'bg-easy' : 'bg-accent'
                          }`}
                          aria-hidden="true"
                        />
                        {r.status === 'active' ? 'Active' : 'Lobby'}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-text-muted tabular-nums">
                      <div className="flex items-center gap-2">
                        <div className="flex -space-x-1.5">
                          {(r.members || []).slice(0, 4).map((m) => (
                            <Avatar key={m.user_id || m.username} user={m} size="xs" />
                          ))}
                        </div>
                        <span>{r.member_count}/{r.max_members}</span>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-text-muted">{r.host_username || '—'}</td>
                    <td className="py-2.5 px-4 text-right">
                      <Link to={`/squad/${r.room_code}`} className="text-accent-text hover:underline font-medium">
                        {r.member_count >= r.max_members ? 'View' : 'Join'}
                      </Link>
                    </td>
                  </tr>
                ))}
                {filteredRooms.length === 0 && (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-[13px] text-text-muted">
                      No open rooms found. Create one above to begin a session.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </Layout>
  );
}

function ActiveSquadRoom({ roomCode }) {
  const { user } = useAuth();
  const { pushToast } = useNotifications();
  const [room, setRoom] = useState(null);
  const [approach, setApproach] = useState('');
  const [complexity, setComplexity] = useState('O(n) time, O(1) space');
  const [chatText, setChatText] = useState('');
  const [startKeyInput, setStartKeyInput] = useState('');
  const [wsConnected, setWsConnected] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const wsRef = useRef(null);

  const loadRoom = useCallback(async () => {
    try {
      const { data } = await api.get(`/squad/rooms/${roomCode}`);
      setRoom(data);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Room not found.');
    }
  }, [roomCode]);

  useEffect(() => {
    loadRoom();
    const token = getStoredToken();
    if (!token) return undefined;
    const protocol = window.location.protocol === 'https:' ? 'wss' : 'ws';
    const ws = new WebSocket(`${protocol}://${window.location.host}/ws/squad/${roomCode}?token=${encodeURIComponent(token)}`);
    wsRef.current = ws;
    ws.onopen = () => setWsConnected(true);
    ws.onclose = () => setWsConnected(false);
    ws.onmessage = () => loadRoom();
    return () => ws.close();
  }, [roomCode, loadRoom]);

  const handleLockApproach = async (e) => {
    e.preventDefault();
    if (!approach.trim()) return;
    try {
      const { data } = await api.post(`/squad/rooms/${roomCode}/approach`, {
        approach_text: approach.trim(),
        complexity_claim: complexity,
      });
      setRoom(data);
      pushToast('Approach locked.', 'success');
    } catch (err) {
      pushToast(err?.response?.data?.detail || 'Could not submit approach.', 'error');
    }
  };

  const handleSendChat = async (e) => {
    e.preventDefault();
    if (!chatText.trim()) return;
    try {
      await api.post(`/squad/rooms/${roomCode}/messages`, {
        content: chatText.trim(),
        message_type: 'chat',
      });
      setChatText('');
      loadRoom();
    } catch (err) {
      pushToast(err?.response?.data?.detail || 'Could not send message.', 'error');
    }
  };

  const handleStartWithKey = async (e) => {
    e.preventDefault();
    try {
      await api.post(`/squad/rooms/${roomCode}/start`, {
        start_key: startKeyInput.trim().toUpperCase(),
      });
      loadRoom();
      pushToast('Session started.', 'success');
    } catch (err) {
      pushToast(err?.response?.data?.detail || 'Invalid start key.', 'error');
    }
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/squad/${roomCode}`);
      setCopied(true);
      pushToast('Invite link copied.', 'success');
      setTimeout(() => setCopied(false), 1500);
    } catch {}
  };

  if (error && !room) {
    return (
      <Layout>
        <div className="qc-panel p-8 text-center space-y-3">
          <p className="text-hard text-[14px]">{error}</p>
          <Link to="/squad" className="text-accent-text text-[13px] hover:underline">
            Back to squad rooms
          </Link>
        </div>
      </Layout>
    );
  }

  if (!room) {
    return (
      <Layout>
        <div className="qc-skeleton h-64 w-full" />
      </Layout>
    );
  }

  const members = room.members || [];
  const allLocked = members.length > 0 && members.every((m) => m.approach_submitted);
  const myMember = members.find((m) => m.user_id === user?.id);

  return (
    <Layout>
      <div className="space-y-6">
        <PageHeader
          title={room.problem_title || `Room ${roomCode}`}
          description={`Code ${roomCode} · ${pluralize(members.length, 'participant')} · ${allLocked ? 'Approaches revealed' : 'Blind lock active'}`}
          actions={
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-[12px] text-text-muted px-2">
                {wsConnected ? <Wifi className="w-3.5 h-3.5 text-easy" /> : <WifiOff className="w-3.5 h-3.5 text-hard" />}
                {wsConnected ? 'Live' : 'Offline'}
              </span>
              <button type="button" onClick={copyLink} className="qc-btn-secondary px-3 py-1.5 text-[13px] inline-flex items-center gap-1.5">
                {copied ? <Check className="w-3.5 h-3.5 text-easy" /> : <Copy className="w-3.5 h-3.5" />}
                Copy link
              </button>
              <Link to={`/problem/${room.problem_slug || 'pair-sum-sorted'}`} className="qc-btn-primary px-3 py-1.5 text-[13px]">
                Open workspace
              </Link>
            </div>
          }
        />

        {/* Participants list */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {members.map((m) => (
            <div key={m.user_id} className="qc-panel p-3.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <Avatar user={m} size="sm" rounded="rounded-full" />
                <div className="min-w-0">
                  <div className="text-[13px] font-medium text-text truncate">{m.name || m.username}</div>
                  <div className="text-[12px] text-text-muted truncate">@{m.username}</div>
                </div>
              </div>
              <StatusPill status={m.approach_submitted ? (allLocked ? 'revealed' : 'ready') : 'solving'} />
            </div>
          ))}
        </section>

        {/* Blind lock / Reveal comparison + Discussion */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <section className="lg:col-span-7 space-y-4">
            <div className="qc-panel p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-[15px] font-semibold text-text inline-flex items-center gap-2">
                  {allLocked ? <Unlock className="w-4 h-4 text-easy" /> : <Lock className="w-4 h-4 text-text-muted" />}
                  {allLocked ? 'Approach comparison' : 'Lock your approach'}
                </h2>
                <span className="text-[12px] text-text-muted tabular-nums">
                  {members.filter((m) => m.approach_submitted).length}/{members.length} locked
                </span>
              </div>

              {!myMember?.approach_submitted ? (
                <form onSubmit={handleLockApproach} className="space-y-3">
                  <textarea
                    rows={4}
                    required
                    value={approach}
                    onChange={(e) => setApproach(e.target.value)}
                    placeholder="Outline your approach, edge cases, and why it works before viewing peers..."
                    className="qc-input w-full p-3 text-[13px]"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <input
                      type="text"
                      value={complexity}
                      onChange={(e) => setComplexity(e.target.value)}
                      className="qc-input px-3 py-1.5 font-mono text-[12px] w-60"
                    />
                    <button type="submit" className="qc-btn-primary px-4 py-1.5 text-[13px]">
                      Lock approach
                    </button>
                  </div>
                </form>
              ) : (
                <div className="space-y-3">
                  {allLocked ? (
                    <div className="divide-y divide-border border-y border-border">
                      {members.map((m) => (
                        <div key={m.user_id} className="py-3 space-y-1">
                          <div className="flex items-center justify-between text-[13px]">
                            <span className="font-medium text-text">{m.name || m.username}</span>
                            <span className="font-mono text-[12px] text-text-muted">{m.complexity_claim || '—'}</span>
                          </div>
                          <p className="text-[13px] text-text-muted leading-relaxed">
                            {m.approach_note || 'Locked without note.'}
                          </p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[13px] text-text-muted">
                      Your approach is locked. Peer approaches reveal once everyone submits.
                    </p>
                  )}
                </div>
              )}
            </div>

            {room.status === 'waiting' && room.start_key && (
              <form onSubmit={handleStartWithKey} className="qc-panel p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="text-[13px] text-text-muted">
                  Host start key: <span className="font-mono text-text font-medium">{room.start_key}</span>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={startKeyInput}
                    onChange={(e) => setStartKeyInput(e.target.value.toUpperCase())}
                    placeholder="Enter key"
                    className="qc-input px-2.5 py-1 font-mono text-[12px] w-28 uppercase"
                  />
                  <button type="submit" className="qc-btn-secondary px-3 py-1 text-[13px]">
                    Start
                  </button>
                </div>
              </form>
            )}
          </section>

          <section className="lg:col-span-5 qc-panel flex flex-col h-[420px]">
            <div className="px-4 py-3 border-b border-border text-[14px] font-semibold text-text">
              Discussion
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-3 qc-scroll">
              {(room.messages || []).length === 0 ? (
                <p className="text-[13px] text-text-muted">No comments yet.</p>
              ) : (
                (room.messages || []).map((msg) => (
                  <div key={msg.id} className="text-[13px] space-y-0.5">
                    <span className="font-medium text-text">{msg.sender_username || msg.username}: </span>
                    <span className="text-text-muted">{msg.content}</span>
                  </div>
                ))
              )}
            </div>
            <form onSubmit={handleSendChat} className="p-3 border-t border-border flex gap-2">
              <input
                type="text"
                value={chatText}
                onChange={(e) => setChatText(e.target.value)}
                placeholder="Ask about an edge case or tradeoff..."
                className="qc-input flex-1 px-3 py-1.5 text-[13px]"
              />
              <button type="submit" aria-label="Send message" className="qc-btn-primary px-3 py-1.5">
                <Send className="w-3.5 h-3.5" strokeWidth={1.5} />
              </button>
            </form>
          </section>
        </div>
      </div>
    </Layout>
  );
}
