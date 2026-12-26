/**
 * Shared formatting, pluralization, and grouping helpers for QuadCode.
 * Keeps copy consistent, honest, and sentence-cased across every route.
 */

const PATTERN_OVERRIDES: Record<string, string> = {
  twopointers: 'Two pointers',
  'two-pointers': 'Two pointers',
  slidingwindow: 'Sliding window',
  'sliding-window': 'Sliding window',
  prefixsum: 'Prefix sum',
  'prefix-sum': 'Prefix sum',
  binarysearch: 'Binary search',
  'binary-search-arrays': 'Binary search',
  kadanegreedy: 'Kadane and greedy',
  'kadane-greedy': 'Kadane and greedy',
  intervalssorting: 'Intervals and sorting',
  'intervals-sorting': 'Intervals and sorting',
  hashingfrequency: 'Hashing and frequency',
  'hashing-frequency': 'Hashing and frequency',
  stringtwopointers: 'String two pointers',
  'string-two-pointers': 'String two pointers',
  stackmonotonic: 'Monotonic stack',
  'stack-monotonic': 'Monotonic stack',
  linkedlistpointers: 'Linked list pointers',
  'linked-list-pointers': 'Linked list pointers',
  treesbst: 'Trees and BST',
  'trees-bst': 'Trees and BST',
  heapstopk: 'Heaps and top K',
  'heaps-top-k': 'Heaps and top K',
  graphgridtraversal: 'Grid traversal',
  'graph-grid-traversal': 'Grid traversal',
  bitmanipulation: 'Bit manipulation',
  'bit-manipulation': 'Bit manipulation',
  dp: 'Dynamic programming',
  '1d-state-dp': '1D dynamic programming',
  '2d-dp': '2D dynamic programming',
  arrays: 'Arrays',
  arraysscore: 'Arrays',
};

/**
 * Formats camelCase, PascalCase, snake_case, or kebab-case pattern names
 * into clean sentence case (e.g. "TwoPointers" -> "Two pointers").
 */
export function formatPatternName(raw: string | null | undefined): string {
  if (!raw) return '—';
  const cleaned = String(raw).trim();
  if (!cleaned) return '—';
  const key = cleaned.toLowerCase().replace(/\s+/g, '');
  if (PATTERN_OVERRIDES[key]) return PATTERN_OVERRIDES[key];
  const kebabKey = cleaned.toLowerCase();
  if (PATTERN_OVERRIDES[kebabKey]) return PATTERN_OVERRIDES[kebabKey];

  const spaced = cleaned
    .replace(/[_-]+/g, ' ')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

/**
 * Sentence-case helper for topic or UI labels.
 */
export function toSentenceCase(raw: string | null | undefined): string {
  if (!raw) return '';
  const s = String(raw).trim();
  if (!s) return '';
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/**
 * Consistent pluralization helper (e.g. "1 problem", "2 problems", "0 participants").
 */
export function pluralize(count: number, singular: string, plural?: string): string {
  const n = Number.isFinite(count) ? count : 0;
  const word = n === 1 ? singular : plural || `${singular}s`;
  return `${n} ${word}`;
}

export interface RawSubmission {
  id: number;
  problem_slug: string;
  problem_title: string;
  language: string;
  verdict: string;
  passed_count?: number;
  total_count?: number;
  runtime_ms?: number;
  approach_note?: string;
  created_at: string;
}

export interface GroupedSubmission {
  problemSlug: string;
  problemTitle: string;
  attemptCount: number;
  latestStatus: string;
  isAccepted: boolean;
  language: string;
  latestAt: string;
  runtimeMs: number | null;
}

/**
 * Groups repeated submissions by problem so History tables avoid duplicate rows.
 */
export function groupSubmissionsByProblem(submissions: RawSubmission[]): GroupedSubmission[] {
  const sorted = [...(submissions || [])].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );
  const map = new Map<string, GroupedSubmission>();
  for (const sub of sorted) {
    const key = sub.problem_slug || sub.problem_title;
    if (!key) continue;
    const existing = map.get(key);
    if (!existing) {
      map.set(key, {
        problemSlug: sub.problem_slug,
        problemTitle: sub.problem_title || sub.problem_slug,
        attemptCount: 1,
        latestStatus: sub.verdict || '—',
        isAccepted: sub.verdict === 'Accepted',
        language: sub.language || '—',
        latestAt: sub.created_at,
        runtimeMs: typeof sub.runtime_ms === 'number' ? sub.runtime_ms : null,
      });
    } else {
      existing.attemptCount += 1;
      if (sub.verdict === 'Accepted') {
        existing.isAccepted = true;
      }
    }
  }
  return Array.from(map.values());
}

/**
 * Formats mock test scores honestly: unattempted tests show "Not attempted" rather than 0/200.
 */
export function formatMockScore(
  score: number | null | undefined,
  maxScore: number | null | undefined,
  status?: string,
  attemptedCount?: number
): string {
  const normalizedStatus = (status || '').toLowerCase();
  if (
    normalizedStatus === 'in_progress' &&
    (!attemptedCount || attemptedCount === 0) &&
    (!score || score === 0)
  ) {
    return 'In progress';
  }
  if ((!attemptedCount || attemptedCount === 0) && (!score || score === 0)) {
    return 'Not attempted';
  }
  if (!maxScore || maxScore <= 0) return '—';
  const pct = Math.round(((score || 0) / maxScore) * 100);
  return `${pct}% (${score || 0}/${maxScore})`;
}

/**
 * Computes consistent relative or short date formatting.
 */
export function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

/**
 * Shared single-source XP and level calculation used across Sidebar, Dashboard, and Profile.
 */
export function computeXpState(input: {
  totalSolved: number;
  streakCount: number;
  acceptedSubmissions: number;
  completedMocks: number;
}) {
  const xp =
    Math.max(0, input.totalSolved) * 120 +
    Math.max(0, input.streakCount) * 35 +
    Math.max(0, input.acceptedSubmissions) * 25 +
    Math.max(0, input.completedMocks) * 150;
  const levelSize = 500;
  const level = Math.floor(xp / levelSize) + 1;
  const levelFloor = (level - 1) * levelSize;
  const levelCeil = level * levelSize;
  const levelProgressPct = Math.max(
    0,
    Math.min(100, Math.round(((xp - levelFloor) / levelSize) * 100))
  );
  return { xp, level, levelFloor, levelCeil, levelProgressPct, xpIntoLevel: xp - levelFloor, levelSize };
}
