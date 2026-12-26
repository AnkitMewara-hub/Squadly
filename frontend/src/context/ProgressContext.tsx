import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import api from '../api/client';
import { useAuth } from './AuthContext';
import {
  computeXpState,
  formatPatternName,
  groupSubmissionsByProblem,
  type GroupedSubmission,
  type RawSubmission,
} from '../utils/format';

export interface TopicRow {
  id: number;
  name: string;
  slug: string;
  description: string;
  order_index: number;
  pattern_count: number;
  problem_count: number;
  solved_count: number;
}

export interface ProblemRow {
  id: number;
  title: string;
  slug: string;
  level: number;
  difficulty: 'Easy' | 'Medium' | 'Hard' | string;
  optimal_complexity: string;
  pattern_slug: string;
  pattern_name: string;
  solved: boolean;
  attempts: number;
}

export interface RoomRow {
  id: number;
  room_code: string;
  problem_title: string;
  pattern_name: string;
  difficulty: string;
  member_count: number;
  max_members: number;
  host_username?: string;
  status?: string;
  created_at?: string;
  members?: Array<{ user_id?: number; name?: string; username?: string }>;
}

export interface ProficiencyRow {
  slug: string;
  name: string;
  solved: number;
  total: number;
  pct: number;
}

export interface ActivityCell {
  date: string;
  label: string;
  count: number;
  level: 0 | 1 | 2 | 3 | 4;
}

export interface RecentActivityItem {
  id: string;
  kind: 'solved' | 'submission' | 'room' | 'contest';
  title: string;
  meta: string;
  href: string;
  timestamp: string;
}

export interface ProgressContextValue {
  topics: TopicRow[];
  problems: ProblemRow[];
  submissions: RawSubmission[];
  rooms: RoomRow[];
  mockHistory: any[];
  contests: any[];
  loading: boolean;
  error: string;
  refreshProgress: () => Promise<void>;
  // Single-source selectors
  totalProblems: number;
  totalSolved: number;
  masteryPct: number;
  streakCount: number;
  xp: number;
  level: number;
  xpIntoLevel: number;
  levelSize: number;
  levelCeil: number;
  levelProgressPct: number;
  dailySolvedToday: number;
  dailyGoalTarget: number;
  weeklySolvedCount: number;
  weeklyGoalTarget: number;
  longestStreak: number;
  groupedSubmissions: GroupedSubmission[];
  patternProficiency: ProficiencyRow[];
  activityHeatmap: ActivityCell[];
  recommendedTopicSlug: string | null;
  recentActivity: RecentActivityItem[];
  heroResume: {
    patternName: string;
    patternSlug: string;
    problemTitle: string;
    problemSlug: string;
    difficulty: string;
    estimatedMinutes: number;
    solvedInTopic: number;
    totalInTopic: number;
    progressPct: number;
    nextTitle: string | null;
  } | null;
  dailyProblem: ProblemRow | null;
  onboardingSteps: Array<{ id: string; label: string; href: string; done: boolean }>;
}

const ProgressContext = createContext<ProgressContextValue | null>(null);

function estimateMinutes(diff: string): number {
  if (diff === 'Hard') return 35;
  if (diff === 'Medium') return 22;
  return 12;
}

function todayKeySeed(): number {
  const now = new Date();
  return Math.floor(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) / 86400000);
}
const INITIAL_DAY_SEED = todayKeySeed();

function toDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function ProgressProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [topics, setTopics] = useState<TopicRow[]>([]);
  const [problems, setProblems] = useState<ProblemRow[]>([]);
  const [submissions, setSubmissions] = useState<RawSubmission[]>([]);
  const [rooms, setRooms] = useState<RoomRow[]>([]);
  const [mockHistory, setMockHistory] = useState<any[]>([]);
  const [contests, setContests] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const refreshProgress = useCallback(async () => {
    if (!user) return;
    setError('');
    setLoading(true);
    try {
      const [tRes, pRes, sRes, rRes, mRes, cRes] = await Promise.allSettled([
        api.get('/dsa/topics'),
        api.get('/dsa/problems'),
        api.get('/judge/submissions'),
        api.get('/squad/rooms'),
        api.get('/mock-test/history'),
        api.get('/contest/list'),
      ]);
      if (tRes.status === 'fulfilled') setTopics(Array.isArray(tRes.value.data) ? tRes.value.data : []);
      else setError('Could not load progress data.');
      if (pRes.status === 'fulfilled') setProblems(Array.isArray(pRes.value.data) ? pRes.value.data : []);
      if (sRes.status === 'fulfilled') setSubmissions(Array.isArray(sRes.value.data) ? sRes.value.data : []);
      if (rRes.status === 'fulfilled') setRooms(Array.isArray(rRes.value.data) ? rRes.value.data : []);
      if (mRes.status === 'fulfilled') setMockHistory(Array.isArray(mRes.value.data) ? mRes.value.data : []);
      if (cRes.status === 'fulfilled') setContests(Array.isArray(cRes.value.data) ? cRes.value.data : []);
    } catch {
      setError('Could not connect to the backend.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (!user) {
      setTopics([]);
      setProblems([]);
      setSubmissions([]);
      setRooms([]);
      setMockHistory([]);
      setContests([]);
      setLoading(false);
      return;
    }
    refreshProgress();
  }, [user, refreshProgress]);

  const value = useMemo<ProgressContextValue>(() => {
    const totalProblems = topics.reduce((acc, t) => acc + (t.problem_count || 0), 0) || problems.length;
    const totalSolved = topics.reduce((acc, t) => acc + (t.solved_count || 0), 0);
    const masteryPct = totalProblems > 0 ? Math.round((totalSolved / totalProblems) * 100) : 0;
    const streakCount = user?.streak_count || 0;
    const acceptedSubmissions = submissions.filter((s) => s.verdict === 'Accepted').length;
    const completedMocks = mockHistory.filter(
      (m) =>
        m.status === 'submitted' &&
        ((m.score || 0) > 0 || (Array.isArray(m.attempts) && m.attempts.length > 0))
    ).length;

    const xpState = computeXpState({
      totalSolved,
      streakCount,
      acceptedSubmissions,
      completedMocks,
    });

    // Activity heatmap (last 84 days = 12 weeks) strictly derived from real submissions
    const countsByDate = new Map<string, number>();
    for (const s of submissions) {
      if (!s.created_at) continue;
      const key = toDateKey(new Date(s.created_at));
      countsByDate.set(key, (countsByDate.get(key) || 0) + 1);
    }
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const activityHeatmap: ActivityCell[] = [];
    let run = 0;
    let longestStreak = streakCount;
    let weeklySolvedCount = 0;
    for (let i = 83; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const key = toDateKey(d);
      const count = countsByDate.get(key) || 0;
      if (count > 0) {
        run += 1;
        if (run > longestStreak) longestStreak = run;
      } else {
        run = 0;
      }
      if (i < 7) weeklySolvedCount += count;
      const level: 0 | 1 | 2 | 3 | 4 =
        count <= 0 ? 0 : count === 1 ? 1 : count === 2 ? 2 : count <= 4 ? 3 : 4;
      activityHeatmap.push({
        date: key,
        label: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        count,
        level,
      });
    }
    const todayKey = toDateKey(today);
    const solvedTodaySet = new Set<string>();
    for (const s of submissions) {
      if (!s.created_at || s.verdict !== 'Accepted') continue;
      if (toDateKey(new Date(s.created_at)) === todayKey) {
        solvedTodaySet.add(s.problem_slug || s.problem_title);
      }
    }
    const dailySolvedToday = solvedTodaySet.size;

    // Unified recent activity (last 5 events across submissions, rooms, and contests)
    const activityItems: RecentActivityItem[] = [];
    for (const s of submissions.slice(0, 4)) {
      activityItems.push({
        id: `sub-${s.id}`,
        kind: s.verdict === 'Accepted' ? 'solved' : 'submission',
        title: s.verdict === 'Accepted' ? `Solved ${s.problem_title}` : `Attempted ${s.problem_title}`,
        meta: `${s.verdict} · ${s.language}`,
        href: `/problem/${s.problem_slug}`,
        timestamp: s.created_at || '',
      });
    }
    for (const r of rooms.slice(0, 2)) {
      if (Array.isArray(r.members) && r.members.some((m) => m.user_id === user?.id)) {
        activityItems.push({
          id: `room-${r.room_code}`,
          kind: 'room',
          title: `Joined room ${r.room_code}`,
          meta: r.problem_title || 'Study room',
          href: `/squad/${r.room_code}`,
          timestamp: r.created_at || new Date(0).toISOString(),
        });
      }
    }
    for (const c of contests.slice(0, 2)) {
      if (c.is_participant) {
        activityItems.push({
          id: `contest-${c.room_code}`,
          kind: 'contest',
          title: c.title || `Contest ${c.room_code}`,
          meta: `${c.status} · ${c.duration_minutes}m`,
          href: `/contest/${c.room_code}`,
          timestamp: c.created_at || new Date(0).toISOString(),
        });
      }
    }
    activityItems.sort((a, b) => new Date(b.timestamp || 0).getTime() - new Date(a.timestamp || 0).getTime());
    const recentActivity = activityItems.slice(0, 5);

    // Pattern proficiency derived from real problems list (matches Dashboard mastery)
    const patMap = new Map<string, { slug: string; name: string; solved: number; total: number }>();
    for (const p of problems) {
      const slug = p.pattern_slug || 'other';
      const entry = patMap.get(slug) || {
        slug,
        name: formatPatternName(p.pattern_name || slug),
        solved: 0,
        total: 0,
      };
      entry.total += 1;
      if (p.solved) entry.solved += 1;
      patMap.set(slug, entry);
    }
    const patternProficiency: ProficiencyRow[] = Array.from(patMap.values()).map((e) => ({
      ...e,
      pct: e.total > 0 ? Math.round((e.solved / e.total) * 100) : 0,
    }));

    // Single recommended topic (first non-completed topic with fewest solved)
    const coreTopics = topics.slice(0, 6);
    const recommendedTopic =
      coreTopics.find((t) => t.solved_count === 0 && t.problem_count > 0) ||
      coreTopics.find((t) => t.solved_count < t.problem_count) ||
      coreTopics[0] ||
      null;

    // Hero continue state
    const latestSub = submissions[0];
    const heroProb =
      (latestSub && problems.find((p) => p.slug === latestSub.problem_slug)) ||
      problems.find((p) => !p.solved) ||
      problems[0] ||
      null;
    const heroTopic =
      topics.find((t) => t.solved_count > 0 && t.solved_count < t.problem_count) ||
      topics[0] ||
      null;
    const nextProb = heroProb
      ? problems.find((p) => !p.solved && p.slug !== heroProb.slug) || null
      : null;

    const heroResume = heroProb
      ? {
          patternName: formatPatternName(heroProb.pattern_name),
          patternSlug: heroProb.pattern_slug,
          problemTitle: heroProb.title,
          problemSlug: heroProb.slug,
          difficulty: heroProb.difficulty,
          estimatedMinutes: estimateMinutes(heroProb.difficulty),
          solvedInTopic: heroTopic?.solved_count || 0,
          totalInTopic: heroTopic?.problem_count || 1,
          progressPct: heroTopic?.problem_count
            ? Math.round((heroTopic.solved_count / heroTopic.problem_count) * 100)
            : 0,
          nextTitle: nextProb?.title || null,
        }
      : null;

    // Deterministic daily problem
    const unsolved = problems.filter((p) => !p.solved);
    const pool = unsolved.length > 0 ? unsolved : problems;
    const daySeed = INITIAL_DAY_SEED;
    const dailyProblem = pool.length > 0 ? pool[daySeed % pool.length] : null;

    const joinedAnyRoom = rooms.some((r) =>
      Array.isArray(r.members) ? r.members.some((m) => m.user_id === user?.id) : false
    );

    const onboardingSteps = [
      {
        id: 'solve',
        label: 'Solve your first problem',
        href: heroProb ? `/problem/${heroProb.slug}` : '/tracks',
        done: totalSolved > 0,
      },
      {
        id: 'squad',
        label: 'Join a squad room',
        href: '/squad',
        done: joinedAnyRoom,
      },
      {
        id: 'mock',
        label: 'Take a mock test',
        href: '/mock',
        done: mockHistory.length > 0,
      },
    ];

    return {
      topics,
      problems,
      submissions,
      rooms,
      mockHistory,
      contests,
      loading,
      error,
      refreshProgress,
      totalProblems,
      totalSolved,
      masteryPct,
      streakCount,
      xp: xpState.xp,
      level: xpState.level,
      xpIntoLevel: xpState.xpIntoLevel,
      levelSize: xpState.levelSize,
      levelCeil: xpState.levelCeil,
      levelProgressPct: xpState.levelProgressPct,
      dailySolvedToday,
      dailyGoalTarget: 2,
      weeklySolvedCount,
      weeklyGoalTarget: 5,
      longestStreak,
      groupedSubmissions: groupSubmissionsByProblem(submissions),
      patternProficiency,
      activityHeatmap,
      recommendedTopicSlug: recommendedTopic?.slug || null,
      recentActivity,
      heroResume,
      dailyProblem,
      onboardingSteps,
    };
  }, [topics, problems, submissions, rooms, mockHistory, contests, loading, error, refreshProgress, user]);

  return <ProgressContext.Provider value={value}>{children}</ProgressContext.Provider>;
}

export function useProgress() {
  const ctx = useContext(ProgressContext);
  if (!ctx) throw new Error('useProgress must be used inside ProgressProvider');
  return ctx;
}
