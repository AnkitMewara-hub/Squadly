import fs from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import {
  computeXpState,
  formatMockScore,
  formatPatternName,
  groupSubmissionsByProblem,
  pluralize,
} from '../utils/format';
import { THEME_KEY, ThemeProvider, useTheme } from '../context/ThemeContext';
import Sidebar from '../components/Sidebar';
import Avatar from '../components/Avatar';
import { QcTooltipProvider } from '../components/ui';

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 1, name: 'Ankit Mishra', username: 'ankit_m', preferred_language: 'Python', streak_count: 3 },
    logout: vi.fn(),
    refreshUser: vi.fn(),
  }),
}));

describe('Formatting & pluralization helpers', () => {
  it('formats pattern names into clean sentence case with spaces', () => {
    expect(formatPatternName('TwoPointers')).toBe('Two pointers');
    expect(formatPatternName('two-pointers')).toBe('Two pointers');
    expect(formatPatternName('SlidingWindow')).toBe('Sliding window');
    expect(formatPatternName('1d-state-dp')).toBe('1D dynamic programming');
    expect(formatPatternName('2d-dp')).toBe('2D dynamic programming');
    expect(formatPatternName('prefix_sum')).toBe('Prefix sum');
    expect(formatPatternName('')).toBe('—');
  });

  it('pluralizes counts accurately', () => {
    expect(pluralize(0, 'participant')).toBe('0 participants');
    expect(pluralize(1, 'problem')).toBe('1 problem');
    expect(pluralize(2, 'problem')).toBe('2 problems');
    expect(pluralize(1, 'chapter')).toBe('1 chapter');
    expect(pluralize(10, 'chapter')).toBe('10 chapters');
  });

  it('groups duplicate submissions by problem with attempt counts', () => {
    const grouped = groupSubmissionsByProblem([
      {
        id: 1,
        problem_slug: 'pair-sum-sorted',
        problem_title: 'Pair Sum in Sorted Array',
        language: 'Python',
        verdict: 'Wrong Answer',
        runtime_ms: 14,
        created_at: '2026-12-20T10:00:00Z',
      },
      {
        id: 2,
        problem_slug: 'pair-sum-sorted',
        problem_title: 'Pair Sum in Sorted Array',
        language: 'Python',
        verdict: 'Accepted',
        runtime_ms: 11,
        created_at: '2026-12-20T10:05:00Z',
      },
      {
        id: 3,
        problem_slug: 'valid-anagram',
        problem_title: 'Valid Anagram',
        language: 'Python',
        verdict: 'Wrong Answer',
        runtime_ms: 18,
        created_at: '2026-12-20T10:03:00Z',
      },
    ]);
    expect(grouped).toHaveLength(2);
    expect(grouped[0].problemSlug).toBe('pair-sum-sorted');
    expect(grouped[0].attemptCount).toBe(2);
    expect(grouped[0].latestStatus).toBe('Accepted');
    expect(grouped[0].runtimeMs).toBe(11);
  });

  it('shows honest mock scores and never 0/200 for unattempted tests', () => {
    expect(formatMockScore(0, 200, 'expired', 0)).toBe('Not attempted');
    expect(formatMockScore(0, 200, 'in_progress', 0)).toBe('In progress');
    expect(formatMockScore(150, 200, 'submitted', 2)).toBe('75% (150/200)');
  });
});

describe('Single-source XP and level selector', () => {
  it('computes consistent XP, level, and intra-level progress', () => {
    const s = computeXpState({
      totalSolved: 1,
      streakCount: 1,
      acceptedSubmissions: 1,
      completedMocks: 0,
    });
    // 120 + 35 + 25 = 180 XP -> Level 1, 180/500 (36%)
    expect(s.xp).toBe(180);
    expect(s.level).toBe(1);
    expect(s.xpIntoLevel).toBe(180);
    expect(s.levelSize).toBe(500);
    expect(s.levelProgressPct).toBe(36);
  });
});

function ThemeHarness() {
  const { theme, toggleTheme } = useTheme();
  return (
    <div>
      <span data-testid="theme">{theme}</span>
      <button type="button" onClick={toggleTheme}>
        Toggle
      </button>
    </div>
  );
}

describe('ThemeProvider', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.className = '';
    document.documentElement.removeAttribute('data-theme');
  });

  it('defaults to dark on <html> and persists light toggle across remount', () => {
    const { unmount } = render(
      <ThemeProvider>
        <ThemeHarness />
      </ThemeProvider>
    );
    expect(screen.getByTestId('theme')).toHaveTextContent('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');

    fireEvent.click(screen.getByRole('button', { name: 'Toggle' }));
    expect(localStorage.getItem(THEME_KEY)).toBe('light');
    expect(document.documentElement.classList.contains('dark')).toBe(false);

    unmount();
    render(
      <ThemeProvider>
        <ThemeHarness />
      </ThemeProvider>
    );
    expect(screen.getByTestId('theme')).toHaveTextContent('light');
  });
});

describe('Shell components use semantic tokens', () => {
  it('Sidebar renders visible Dashboard item and single-line XP progress', () => {
    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <ThemeProvider defaultTheme="dark">
          <QcTooltipProvider>
            <Sidebar
              user={{ name: 'Ankit Mishra', username: 'ankit_m' }}
              collapsed={false}
              onToggleCollapse={vi.fn()}
              level={1}
              xpIntoLevel={180}
              levelSize={500}
              levelProgressPct={36}
            />
          </QcTooltipProvider>
        </ThemeProvider>
      </MemoryRouter>
    );
    expect(screen.getByTestId('sidebar').className).toContain('bg-sidebar');
    expect(screen.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByText('Level 1 · Initiate')).toBeVisible();
    expect(screen.getByText('180/500 XP')).toBeVisible();
  });

  it('Avatar uses restrained semantic surface and text tokens', () => {
    render(<Avatar user={{ name: 'Ankit Mishra', username: 'ankit_m' }} />);
    const el = screen.getByText('AM');
    expect(el.className).toContain('bg-avatar-bg');
    expect(el.className).toContain('text-avatar-fg');
  });
});

describe('Strict design-token gate across src/', () => {
  it('contains zero hardcoded white/black classes, ad-hoc hex colors, gradients, or glows outside src/index.css', () => {
    const srcRoot = path.resolve(process.cwd(), 'src');
    const forbidden =
      /\b(?:bg-white|text-white|bg-black|text-black|ring-white|border-white|shadow-glow)\b|bg-gradient-|linear-gradient\(|radial-gradient\(|#[0-9a-fA-F]{3,8}\b|rgb\(\s*255\s*,\s*255\s*,\s*255\s*\)/i;
    const offenders: string[] = [];

    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          if (entry.name === '__tests__' || entry.name === 'test') continue;
          walk(full);
        } else if (/\.(js|jsx|ts|tsx|css)$/.test(entry.name) && entry.name !== 'index.css') {
          const content = fs.readFileSync(full, 'utf8');
          const m = content.match(forbidden);
          if (m) offenders.push(`${path.relative(srcRoot, full)}: ${m[0]}`);
        }
      }
    };
    walk(srcRoot);
    expect(offenders).toEqual([]);
  });
});
