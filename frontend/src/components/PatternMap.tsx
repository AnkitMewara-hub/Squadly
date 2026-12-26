import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Check, Lock, Play, X } from 'lucide-react';
import { formatPatternName, pluralize } from '../utils/format';
import { DifficultyBadge } from './Badge';
import ProgressRing from './ProgressRing';

export interface PatternNodeItem {
  id?: number;
  slug: string;
  name: string;
  description?: string;
  problem_count: number;
  solved_count: number;
  order_index?: number;
}

export const PATTERN_META: Record<string, { trigger: string; template: string }> = {
  'two-pointers': {
    trigger: 'Sorted array, pair/triplet sum, or monotonic shrink from both ends in O(1) space.',
    template: `l, r = 0, len(nums) - 1\nwhile l < r:\n    cur = nums[l] + nums[r]\n    if cur == target: return [l, r]\n    if cur < target: l += 1\n    else: r -= 1`,
  },
  'sliding-window': {
    trigger: 'Contiguous subarray or substring optimizing sum, length, or distinct count.',
    template: `l = 0\nfor r, x in enumerate(nums):\n    add(x)\n    while invalid():\n        remove(nums[l]); l += 1\n    ans = max(ans, r - l + 1)`,
  },
  'prefix-sum': {
    trigger: 'Repeated range sums or subarrays summing to K with zeros/negatives.',
    template: `pref = {0: 1}; cur = 0\nfor x in nums:\n    cur += x\n    ans += pref.get(cur - k, 0)\n    pref[cur] = pref.get(cur, 0) + 1`,
  },
  'binary-search-arrays': {
    trigger: 'Sorted input or monotonic yes/no predicate over an answer range.',
    template: `lo, hi = 0, len(nums) - 1\nwhile lo <= hi:\n    mid = (lo + hi) // 2\n    if ok(mid): hi = mid - 1\n    else: lo = mid + 1`,
  },
  'kadane-greedy': {
    trigger: 'Single-pass running optimum updated at each index.',
    template: `cur = best = nums[0]\nfor x in nums[1:]:\n    cur = max(x, cur + x)\n    best = max(best, cur)`,
  },
  'intervals-sorting': {
    trigger: 'Sort intervals by start time before merging or detecting overlaps.',
    template: `intervals.sort()\nout = [intervals[0]]\nfor s, e in intervals[1:]:\n    if s <= out[-1][1]: out[-1][1] = max(out[-1][1], e)\n    else: out.append([s, e])`,
  },
  'hashing-frequency': {
    trigger: 'O(1) membership, complement lookup, or anagram frequency counts.',
    template: `seen = {}\nfor i, x in enumerate(nums):\n    if target - x in seen: return [seen[target - x], i]\n    seen[x] = i`,
  },
  'stack-monotonic': {
    trigger: 'Nested brackets or next-greater/smaller element queries.',
    template: `st = []\nfor i, x in enumerate(nums):\n    while st and nums[st[-1]] < x:\n        res[st.pop()] = x\n    st.append(i)`,
  },
};

type NodeState = 'locked' | 'available' | 'in_progress' | 'mastered';

function computeStates(patterns: PatternNodeItem[]): Array<PatternNodeItem & { state: NodeState; pct: number }> {
  let unlocked = true;
  return patterns.map((p, idx) => {
    const pct = p.problem_count > 0 ? Math.round((p.solved_count / p.problem_count) * 100) : 0;
    let state: NodeState;
    if (p.problem_count > 0 && p.solved_count >= p.problem_count) {
      state = 'mastered';
      unlocked = true;
    } else if (p.solved_count > 0) {
      state = 'in_progress';
      unlocked = true;
    } else if (unlocked || idx === 0) {
      state = 'available';
      unlocked = false; // subsequent empty patterns remain available if desired, keep next soft-locked only when >1 unstarted
    } else {
      state = idx <= 1 ? 'available' : 'locked';
    }
    return { ...p, state, pct };
  });
}

interface PatternMapProps {
  patterns: PatternNodeItem[];
  compact?: boolean;
  selectedSlug?: string | null;
  onSelect?: (slug: string) => void;
}

/**
 * Signature QuadCode Pattern Map: vertical spine branching cleanly across levels.
 */
export default function PatternMap({
  patterns,
  compact = false,
  selectedSlug = null,
  onSelect,
}: PatternMapProps) {
  const nodes = useMemo(() => computeStates(patterns), [patterns]);
  if (nodes.length === 0) {
    return (
      <p className="text-[13px] text-text-muted py-4">
        Patterns will appear once this topic finishes loading.
      </p>
    );
  }

  const head = nodes[0];
  const branches = compact ? nodes.slice(1, 5) : nodes.slice(1);

  const renderNode = (node: PatternNodeItem & { state: NodeState; pct: number }) => {
    const selected = selectedSlug === node.slug;
    const isCurrent = node.state === 'in_progress';
    const isMastered = node.state === 'mastered';
    const isLocked = node.state === 'locked';

    const classNames = `group relative w-full text-left flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-[12px] border transition-all duration-150 ${
      selected
        ? 'bg-raised border-accent shadow-node'
        : isCurrent
        ? 'bg-raised border-accent/70 shadow-node'
        : isMastered
        ? 'bg-achievement-soft border-achievement/45 hover:border-achievement'
        : isLocked
        ? 'bg-surface/70 border-border-subtle opacity-75 hover:opacity-100 hover:border-border'
        : 'bg-raised border-border hover:border-border-strong shadow-panel'
    }`;

    const content = (
      <>
        <div className="flex items-center gap-3 min-w-0">
          {isMastered ? (
            <div className="w-7 h-7 rounded-full bg-achievement text-surface-app flex items-center justify-center shrink-0">
              <Check className="w-3.5 h-3.5" strokeWidth={2.5} />
            </div>
          ) : isLocked ? (
            <div className="w-7 h-7 rounded-full bg-surface-overlay border border-border text-text-muted flex items-center justify-center shrink-0">
              <Lock className="w-3.5 h-3.5" strokeWidth={1.6} />
            </div>
          ) : (
            <ProgressRing
              pct={node.pct}
              size={28}
              strokeWidth={2.5}
              tone={isCurrent ? 'accent' : 'easy'}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  isCurrent ? 'bg-accent' : 'bg-border-strong group-hover:bg-accent'
                }`}
              />
            </ProgressRing>
          )}
          <div className="min-w-0">
            <div className="text-[13px] font-medium text-text truncate">
              {formatPatternName(node.name)}
            </div>
            <div className="text-[12px] text-text-muted tabular-nums">
              {isMastered
                ? `Mastered · ${node.solved_count}/${node.problem_count}`
                : isLocked
                ? 'Locked · complete previous'
                : `${node.solved_count}/${node.problem_count} solved`}
            </div>
          </div>
        </div>
        {!compact && (
          <span className="text-[12px] text-text-muted tabular-nums shrink-0">
            {node.pct}%
          </span>
        )}
      </>
    );

    if (onSelect) {
      return (
        <button
          key={node.slug}
          type="button"
          onClick={() => onSelect(node.slug)}
          className={classNames}
        >
          {content}
        </button>
      );
    }

    return (
      <Link key={node.slug} to={`/tracks?pattern=${node.slug}`} className={classNames}>
        {content}
      </Link>
    );
  };

  return (
    <div className="relative flex flex-col items-center gap-0">
      {/* Root / Foundation Node */}
      <div className={compact ? 'w-full' : 'w-full max-w-md'}>{renderNode(head)}</div>

      {branches.length > 0 && (
        <>
          <div className="w-px h-5 bg-border-strong" aria-hidden="true" />
          {/* Branching connector bar on desktop */}
          {branches.length > 1 && (
            <div className="hidden sm:block w-3/4 h-px bg-border-strong" aria-hidden="true" />
          )}
          <div
            className={`w-full grid gap-3 pt-3 sm:pt-4 ${
              branches.length === 1
                ? compact
                  ? 'grid-cols-1'
                  : 'max-w-md grid-cols-1'
                : 'grid-cols-1 sm:grid-cols-2'
            }`}
          >
            {branches.map((node) => (
              <div key={node.slug} className="relative">
                {renderNode(node)}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

/**
 * Side inspector panel opened when clicking a node in the Pattern Map.
 */
export function PatternInspectorDrawer({
  pattern,
  problems,
  onClose,
}: {
  pattern: PatternNodeItem | null;
  problems: Array<{ slug: string; title: string; difficulty: string; solved?: boolean }>;
  onClose: () => void;
}) {
  if (!pattern) return null;
  const meta = PATTERN_META[pattern.slug] || {
    trigger: pattern.description || 'Identify repeated structure and maintain the invariant as you scan.',
    template: '# Apply the pattern invariant across each step\ndef solve(data):\n    pass',
  };
  const firstUnsolved = problems.find((p) => !p.solved) || problems[0];

  return (
    <aside
      aria-label={`${formatPatternName(pattern.name)} details`}
      className="qc-card p-5 space-y-4"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1">
          <h3 className="text-[16px] font-semibold text-text">
            {formatPatternName(pattern.name)}
          </h3>
          <p className="text-[13px] text-text-muted tabular-nums">
            {pattern.solved_count}/{pattern.problem_count} solved · {pluralize(problems.length, 'problem')}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close pattern panel"
          className="p-1 rounded-[8px] text-text-muted hover:text-text hover:bg-overlay"
        >
          <X className="w-4 h-4" strokeWidth={1.5} />
        </button>
      </div>

      <div className="space-y-1.5">
        <div className="text-[12px] font-medium text-text-muted">When to use it</div>
        <p className="text-[13px] text-text-secondary leading-relaxed">{meta.trigger}</p>
      </div>

      <div className="space-y-1.5">
        <div className="text-[12px] font-medium text-text-muted">Core template</div>
        <pre className="p-3 rounded-[8px] bg-surface-app border border-border text-[12px] font-mono text-text overflow-x-auto qc-scroll leading-relaxed">
          {meta.template}
        </pre>
      </div>

      {problems.length > 0 && (
        <div className="space-y-2">
          <div className="text-[12px] font-medium text-text-muted">Problems</div>
          <div className="divide-y divide-border-subtle border border-border rounded-[8px] bg-surface-app overflow-hidden">
            {problems.map((p) => (
              <Link
                key={p.slug}
                to={`/problem/${p.slug}`}
                className="flex items-center justify-between gap-2 px-3 py-2 text-[13px] hover:bg-surface-panel transition-colors duration-150"
              >
                <span className="text-text truncate flex items-center gap-2">
                  {p.solved && <Check className="w-3.5 h-3.5 text-achievement shrink-0" strokeWidth={2.2} />}
                  <span className="truncate">{p.title}</span>
                </span>
                <DifficultyBadge difficulty={p.difficulty} />
              </Link>
            ))}
          </div>
        </div>
      )}

      {firstUnsolved && (
        <Link
          to={`/problem/${firstUnsolved.slug}`}
          className="qc-btn-primary w-full py-2 text-[13px] inline-flex items-center justify-center gap-2"
        >
          <Play className="w-3.5 h-3.5" strokeWidth={1.75} />
          Start pattern
        </Link>
      )}
    </aside>
  );
}
