import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Lightbulb,
  Lock,
  MessageSquare,
  PanelRightClose,
  PanelRightOpen,
  Play,
  Send,
  Terminal,
  Unlock,
  Users,
  Video,
  Wifi,
  WifiOff,
  XCircle,
} from 'lucide-react';
import api, { getStoredToken } from '../api/client';
import Layout from '../components/Layout';
import RoomTimer from '../components/RoomTimer';
import SquadVideoCorner from '../components/SquadVideoCorner';
import { DifficultyBadge } from '../components/Badge';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationContext';
import { useRoomMedia } from '../hooks/useRoomMedia';

const CHALLENGE_PROMPTS = [
  'Why does this handle duplicates?',
  'Can we reduce space to O(1)?',
  'Edge case: empty or negatives?',
];

export default function SquadConsolePage() {
  const { roomCode: rawCode } = useParams();
  const roomCode = (rawCode || '').toUpperCase();
  const { user, refreshUser } = useAuth();
  const { pushToast } = useNotifications();

  const [room, setRoom] = useState(null);
  const [problem, setProblem] = useState(null);
  const [wsConnected, setWsConnected] = useState(false);
  const [onlineIds, setOnlineIds] = useState([]);

  // Editor & judge state
  const [language, setLanguage] = useState(user?.preferred_language || 'Python');
  const [code, setCode] = useState('');
  const [running, setRunning] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);
  const [editorErr, setEditorErr] = useState('');
  const [showHints, setShowHints] = useState(false);

  // Side corner state
  const [sideOpen, setSideOpen] = useState(true);
  const [sideTab, setSideTab] = useState('squad'); // squad | approach | chat

  // Blind approach
  const [approachNote, setApproachNote] = useState('');
  const [stuckPoint, setStuckPoint] = useState('');
  const [timeComplexity, setTimeComplexity] = useState('O(n)');
  const [spaceComplexity, setSpaceComplexity] = useState('O(1)');

  // Chat
  const [chatText, setChatText] = useState('');
  const [msgType, setMsgType] = useState('chat');
  const chatEndRef = useRef(null);
  const wsRef = useRef(null);

  const media = useRoomMedia({
    wsRef,
    myUserId: user?.id,
    onlineIds,
  });

  // Keep latest WebRTC signaling handler in a ref so ws.onmessage never uses a stale closure
  const signalHandlerRef = useRef(media.handleSignalMessage);
  useEffect(() => {
    signalHandlerRef.current = media.handleSignalMessage;
  }, [media.handleSignalMessage]);

  const loadRoom = useCallback(async () => {
    try {
      const { data } = await api.get(`/squad/rooms/${roomCode}`);
      setRoom(data);
      const me = data.members.find((m) => m.is_me);
      if (me && me.approach_submitted) {
        setApproachNote((prev) => prev || me.approach_note || '');
        setStuckPoint((prev) => prev || me.stuck_point || '');
      }
      return data;
    } catch {
      return null;
    }
  }, [roomCode]);

  useEffect(() => {
    loadRoom().then((data) => {
      if (data?.problem_slug) {
        api.get(`/dsa/problem/${data.problem_slug}`).then(({ data: pData }) => {
          setProblem(pData);
          const pref = user?.preferred_language || 'Python';
          const lang = pData.starter_code?.[pref] ? pref : 'Python';
          setLanguage(lang);
          setCode(pData.starter_code?.[lang] || '');
        });
      }
    });
  }, [loadRoom]);

  useEffect(() => {
    const token = getStoredToken();
    if (!token) return;
    const protocol = window.location.protocol === 'https:' ? 'wss' : 'ws';
    const ws = new WebSocket(`${protocol}://${window.location.host}/ws/squad/${roomCode}?token=${encodeURIComponent(token)}`);
    wsRef.current = ws;

    ws.onopen = () => setWsConnected(true);
    ws.onclose = () => setWsConnected(false);
    ws.onerror = () => setWsConnected(false);
    ws.onmessage = async (event) => {
      try {
        const data = JSON.parse(event.data);
        const handledMedia = await signalHandlerRef.current?.(data);
        if (handledMedia) return;

        if (data.event === 'presence') {
          setOnlineIds(data.online_user_ids || []);
        } else if (data.event === 'chat_message') {
          setRoom((prev) => {
            if (!prev) return prev;
            if (prev.messages.some((m) => m.id === data.message.id)) return prev;
            return { ...prev, messages: [...prev.messages, data.message] };
          });
        } else if (
          data.event === 'room_updated' ||
          data.event === 'approach_locked' ||
          data.event === 'status_updated' ||
          data.event === 'phase_updated'
        ) {
          loadRoom();
        }
      } catch {
        // ignore malformed frame
      }
    };

    return () => ws.close();
  }, [roomCode, loadRoom]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [room?.messages?.length, sideTab]);

  const handleLanguageChange = (nextLang) => {
    setLanguage(nextLang);
    if (problem?.starter_code?.[nextLang]) {
      setCode(problem.starter_code[nextLang]);
    }
    setResult(null);
  };

  const handleRun = async () => {
    if (!problem) return;
    setRunning(true);
    setEditorErr('');
    try {
      const { data } = await api.post('/judge/run', { problem_slug: problem.slug, language, code });
      setResult({ ...data, mode: 'Sample Run' });
    } catch (err) {
      setEditorErr(err?.response?.data?.detail || 'Execution failed.');
    } finally {
      setRunning(false);
    }
  };

  const handleSubmit = async () => {
    if (!problem) return;
    setSubmitting(true);
    setEditorErr('');
    try {
      const { data } = await api.post('/judge/submit', {
        problem_slug: problem.slug,
        language,
        code,
        approach_note: approachNote,
      });
      setResult({ ...data, mode: 'Hidden Submit' });
      if (data.verdict === 'Accepted') {
        refreshUser();
        await api.patch(`/squad/rooms/${roomCode}/status`, { status: 'done' });
        pushToast('Accepted! Your squad status updated to Solved.', 'success');
      }
    } catch (err) {
      setEditorErr(err?.response?.data?.detail || 'Submission failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePhaseSwitch = async (phase) => {
    const { data } = await api.patch(`/squad/rooms/${roomCode}/phase`, { phase });
    setRoom(data);
  };

  const handleStatusChange = async (status) => {
    const { data } = await api.patch(`/squad/rooms/${roomCode}/status`, { status });
    setRoom(data);
  };

  const handleApproachSubmit = async (e) => {
    e.preventDefault();
    const { data } = await api.post(`/squad/rooms/${roomCode}/approach`, {
      approach_note: approachNote,
      stuck_point: stuckPoint,
      time_complexity: timeComplexity,
      space_complexity: spaceComplexity,
    });
    setRoom(data);
    pushToast('Blind approach saved & peers unlocked!', 'success');
  };

  const handleSendChat = async (e) => {
    e.preventDefault();
    const content = chatText.trim();
    if (!content) return;
    setChatText('');
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'chat', content, message_type: msgType }));
    } else {
      await api.post(`/squad/rooms/${roomCode}/messages`, { content, message_type: msgType });
      loadRoom();
    }
  };

  const lineCount = Math.max(12, code.split('\n').length);

  if (!room || !problem) {
    return (
      <Layout fullWidth>
        <div className="p-16 text-center text-sm text-slate-400">
          Launching live collaborative code console for room {roomCode}...
        </div>
      </Layout>
    );
  }

  const meMember = room.members.find((m) => m.is_me);

  return (
    <Layout fullWidth>
      {/* Figma Live Console Header */}
      <div className="bg-surface/90  border-b border-border/35 px-3 py-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Link
            to={`/squad/${roomCode}`}
            className="obs-btn-ghost p-1.5"
            title="Back to Lobby"
          >
            <ArrowLeft className="w-4 h-4" strokeWidth={1.5} />
          </Link>
          <span className="font-mono text-xs font-medium px-2.5 py-1 rounded-[8px] bg-surface border border-border/45 text-accent-text">
            {room.room_code}
          </span>
          <h1 className="text-sm font-semibold text-text truncate">
            {problem.title}
          </h1>
          <DifficultyBadge difficulty={problem.difficulty} pill />
          <span
            className={`hidden sm:inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full border ${
              wsConnected
                ? 'bg-easy/12 text-easy border-easy/30'
                : 'bg-surface text-text-muted border-border/45'
            }`}
          >
            {wsConnected ? <Wifi className="w-3 h-3" strokeWidth={1.5} /> : <WifiOff className="w-3 h-3" strokeWidth={1.5} />}
            {wsConnected ? 'Live' : 'Sync'}
          </span>
        </div>

        <div className="flex items-center gap-1 bg-surface p-1 rounded-[10px] border border-border/45">
          <button
            type="button"
            onClick={handleRun}
            disabled={running || submitting}
            className="px-3 py-1 rounded-[7px] bg-raised hover:bg-raised text-text text-xs font-medium inline-flex items-center gap-1 disabled:opacity-50"
          >
            <Play className="w-3 h-3 fill-current text-accent-text" strokeWidth={1.5} />
            {running ? 'Running...' : 'Run'}
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={running || submitting}
            className="px-3 py-1 rounded-[7px] bg-easy hover:bg-easy text-accent-fg text-xs font-semibold inline-flex items-center gap-1 disabled:opacity-50"
          >
            <Send className="w-3 h-3" strokeWidth={1.5} />
            {submitting ? 'Judging...' : 'Submit'}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <RoomTimer
            phase={room.phase}
            phaseStartedAt={room.phase_started_at}
            phaseDurationSeconds={room.phase_duration_seconds}
            onSwitchPhase={handlePhaseSwitch}
          />
          <button
            type="button"
            onClick={() => setSideOpen((o) => !o)}
            className="obs-btn-ghost inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs"
          >
            {sideOpen ? <PanelRightClose className="w-3.5 h-3.5" strokeWidth={1.5} /> : <PanelRightOpen className="w-3.5 h-3.5" strokeWidth={1.5} />}
            <span className="hidden sm:inline">Quad</span>
          </button>
        </div>
      </div>

      {/* Main 3-Pane Collaborative IDE */}
      <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[calc(100vh-7.5rem)] bg-bg">
        {/* Left: Problem Brief */}
        <div className={`${sideOpen ? 'lg:col-span-3' : 'lg:col-span-5'} bg-surface border-r border-border/35 p-4 sm:p-5 overflow-y-auto qc-scroll-dark space-y-5`}>
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 dark:text-cyan-400 mb-1">
              {problem.pattern_name} · Level {problem.level}
            </div>
            <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line">
              {problem.statement.replace(/\*\*/g, '').replace(/`/g, '')}
            </p>
          </div>

          <div className="p-2.5 rounded-xl bg-indigo-50/70 dark:bg-indigo-500/10 border border-indigo-100 dark:border-indigo-500/25 text-[11px] font-mono text-indigo-800 dark:text-indigo-200">
            Target: <strong>{problem.optimal_complexity}</strong>
          </div>

          <div className="space-y-2.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Sample Cases</div>
            {problem.sample_cases.map((sc, idx) => (
              <div key={idx} className="rounded-xl border border-slate-200 dark:border-foreground/10 bg-slate-50 dark:bg-foreground/[0.03] p-3 text-[11px] font-mono space-y-1 text-navy dark:text-slate-200">
                <div><span className="text-slate-500">in:</span> {JSON.stringify(sc.input)}</div>
                <div><span className="text-slate-500">out:</span> {JSON.stringify(sc.output)}</div>
              </div>
            ))}
          </div>

          {problem.hints?.length > 0 && (
            <div className="border border-amber-200 dark:border-amber-500/30 bg-amber-50/60 dark:bg-amber-500/10 rounded-xl overflow-hidden">
              <button
                type="button"
                onClick={() => setShowHints((s) => !s)}
                className="w-full px-3 py-2.5 flex items-center justify-between text-xs font-bold text-amber-800 dark:text-amber-300"
              >
                <span className="flex items-center gap-1.5">
                  <Lightbulb className="w-3.5 h-3.5" /> Hints ({problem.hints.length})
                </span>
                {showHints ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>
              {showHints && (
                <ul className="px-3 pb-3 space-y-1.5 text-[11px] text-amber-900 dark:text-amber-200 list-disc list-inside">
                  {problem.hints.map((h, i) => <li key={i}>{h}</li>)}
                </ul>
              )}
            </div>
          )}
        </div>

        {/* Center: Live Code Editor & Judge Output */}
        <div className={`${sideOpen ? 'lg:col-span-6' : 'lg:col-span-7'} flex flex-col bg-bg border-r border-border/35`}>
          <div className="px-4 py-2 bg-surface border-b border-border/35 flex flex-wrap items-center justify-between gap-2">
            <select
              value={language}
              onChange={(e) => handleLanguageChange(e.target.value)}
              className="bg-slate-800 text-slate-100 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-semibold"
            >
              <option value="Python">Python 3</option>
              <option value="C++">C++17</option>
              <option value="Java">Java 21</option>
            </select>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleRun}
                disabled={running || submitting}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-cyan-300 text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50"
              >
                <Play className="w-3.5 h-3.5" />
                {running ? 'Running...' : 'Run'}
              </button>
              <button
                type="button"
                onClick={handleSubmit}
                disabled={running || submitting}
                className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-primary-foreground text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                {submitting ? 'Submitting...' : 'Submit'}
              </button>
            </div>
          </div>

          <div className="flex-1 flex min-h-[280px] overflow-auto qc-scroll-dark font-mono text-sm">
            <div className="select-none py-4 px-3 text-right text-slate-600 bg-overlay/30 border-r border-slate-800 leading-6 text-xs">
              {Array.from({ length: lineCount }).map((_, i) => <div key={i}>{i + 1}</div>)}
            </div>
            <textarea
              spellCheck={false}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Tab') {
                  e.preventDefault();
                  const s = e.target.selectionStart;
                  const end = e.target.selectionEnd;
                  setCode(code.substring(0, s) + '    ' + code.substring(end));
                  requestAnimationFrame(() => { e.target.selectionStart = e.target.selectionEnd = s + 4; });
                }
              }}
              className="flex-1 bg-transparent text-slate-100 p-4 leading-6 resize-none focus:outline-none min-h-[280px]"
            />
          </div>

          <div className="bg border-t border-slate-800 px-4 py-3 max-h-52 overflow-y-auto qc-scroll-dark">
            <div className="flex items-center justify-between mb-1.5">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
                <Terminal className="w-3.5 h-3.5 text-cyan-400" /> Console Output
              </span>
              {result && (
                <span className="text-[11px] font-mono text-slate-500">
                  {result.mode} · {result.runtime_ms}ms
                </span>
              )}
            </div>
            {editorErr && <p className="text-xs text-rose-400">{editorErr}</p>}
            {!result && !editorErr && (
              <p className="text-xs text-slate-500">Run sample cases or submit hidden tests while talking live with your squad.</p>
            )}
            {result && (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <span
                    className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                      result.verdict === 'Accepted'
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                        : 'bg-orange-500/20 text-orange-300 border border-orange-500/40'
                    }`}
                  >
                    {result.verdict}
                  </span>
                  <span className="text-xs font-mono text-slate-300">
                    {result.passed_count}/{result.total_count} passed
                  </span>
                </div>
                <div className="grid sm:grid-cols-2 gap-1.5">
                  {result.results?.map((tc) => (
                    <div
                      key={tc.index}
                      className={`p-2 rounded-lg border text-[11px] font-mono flex items-center justify-between ${
                        tc.passed
                          ? 'bg-emerald-950/30 border-emerald-800/60 text-emerald-200'
                          : 'bg-rose-950/30 border-rose-800/60 text-rose-200'
                      }`}
                    >
                      <span className="inline-flex items-center gap-1">
                        {tc.passed ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                        Case {tc.index}
                      </span>
                      <span className="truncate max-w-[140px]">{tc.actual_preview}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Side Corner: Voice/Video Squad Roster + Speaking Glow + Approach + Chat */}
        {sideOpen && (
          <aside className="lg:col-span-3 bg-surface flex flex-col border-t lg:border-t-0 border-border/35">
            {/* Compact Tab Header */}
            <div className="grid grid-cols-3 border-b border-border/35 bg-bg">
              {[
                { id: 'squad', label: 'Voice/Cam', icon: Video },
                { id: 'approach', label: 'Blind', icon: Lock },
                { id: 'chat', label: 'Chat', icon: MessageSquare },
              ].map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setSideTab(id)}
                  className={`py-2.5 text-[11px] font-bold flex items-center justify-center gap-1 border-b-2 transition ${
                    sideTab === id
                      ? 'border-cyan-500 text-indigo-700 dark:text-cyan-300 bg-card dark:bg-bg'
                      : 'border-transparent text-slate-500 hover:text-navy dark:hover:text-foreground'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {label}
                </button>
              ))}
            </div>

            <div className="flex-1 p-3.5 overflow-y-auto qc-scroll flex flex-col">
              {sideTab === 'squad' && (
                <>
                  <div className="flex items-center justify-between mb-2.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                      <Users className="w-3 h-3" /> Squad ({room.members.length}/{room.max_members})
                    </span>
                    {meMember && (
                      <select
                        value={meMember.status}
                        onChange={(e) => handleStatusChange(e.target.value)}
                        className="text-[10px] font-semibold rounded-lg border border-slate-200 dark:border-foreground/15 bg-slate-50 dark:bg px-1.5 py-0.5 text-slate-700 dark:text-slate-200"
                      >
                        <option value="solving">Solving</option>
                        <option value="stuck">Stuck</option>
                        <option value="ready">Ready</option>
                        <option value="done">Solved</option>
                      </select>
                    )}
                  </div>
                  <SquadVideoCorner
                    compact
                    members={room.members}
                    hostUserId={room.created_by}
                    onlineIds={onlineIds}
                    micOn={media.micOn}
                    videoOn={media.videoOn}
                    mediaError={media.mediaError}
                    localStream={media.localStream}
                    remoteStreams={media.remoteStreams}
                    mediaStates={media.mediaStates}
                    speakingMap={media.speakingMap}
                    onToggleMic={media.toggleMic}
                    onToggleVideo={media.toggleVideo}
                    onPulseSpeak={media.pulseSpeakingTest}
                  />
                </>
              )}

              {sideTab === 'approach' && (
                <div className="space-y-3">
                  {room.members.map((m) => (
                    <div key={m.user_id} className="p-2.5 rounded-xl border border-slate-200 dark:border-foreground/10 bg-slate-50 dark:bg-foreground/[0.03] text-[11px]">
                      <div className="font-bold text-navy dark:text-foreground mb-1 flex items-center justify-between">
                        <span>@{m.username}</span>
                        {m.approach_submitted && !m.approach_locked ? (
                          <Unlock className="w-3 h-3 text-emerald-500" />
                        ) : m.approach_locked ? (
                          <Lock className="w-3 h-3 text-indigo-500" />
                        ) : null}
                      </div>
                      {!m.approach_submitted && <span className="text-slate-400 italic">Still thinking...</span>}
                      {m.approach_locked && <span className="text-indigo-600 dark:text-cyan-300 font-semibold">Locked until you submit yours.</span>}
                      {m.approach_submitted && !m.approach_locked && (
                        <p className="text-slate-700 dark:text-slate-300 leading-relaxed">{m.approach_note}</p>
                      )}
                    </div>
                  ))}

                  {meMember && (
                    <form onSubmit={handleApproachSubmit} className="space-y-2 pt-2 border-t border-slate-200 dark:border-foreground/10">
                      <textarea
                        rows={3}
                        required
                        minLength={10}
                        value={approachNote}
                        onChange={(e) => setApproachNote(e.target.value)}
                        placeholder="Lock your intuition & complexity..."
                        className="w-full rounded-xl border border-slate-200 dark:border-foreground/15 bg-card dark:bg text-xs p-2.5 text-navy dark:text-foreground"
                      />
                      <div className="grid grid-cols-2 gap-1.5">
                        <input
                          value={timeComplexity}
                          onChange={(e) => setTimeComplexity(e.target.value)}
                          placeholder="Time"
                          className="px-2 py-1.5 rounded-lg border border-slate-200 dark:border-foreground/15 bg-card dark:bg font-mono text-[11px] text-navy dark:text-foreground"
                        />
                        <input
                          value={spaceComplexity}
                          onChange={(e) => setSpaceComplexity(e.target.value)}
                          placeholder="Space"
                          className="px-2 py-1.5 rounded-lg border border-slate-200 dark:border-foreground/15 bg-card dark:bg font-mono text-[11px] text-navy dark:text-foreground"
                        />
                      </div>
                      <button type="submit" className="w-full py-2 rounded-xl bg-navy dark:bg-foreground text-primary-foreground dark:text-navy text-xs font-bold">
                        {room.my_approach_submitted ? 'Update Approach' : 'Submit & Unlock'}
                      </button>
                    </form>
                  )}
                </div>
              )}

              {sideTab === 'chat' && (
                <div className="flex flex-col flex-1 min-h-[340px]">
                  <div className="flex-1 overflow-y-auto qc-scroll space-y-2 pr-1">
                    {room.messages.map((msg) => {
                      if (msg.message_type === 'system') {
                        return (
                          <div key={msg.id} className="text-[10px] text-center text-slate-400 bg-slate-100 dark:bg-foreground/[0.06] rounded-full px-2.5 py-1">
                            {msg.content}
                          </div>
                        );
                      }
                      const isMine = msg.user_id === user?.id;
                      return (
                        <div key={msg.id} className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}>
                          <span className="text-[9px] font-mono text-slate-400">{msg.username}</span>
                          <div
                            className={`max-w-[92%] px-3 py-1.5 rounded-xl text-[11px] leading-relaxed ${
                              msg.message_type === 'challenge'
                                ? 'bg-orange-50 dark:bg-orange-500/15 border border-orange-200 dark:border-orange-500/30 text-orange-900 dark:text-orange-200'
                                : isMine
                                  ? 'bg-indigo-600 text-primary-foreground'
                                  : 'bg-slate-100 dark:bg-foreground/10 text-slate-800 dark:text-slate-100'
                            }`}
                          >
                            {msg.message_type === 'challenge' && (
                              <span className="inline-flex items-center gap-1 text-[9px] font-bold uppercase text-orange-600 dark:text-orange-300 mr-1">
                                <AlertTriangle className="w-2.5 h-2.5" /> Challenge:
                              </span>
                            )}
                            {msg.content}
                          </div>
                        </div>
                      );
                    })}
                    <div ref={chatEndRef} />
                  </div>

                  <div className="flex gap-1 overflow-x-auto qc-scroll py-2">
                    {CHALLENGE_PROMPTS.map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => { setMsgType('challenge'); setChatText(p); }}
                        className="shrink-0 text-[9px] px-2 py-0.5 rounded-full bg-orange-50 dark:bg-orange-500/10 text-orange-700 dark:text-orange-300 border border-orange-200 dark:border-orange-500/25"
                      >
                        {p}
                      </button>
                    ))}
                  </div>

                  <form onSubmit={handleSendChat} className="flex gap-1.5">
                    <input
                      value={chatText}
                      onChange={(e) => setChatText(e.target.value)}
                      placeholder="Message squad..."
                      className="flex-1 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-foreground/15 bg-card dark:bg text-xs text-navy dark:text-foreground"
                    />
                    <button type="submit" className="p-2 rounded-xl bg-navy dark:bg-foreground text-cyan-300 dark:text-navy">
                      <Send className="w-3.5 h-3.5" />
                    </button>
                  </form>
                </div>
              )}
            </div>
          </aside>
        )}
      </div>
    </Layout>
  );
}
