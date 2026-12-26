import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Flame, RefreshCw, Trophy, Users, X } from 'lucide-react';
import api from '../api/client';
import Layout from '../components/Layout';
import PageHeader from '../components/PageHeader';
import Avatar from '../components/Avatar';
import ProgressRing, { getLevelName } from '../components/ProgressRing';
import PatternMap from '../components/PatternMap';
import { DifficultyBadge } from '../components/Badge';
import { EmptyState } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useProgress } from '../context/ProgressContext';
import { useNotifications } from '../context/NotificationContext';
import { formatPatternName, pluralize } from '../utils/format';

const ONBOARD_KEY = 'qc_onboarding_dismissed_v2';
const HEAT_CLASS = [
  'bg-surface-overlay border-border-subtle',
  'bg-accent/25 border-accent/25',
  'bg-accent/50 border-accent/50',
  'bg-accent/75 border-accent/75',
  'bg-accent border-accent',
];

export default function DashboardPage() {
  const { user } = useAuth();
  const { pushToast } = useNotifications();
  const navigate = useNavigate();
  const {
    topics,
    rooms,
    loading,
    error,
    refreshProgress,
    totalProblems,
    totalSolved,
    masteryPct,
    streakCount,
    longestStreak,
    xp,
    level,
    xpIntoLevel,
    levelSize,
    levelProgressPct,
    dailySolvedToday,
    weeklySolvedCount,
    weeklyGoalTarget,
    recommendedTopicSlug,
    recentActivity,
    activityHeatmap,
    heroResume,
    dailyProblem,
    onboardingSteps,
  } = useProgress();

  const [joinCode, setJoinCode] = useState('');
  const [creatingRoom, setCreatingRoom] = useState(false);
  const [heroPatterns, setHeroPatterns] = useState([]);
  const [dismissed, setDismissed] = useState(() => {
    try {
      return localStorage.getItem(ONBOARD_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const activeTopicSlug = recommendedTopicSlug || topics[0]?.slug || '';

  useEffect(() => {
    if (!activeTopicSlug) return;
    api
      .get(`/dsa/patterns/${activeTopicSlug}`)
      .then(({ data }) => setHeroPatterns(Array.isArray(data) ? data : []))
      .catch(() => setHeroPatterns([]));
  }, [activeTopicSlug]);

  const coreTopics = useMemo(() => topics.slice(0, 6), [topics]);

  const visibleRooms = useMemo(() => {
    const seen = new Set();
    const out = [];
    for (const r of rooms) {
      const k = (r.problem_title || r.room_code).toLowerCase();
      if (!seen.has(k)) {
        seen.add(k);
        out.push(r);
      }
      if (out.length === 2) break;
    }
    return out;
  }, [rooms]);

  const weeks = useMemo(() => {
    const cols = [];
    for (let i = 0; i < activityHeatmap.length; i += 7) {
      cols.push(activityHeatmap.slice(i, i + 7));
    }
    return cols;
  }, [activityHeatmap]);

  const hasHeatmapActivity = useMemo(
    () => activityHeatmap.some((d) => d.count > 0),
    [activityHeatmap]
  );

  const handleCreateRoom = async () => {
    setCreatingRoom(true);
    try {
      const { data } = await api.post('/squad/rooms', {
        problem_slug: heroResume?.problemSlug || 'pair-sum-sorted',
      });
      await refreshProgress();
      navigate(`/squad/${data.room_code}`);
    } catch (err) {
      pushToast(err?.response?.data?.detail || 'Could not create room.', 'error');
    } finally {
      setCreatingRoom(false);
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
        pushToast(data.message || `Request sent to host of ${code}.`, 'info');
      }
    } catch (err) {
      pushToast(err?.response?.data?.detail || 'Room not found or full.', 'error');
    }
  };

  const doneCount = onboardingSteps.filter((s) => s.done).length;
  const nextStep = onboardingSteps.find((s) => !s.done);
  const showBanner = !dismissed && nextStep && doneCount < onboardingSteps.length;

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const firstName = (user?.name || user?.username || 'there').split(' ')[0];
  const weeklyRemaining = Math.max(0, weeklyGoalTarget - weeklySolvedCount);
  const contextLine =
    totalSolved === 0
      ? 'Solve your first problem to start building your pattern graph.'
      : weeklyRemaining === 0
      ? `${pluralize(dailySolvedToday, 'problem')} solved today · weekly goal reached.`
      : `${pluralize(dailySolvedToday, 'problem')} solved today · ${pluralize(weeklyRemaining, 'problem')} left for your weekly goal.`;

  const weeklyPct = Math.min(100, Math.round((weeklySolvedCount / Math.max(1, weeklyGoalTarget)) * 100));
  const sparkHeights = activityHeatmap.slice(-7).map((d) => Math.max(16, Math.min(100, d.count * 30)));

  if (loading && topics.length === 0) {
    return (
      <Layout>
        <div className="space-y-6">
          <div className="qc-skeleton h-14 w-1/2" />
          <div className="qc-skeleton h-40 w-full" />
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="qc-skeleton h-28" />
            <div className="qc-skeleton h-28" />
            <div className="qc-skeleton h-28" />
            <div className="qc-skeleton h-28" />
          </div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="space-y-7">
        {error && (
          <div className="qc-panel p-4 flex items-center justify-between gap-3 text-[13px] text-hard border-hard/40">
            <span className="inline-flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.5} />
              {error}
            </span>
            <button
              type="button"
              onClick={refreshProgress}
              className="qc-btn-secondary px-3 py-1.5 text-[13px] inline-flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.5} />
              Retry
            </button>
          </div>
        )}

        {showBanner && (
          <div className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-[10px] border border-border bg-surface-panel text-[13px] shadow-panel">
            <div className="flex flex-wrap items-center gap-2 text-text-muted min-w-0">
              <span className="font-medium text-text">Getting started</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                {doneCount} of {onboardingSteps.length} done
              </span>
              <span aria-hidden="true">·</span>
              <Link to={nextStep.href} className="text-accent-text hover:underline font-medium">
                {nextStep.label}
              </Link>
            </div>
            <button
              type="button"
              aria-label="Dismiss getting started banner"
              onClick={() => {
                setDismissed(true);
                try {
                  localStorage.setItem(ONBOARD_KEY, 'true');
                } catch {}
              }}
              className="p-1 rounded-[6px] text-text-muted hover:text-text hover:bg-raised"
            >
              <X className="w-3.5 h-3.5" strokeWidth={1.5} />
            </button>
          </div>
        )}

        <PageHeader
          title={`${greeting}, ${firstName}`}
          description={contextLine}
          actions={
            heroResume ? (
              <Link to={`/problem/${heroResume.problemSlug}`} className="qc-btn-primary px-4 py-2 text-[13px]">
                Continue
              </Link>
            ) : (
              <Link to="/tracks" className="qc-btn-primary px-4 py-2 text-[13px]">
                Browse tracks
              </Link>
            )
          }
        />

        {/* Hero Continue Panel with faint radial wash + mini Pattern Map */}
        {heroResume && (
          <section className="qc-hero-wash p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-7 flex flex-col sm:flex-row sm:items-center gap-5 min-w-0">
              <ProgressRing
                pct={heroResume.progressPct}
                size={64}
                strokeWidth={4}
                tone="accent"
                label={`Track progress ${heroResume.progressPct}%`}
              >
                <span className="text-[13px] font-semibold text-text tabular-nums">
                  {heroResume.progressPct}%
                </span>
              </ProgressRing>
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-3 text-[13px]">
                  <span className="text-accent-text font-medium">{heroResume.patternName}</span>
                  <DifficultyBadge difficulty={heroResume.difficulty} />
                  <span className="text-text-muted tabular-nums">~{heroResume.estimatedMinutes} min</span>
                </div>
                <h2 className="text-[20px] font-semibold text-text truncate tracking-[-0.02em]">
                  {heroResume.problemTitle}
                </h2>
                <div className="flex flex-wrap items-center gap-4 pt-1">
                  <Link
                    to={`/problem/${heroResume.problemSlug}`}
                    className="qc-btn-primary px-4 py-2 text-[13px]"
                  >
                    Resume
                  </Link>
                  {heroResume.nextTitle && (
                    <span className="text-[13px] text-text-muted truncate">
                      Next up: <span className="text-text-secondary">{heroResume.nextTitle}</span>
                    </span>
                  )}
                </div>
              </div>
            </div>

            {heroPatterns.length > 0 && (
              <div className="hidden lg:block lg:col-span-5 pl-6 border-l border-border-subtle opacity-90">
                <PatternMap patterns={heroPatterns.slice(0, 3)} compact />
              </div>
            )}
          </section>
        )}

        {/* Varied 4-block Stat Strip (large 32px figures, sparkline, gold streak, mastery ring, XP bar) */}
        <section
          data-testid="stats-strip"
          aria-label="Progress summary"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
        >
          {/* 1. Solved + sparkline */}
          <div className="qc-card p-5 flex items-end justify-between gap-3">
            <div className="space-y-1">
              <div className="text-[12px] font-medium text-text-muted">Solved</div>
              <div className="text-[32px] leading-[1.1] font-semibold tracking-[-0.03em] text-text tabular-nums">
                {totalSolved}
                <span className="text-[16px] font-normal text-text-muted">/{totalProblems}</span>
              </div>
              <div className="text-[12px] text-text-secondary tabular-nums">
                +{dailySolvedToday} today
              </div>
            </div>
            <div className="flex items-end gap-1 h-10 shrink-0" aria-hidden="true">
              {sparkHeights.map((h, i) => (
                <span
                  key={i}
                  className={`w-1.5 rounded-sm ${
                    i === sparkHeights.length - 1 ? 'bg-accent' : 'bg-border-strong'
                  }`}
                  style={{ height: `${h}%` }}
                />
              ))}
            </div>
          </div>

          {/* 2. Streak + gold achievement flame */}
          <div className="qc-card p-5 flex items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="text-[12px] font-medium text-text-muted">Streak</div>
              <div className="text-[32px] leading-[1.1] font-semibold tracking-[-0.03em] text-achievement tabular-nums">
                {streakCount}d
              </div>
              <div className="text-[12px] text-text-secondary tabular-nums">
                Best {longestStreak}d
              </div>
            </div>
            <div className="p-2 rounded-[8px] bg-achievement-soft text-achievement">
              <Flame className="w-4 h-4" strokeWidth={1.75} />
            </div>
          </div>

          {/* 3. Mastery Ring */}
          <div className="qc-card p-5 flex items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="text-[12px] font-medium text-text-muted">Mastery</div>
              <div className="text-[32px] leading-[1.1] font-semibold tracking-[-0.03em] text-text tabular-nums">
                {totalSolved === 0 ? '—' : `${masteryPct}%`}
              </div>
              <div className="text-[12px] text-text-secondary">
                Across core tracks
              </div>
            </div>
            <ProgressRing pct={masteryPct} size={48} strokeWidth={4} tone="easy" />
          </div>

          {/* 4. Level & XP Bar */}
          <div className="qc-card p-5 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-medium text-text-muted">
                Level {level} · {getLevelName(level)}
              </span>
              <span className="text-[12px] font-medium text-achievement tabular-nums">
                {xp} XP
              </span>
            </div>
            <div className="text-[28px] leading-[1.1] font-semibold tracking-[-0.03em] text-text tabular-nums">
              {xpIntoLevel}
              <span className="text-[14px] font-normal text-text-muted"> / {levelSize}</span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-surface-overlay overflow-hidden">
              <div
                className="h-full qc-level-fill rounded-full transition-[width] duration-300"
                style={{ width: `${levelProgressPct}%` }}
              />
            </div>
          </div>
        </section>

        {/* Two-column body */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left column: Pattern map preview + Your tracks + Recent activity */}
          <div className="lg:col-span-8 space-y-6 min-w-0">
            <section className="qc-panel p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-[16px] font-semibold text-text">
                  Pattern map · {topics.find((t) => t.slug === activeTopicSlug)?.name || 'Arrays'}
                </h2>
                <Link to={`/tracks?topic=${activeTopicSlug}`} className="text-[13px] font-medium text-accent-text hover:underline">
                  Open full map
                </Link>
              </div>
              <PatternMap patterns={heroPatterns} compact />
            </section>

            <section className="qc-panel p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-[16px] font-semibold text-text">Your tracks</h2>
                <Link to="/tracks" className="text-[13px] font-medium text-accent-text hover:underline">
                  All tracks
                </Link>
              </div>

              <div className="divide-y divide-border-subtle">
                {coreTopics.map((topic) => {
                  const pct =
                    topic.problem_count > 0
                      ? Math.round((topic.solved_count / topic.problem_count) * 100)
                      : 0;
                  const isRec = topic.slug === recommendedTopicSlug;
                  return (
                    <Link
                      key={topic.id}
                      data-testid="track-row"
                      to={`/tracks?topic=${topic.slug}`}
                      className="py-3 px-2 -mx-2 flex items-center justify-between gap-4 rounded-[8px] hover:bg-raised transition-colors duration-150 min-w-0"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <ProgressRing
                          pct={pct}
                          size={32}
                          strokeWidth={2.5}
                          tone={pct >= 100 ? 'achievement' : 'accent'}
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-[14px] font-medium text-text truncate">
                              {topic.name}
                            </span>
                            {isRec && (
                              <span className="text-[12px] font-medium text-accent-text">
                                Recommended
                              </span>
                            )}
                          </div>
                          <p className="text-[13px] text-text-muted truncate">
                            {topic.description}
                          </p>
                        </div>
                      </div>
                      <span className="text-[13px] text-text-secondary tabular-nums shrink-0">
                        {topic.solved_count}/{topic.problem_count}
                      </span>
                    </Link>
                  );
                })}
              </div>
            </section>

            {/* Recent activity (fills left column rhythm) */}
            <section className="qc-panel p-5 space-y-3">
              <h2 className="text-[16px] font-semibold text-text">Recent activity</h2>
              {recentActivity.length === 0 ? (
                <EmptyState
                  title="Nothing logged yet."
                  description="Solved problems, squad rooms, and contest results appear here as you practice."
                  action={
                    <Link to="/tracks" className="qc-btn-secondary inline-block px-3.5 py-1.5 text-[13px]">
                      Explore tracks
                    </Link>
                  }
                />
              ) : (
                <div className="divide-y divide-border-subtle">
                  {recentActivity.map((item) => {
                    const Icon =
                      item.kind === 'room'
                        ? Users
                        : item.kind === 'contest'
                        ? Trophy
                        : CheckCircle2;
                    return (
                      <Link
                        key={item.id}
                        to={item.href}
                        className="py-2.5 flex items-center justify-between gap-3 text-[13px] hover:text-accent-text transition-colors duration-150"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Icon
                            className={`w-4 h-4 shrink-0 ${
                              item.kind === 'solved' ? 'text-achievement' : 'text-text-muted'
                            }`}
                            strokeWidth={1.6}
                          />
                          <span className="text-text truncate">{item.title}</span>
                        </div>
                        <span className="text-[12px] text-text-muted shrink-0">{item.meta}</span>
                      </Link>
                    );
                  })}
                </div>
              )}
            </section>
          </div>

          {/* Right column: Daily problem, Weekly goal, Open rooms, Compact heatmap */}
          <aside className="lg:col-span-4 space-y-5 min-w-0">
            {dailyProblem && (
              <section data-testid="daily-challenge" className="qc-card p-5 space-y-3">
                <div className="text-[12px] font-medium text-text-muted">Daily problem</div>
                <div className="space-y-1">
                  <div className="text-[15px] font-semibold text-text">{dailyProblem.title}</div>
                  <div className="flex items-center gap-3 text-[13px] text-text-muted">
                    <span>{formatPatternName(dailyProblem.pattern_name)}</span>
                    <DifficultyBadge difficulty={dailyProblem.difficulty} />
                  </div>
                </div>
                <Link
                  to={`/problem/${dailyProblem.slug}`}
                  className="qc-btn-secondary w-full py-2 text-[13px] text-center block"
                >
                  Open problem
                </Link>
              </section>
            )}

            <section data-testid="weekly-goal" className="qc-panel p-5 flex items-center gap-4">
              <ProgressRing pct={weeklyPct} size={48} strokeWidth={3.5} tone={weeklyPct >= 100 ? 'achievement' : 'accent'}>
                <span className="text-[12px] font-medium text-text tabular-nums">
                  {weeklySolvedCount}/{weeklyGoalTarget}
                </span>
              </ProgressRing>
              <div className="space-y-0.5 min-w-0">
                <h2 className="text-[14px] font-semibold text-text">Weekly goal</h2>
                <p className="text-[13px] text-text-muted tabular-nums">
                  {weeklySolvedCount} of {weeklyGoalTarget} problems
                </p>
              </div>
            </section>

            <section data-testid="squad-rooms-widget" className="qc-panel p-5 space-y-3.5">
              <div className="flex items-center justify-between">
                <h2 className="text-[14px] font-semibold text-text">Open rooms</h2>
                <button
                  type="button"
                  disabled={creatingRoom}
                  onClick={handleCreateRoom}
                  className="text-[13px] font-medium text-accent-text hover:underline"
                >
                  {creatingRoom ? 'Creating...' : 'Create room'}
                </button>
              </div>

              <form onSubmit={handleJoinCode} className="flex gap-2">
                <input
                  type="text"
                  maxLength={8}
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="Room code"
                  aria-label="Enter room code"
                  className="qc-input flex-1 min-w-0 px-2.5 py-1.5 font-mono text-[13px] uppercase"
                />
                <button type="submit" className="qc-btn-secondary px-3 py-1.5 text-[13px] shrink-0">
                  Join
                </button>
              </form>

              {visibleRooms.length === 0 ? (
                <p className="text-[13px] text-text-muted">
                  No open rooms right now. Create one to invite peers.
                </p>
              ) : (
                <div className="divide-y divide-border-subtle">
                  {visibleRooms.map((room) => (
                    <div key={room.id} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <div className="text-[13px] font-medium text-text truncate">
                          {room.problem_title}
                        </div>
                        <div className="flex items-center gap-2 text-[12px] text-text-muted tabular-nums">
                          <div className="flex -space-x-1.5">
                            {(room.members || []).slice(0, 3).map((m) => (
                              <Avatar key={m.user_id || m.username} user={m} size="xs" />
                            ))}
                          </div>
                          <span className="font-mono">{room.room_code}</span>
                          <span>· {room.member_count}/{room.max_members}</span>
                        </div>
                      </div>
                      <Link
                        to={`/squad/${room.room_code}`}
                        className="text-[13px] font-medium text-accent-text hover:underline shrink-0"
                      >
                        Join
                      </Link>
                    </div>
                  ))}
                </div>
              )}

              <Link to="/squad" className="text-[13px] text-text-muted hover:text-text inline-block">
                View all rooms
              </Link>
            </section>

            {/* Compact 12-week heatmap */}
            <section className="qc-panel p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-[14px] font-semibold text-text">Activity</h2>
                <span className="text-[12px] text-text-muted tabular-nums">Last 12 weeks</span>
              </div>
              {!hasHeatmapActivity ? (
                <p className="text-[13px] text-text-muted">
                  Submissions will light up your weekly grid once you run your first solution.
                </p>
              ) : (
                <div className="overflow-x-auto qc-scroll pb-1">
                  <div className="flex gap-1 min-w-max" role="group" aria-label="12-week activity heatmap">
                    {weeks.map((week, wi) => (
                      <div key={wi} className="grid grid-rows-7 gap-1">
                        {week.map((day) => (
                          <span
                            key={day.date}
                            title={`${day.label}: ${pluralize(day.count, 'submission')}`}
                            className={`w-2.5 h-2.5 rounded-[2px] border ${HEAT_CLASS[day.level]}`}
                          />
                        ))}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>
          </aside>
        </div>
      </div>
    </Layout>
  );
}
