import fs from 'node:fs';
import path from 'node:path';
import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const ARTIFACTS_DIR = path.resolve(process.cwd(), 'test-artifacts');
fs.mkdirSync(ARTIFACTS_DIR, { recursive: true });

const MOCK_USER = {
  id: 42,
  name: 'Ankit Mishra',
  username: 'ankit_m',
  email: 'ankit@gmail.com',
  avatar_url: null,
  preferred_language: 'Python',
  skill_level: 'Beginner',
  streak_count: 3,
  college: 'IIT Demo',
  github_url: 'https://github.com/ankit',
  bio: 'Preparing for placements.',
  is_verified: true,
};

const MOCK_TOPICS = [
  { id: 1, name: 'Arrays', slug: 'arrays', description: 'Two pointers, sliding window and prefix sums.', order_index: 1, pattern_count: 3, problem_count: 6, solved_count: 1 },
  { id: 2, name: 'Strings & Hashing', slug: 'strings-hashing', description: 'Frequency maps and palindrome scans.', order_index: 2, pattern_count: 2, problem_count: 4, solved_count: 0 },
  { id: 3, name: 'Stack & Queue', slug: 'stack-queue', description: 'Monotonic stacks and bracket matching.', order_index: 3, pattern_count: 1, problem_count: 2, solved_count: 0 },
  { id: 4, name: 'Linked Lists', slug: 'linked-lists', description: 'Reversal and cycle detection pointers.', order_index: 4, pattern_count: 1, problem_count: 2, solved_count: 0 },
  { id: 5, name: 'Trees & Heaps', slug: 'trees-heaps', description: 'DFS bounds and Top-K queries.', order_index: 5, pattern_count: 2, problem_count: 3, solved_count: 0 },
  { id: 6, name: 'Graphs & Matrices', slug: 'graphs-matrices', description: 'Grid BFS and DFS traversal.', order_index: 6, pattern_count: 1, problem_count: 2, solved_count: 0 },
];

const MOCK_PATTERNS = [
  { id: 1, topic_id: 1, topic_slug: 'arrays', name: 'Two pointers', slug: 'two-pointers', description: 'Opposite-end scans on sorted arrays.', order_index: 1, problem_count: 3, solved_count: 1 },
  { id: 2, topic_id: 1, topic_slug: 'arrays', name: 'Sliding window', slug: 'sliding-window', description: 'Contiguous subarray bounds.', order_index: 2, problem_count: 3, solved_count: 0 },
];

const MOCK_PROBLEMS = [
  { id: 1, title: 'Pair Sum in Sorted Array', slug: 'pair-sum-sorted', level: 1, difficulty: 'Easy', optimal_complexity: 'O(n) time, O(1) space', pattern_slug: 'two-pointers', pattern_name: 'TwoPointers', solved: true, attempts: 2 },
  { id: 2, title: 'Container With Most Water', slug: 'container-most-water', level: 2, difficulty: 'Medium', optimal_complexity: 'O(n) time, O(1) space', pattern_slug: 'two-pointers', pattern_name: 'TwoPointers', solved: false, attempts: 0 },
  { id: 3, title: 'Max Sum Subarray of Size K', slug: 'max-sum-subarray-k', level: 1, difficulty: 'Easy', optimal_complexity: 'O(n) time, O(1) space', pattern_slug: 'sliding-window', pattern_name: 'SlidingWindow', solved: false, attempts: 0 },
];

const MOCK_PROBLEM_DETAIL = {
  id: 1,
  title: 'Pair Sum in Sorted Array',
  slug: 'pair-sum-sorted',
  level: 1,
  difficulty: 'Easy',
  optimal_complexity: 'O(n) time, O(1) space',
  pattern_slug: 'two-pointers',
  pattern_name: 'TwoPointers',
  solved: true,
  statement: 'Given a 1-indexed sorted array numbers and a target, return indices of two numbers that add up to target.',
  constraints: '2 <= numbers.length <= 3 * 10^4\n-1000 <= numbers[i] <= 1000',
  hints: ['Start one pointer at each end.', 'Move the pointer that moves the sum closer to target.'],
  sample_cases: [
    { input: { numbers: [2, 7, 11, 15], target: 9 }, expected: [1, 2], explanation: '2 + 7 = 9' },
  ],
  starter_code: {
    Python: 'def solve(numbers, target):\n    return [1, 2]\n',
    'C++': '// C++ starter\n',
    Java: '// Java starter\n',
  },
};

const MOCK_ROOMS = [
  {
    id: 1,
    room_code: 'QC101A',
    problem_title: 'Pair Sum in Sorted Array',
    pattern_name: 'TwoPointers',
    difficulty: 'Easy',
    member_count: 2,
    max_members: 4,
    host_username: 'ankit_m',
    status: 'waiting',
    members: [
      { user_id: 42, name: 'Ankit Mishra', username: 'ankit_m', approach_submitted: false },
      { user_id: 99, name: 'Riya Verma', username: 'riya_v', approach_submitted: false },
    ],
    messages: [],
    problem_slug: 'pair-sum-sorted',
  },
  {
    id: 2,
    room_code: 'QC202B',
    problem_title: 'Container With Most Water',
    pattern_name: 'TwoPointers',
    difficulty: 'Medium',
    member_count: 1,
    max_members: 4,
    host_username: 'dev_p',
    status: 'waiting',
    members: [{ user_id: 77, name: 'Dev Patel', username: 'dev_p', approach_submitted: false }],
    messages: [],
    problem_slug: 'container-most-water',
  },
];

const MOCK_COMPANY_TRACKS = [
  {
    id: 1,
    slug: 'tcs-nqt',
    name: 'TCS NQT',
    tracks: ['Ninja', 'Digital', 'Prime'],
    description: 'Raw stdin parsing drills, classic PYQs, Digital/Prime DSA, flashcards, and 3 timed mocks.',
    total_questions: 160,
    solved_count: 2,
    review_count: 1,
    progress_pct: 1,
    chapter_count: 10,
    mock_count: 3,
  },
];

const MOCK_COMPANY_DETAIL = {
  ...MOCK_COMPANY_TRACKS[0],
  chapters: [
    {
      id: 1,
      chapter_number: 0,
      title: 'TCS I/O Parsing Drills',
      subtitle: 'Master stdin parsing and exact stdout formatting.',
      is_interview_only: false,
      total_count: 1,
      solved_count: 1,
      questions: [
        {
          id: 101,
          code: 'Q0.1',
          title: 'Read N integers and print sum',
          role_tag: 'Ninja',
          pattern_tag: 'Stdin parsing',
          difficulty: 'Easy',
          complexity_target: 'O(n) | O(1)',
          description: 'Read N followed by N integers.',
          is_stdin_mode: true,
          has_runnable_tests: true,
          status: 'solved',
        },
      ],
    },
  ],
  mock_sets: [
    {
      id: 1,
      code: 'MOCK-1',
      title: 'TCS NQT Mock Set 1',
      subtitle: 'Vehicles & Wheels + Cruise Ship',
      role_target: 'Ninja / Digital',
      duration_minutes: 75,
      question_codes: ['Q6.1', 'Q6.2'],
      questions: [],
    },
  ],
};

function luminance(color: string): number {
  const m = color.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  if (!m) return -1;
  const [r, g, b] = [Number(m[1]), Number(m[2]), Number(m[3])].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

async function setupMocks(page: Page, initialTheme: 'dark' | 'light' = 'dark', authenticated = true) {
  await page.addInitScript(
    ({ theme, auth }) => {
      if (auth) localStorage.setItem('quadcode_token', 'fake-e2e-jwt');
      else localStorage.removeItem('quadcode_token');
      if (!sessionStorage.getItem('__qc_theme_init')) {
        localStorage.setItem('quadcode_theme_v4', theme);
        sessionStorage.setItem('__qc_theme_init', '1');
      }
    },
    { theme: initialTheme, auth: authenticated }
  );

  await page.route('**/auth/login', (r) =>
    r.fulfill({ json: { access_token: 'fake-e2e-jwt', user: MOCK_USER } })
  );
  await page.route('**/auth/me', (r) =>
    authenticated ? r.fulfill({ json: MOCK_USER }) : r.fulfill({ status: 401, json: { detail: 'Unauthorized' } })
  );
  await page.route('**/auth/profile', (r) => r.fulfill({ json: { ...MOCK_USER, ...JSON.parse(r.request().postData() || '{}') } }));
  await page.route('**/dsa/topics', (r) => r.fulfill({ json: MOCK_TOPICS }));
  await page.route('**/dsa/patterns/*', (r) => r.fulfill({ json: MOCK_PATTERNS }));
  await page.route('**/dsa/problems', (r) => r.fulfill({ json: MOCK_PROBLEMS }));
  await page.route('**/dsa/problem/*', (r) => r.fulfill({ json: MOCK_PROBLEM_DETAIL }));
  await page.route('**/company-tracks', (r) => r.fulfill({ json: MOCK_COMPANY_TRACKS }));
  await page.route('**/company-tracks/tcs-nqt', (r) => r.fulfill({ json: MOCK_COMPANY_DETAIL }));
  await page.route('**/judge/run', (r) =>
    r.fulfill({
      json: {
        verdict: 'Accepted',
        passed_count: 1,
        total_count: 1,
        runtime_ms: 4,
        results: [{ case_index: 1, input: { numbers: [2, 7, 11, 15], target: 9 }, expected: [1, 2], actual: [1, 2], passed: true, is_hidden: false, stdout: '' }],
      },
    })
  );
  await page.route('**/judge/submit', (r) =>
    r.fulfill({
      json: {
        verdict: 'Accepted',
        passed_count: 3,
        total_count: 3,
        runtime_ms: 6,
        results: [{ case_index: 1, input: { numbers: [2, 7, 11, 15], target: 9 }, expected: [1, 2], actual: [1, 2], passed: true, is_hidden: false, stdout: '' }],
      },
    })
  );
  await page.route('**/judge/submissions**', (r) =>
    r.fulfill({
      json: [
        { id: 1, problem_slug: 'pair-sum-sorted', problem_title: 'Pair Sum in Sorted Array', language: 'Python', verdict: 'Wrong Answer', passed_count: 2, total_count: 3, runtime_ms: 11, created_at: new Date(Date.now() - 60000).toISOString() },
        { id: 2, problem_slug: 'pair-sum-sorted', problem_title: 'Pair Sum in Sorted Array', language: 'Python', verdict: 'Accepted', passed_count: 3, total_count: 3, runtime_ms: 9, created_at: new Date().toISOString() },
      ],
    })
  );
  await page.route('**/accounts.google.com/**', (r) => r.abort());
  await page.route('**/ssl.gstatic.com/**', (r) => r.abort());
  await page.route('**/squad/rooms/*', (r) => r.fulfill({ json: { ...MOCK_ROOMS[0], room_code: r.request().url().split('/').pop() } }));
  await page.route('**/squad/rooms/*/join', (r) => r.fulfill({ json: { joined: true, message: 'Joined' } }));
  await page.route('**/squad/rooms', (r) => {
    if (r.request().method() === 'POST') {
      return r.fulfill({ status: 201, json: { ...MOCK_ROOMS[0], room_code: 'NEW777' } });
    }
    return r.fulfill({ json: MOCK_ROOMS });
  });
  await page.route('**/squad/notifications/pending', (r) => r.fulfill({ json: { invites: [], join_requests: [], outgoing_requests: [] } }));
  await page.route('**/contest/*', (r) =>
    r.fulfill({ json: { id: 2, room_code: 'CNT222', title: 'New round', status: 'waiting', remaining_seconds: 2700, is_host: true, problems: [MOCK_PROBLEM_DETAIL], participants: [{ user_id: 42, username: 'ankit_m', solved_count: 0, total_penalty_minutes: 0 }] } })
  );
  await page.route('**/contest/list', (r) =>
    r.fulfill({
      json: [{ id: 1, room_code: 'CNT111', title: 'Friday round', duration_minutes: 45, problem_count: 2, participant_count: 0, status: 'waiting', remaining_seconds: 2700, is_participant: false, is_host: true, created_at: new Date().toISOString() }],
    })
  );
  await page.route('**/contest/create', (r) =>
    r.fulfill({ status: 201, json: { id: 2, room_code: 'CNT222', title: 'New round', status: 'waiting', remaining_seconds: 2700, is_host: true, problems: [MOCK_PROBLEM_DETAIL], participants: [{ user_id: 42, username: 'ankit_m', solved_count: 0, total_penalty_minutes: 0 }] } })
  );
  await page.route('**/mock-test/*', (r) =>
    r.fulfill({ json: { id: 6, title: 'Placement coding mock', status: 'in_progress', remaining_seconds: 3600, problems: [MOCK_PROBLEM_DETAIL], attempts: [] } })
  );
  await page.route('**/mock-test/active', (r) => r.fulfill({ json: null }));
  await page.route('**/mock-test/history', (r) =>
    r.fulfill({
      json: [{ id: 5, title: 'Placement coding mock', started_at: new Date().toISOString(), duration_minutes: 60, score: 0, total_possible_score: 200, status: 'expired', attempts: [] }],
    })
  );
  await page.route('**/mock-test/start', (r) =>
    r.fulfill({ json: { id: 6, title: 'Placement coding mock', status: 'in_progress', remaining_seconds: 3600, problems: [MOCK_PROBLEM_DETAIL], attempts: [] } })
  );
  await page.route('**/match/queue/status', (r) => r.fulfill({ json: { status: 'idle', duo_searching_total: 0, squad_searching_total: 0 } }));
  await page.route('**/ws/**', (r) => r.abort());
}

const ROUTES = [
  { name: 'login', path: '/login', auth: false },
  { name: 'dashboard', path: '/dashboard', auth: true },
  { name: 'tracks', path: '/tracks', auth: true },
  { name: 'problem', path: '/problem/pair-sum-sorted', auth: true },
  { name: 'company', path: '/company', auth: true },
  { name: 'squad', path: '/squad', auth: true },
  { name: 'contest', path: '/contest', auth: true },
  { name: 'mock', path: '/mock', auth: true },
  { name: 'profile', path: '/profile', auth: true },
];

for (const theme of ['dark', 'light'] as const) {
  for (const route of ROUTES) {
    test(`[${theme}] ${route.name} renders cleanly, passes axe, and saves screenshot`, async ({ page }) => {
      const consoleErrors: string[] = [];
      page.on('console', (m) => {
        if (m.type() === 'error') consoleErrors.push(m.text());
      });

      await page.setViewportSize({ width: 1280, height: 800 });
      await setupMocks(page, theme, route.auth);
      await page.goto(route.path, { waitUntil: 'networkidle' });

      // Theme polarity shared across html / shell / sidebar / topbar
      const lum = await page.evaluate(() => ({
        hasDark: document.documentElement.classList.contains('dark'),
        bodyBg: getComputedStyle(document.body).backgroundColor,
      }));
      expect(lum.hasDark).toBe(theme === 'dark');
      if (theme === 'dark') expect(luminance(lum.bodyBg)).toBeLessThan(0.12);
      else expect(luminance(lum.bodyBg)).toBeGreaterThan(0.8);

      if (route.name === 'login') {
        await expect(page.getByRole('button', { name: /Continue with Google/i })).toBeVisible();
      }
      if (route.name === 'tracks') {
        await expect(page.getByTestId('sidebar')).toBeVisible();
      }

      // Axe accessibility check (0 serious / critical violations)
      const axe = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
        .analyze();
      const blocking = axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
      if (blocking.length > 0) {
        console.log(`AXE FAIL [${theme}] ${route.name}:`, JSON.stringify(blocking, null, 2));
      }
      expect(blocking).toEqual([]);

      await page.screenshot({
        path: path.join(ARTIFACTS_DIR, `${route.name}-${theme}-1280.png`),
        fullPage: true,
      });

      const realErrors = consoleErrors.filter(
        (e) =>
          !e.includes('fonts.googleapis') &&
          !e.includes('fonts.gstatic') &&
          !e.includes('accounts.google.com') &&
          !e.includes('ssl.gstatic.com') &&
          !e.includes('GSI_LOGGER') &&
          !e.includes('ERR_FAILED') &&
          !e.includes('WebSocket') &&
          !e.includes('cdn.jsdelivr') &&
          !e.includes('monaco')
      );
      expect(realErrors).toEqual([]);
    });
  }
}

test('Responsive check at 390px and 1920px', async ({ page }) => {
  await setupMocks(page, 'dark', true);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/dashboard', { waitUntil: 'networkidle' });
  await expect(page.getByTestId('stats-strip')).toBeVisible();
  await page.screenshot({ path: path.join(ARTIFACTS_DIR, 'dashboard-dark-390.png'), fullPage: true });

  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto('/dashboard', { waitUntil: 'networkidle' });
  await expect(page.getByTestId('stats-strip')).toBeVisible();
  await page.screenshot({ path: path.join(ARTIFACTS_DIR, 'dashboard-dark-1920.png'), fullPage: true });
});

test('Core user flows: login, theme toggle, palette, workspace, squad, contest, mock, profile', async ({ page }) => {
  test.setTimeout(90000);
  await page.setViewportSize({ width: 1280, height: 800 });
  await setupMocks(page, 'dark', true);

  // Dashboard -> Command palette -> Tracks (sidebar visible!)
  await page.goto('/dashboard', { waitUntil: 'networkidle' });
  await expect(page.getByTestId('sidebar').getByText('Level 1 · Initiate')).toBeVisible();
  await expect(page.getByTestId('stats-strip').getByText('Level 1 · Initiate')).toBeVisible();
  await expect(page.getByText('250/500 XP')).toBeVisible();
  await page.getByTestId('cmd-palette-trigger').click();
  await expect(page.getByTestId('command-palette')).toBeVisible();
  await page.keyboard.press('Escape');

  await page.goto('/tracks', { waitUntil: 'networkidle' });
  await expect(page.getByTestId('sidebar')).toBeVisible();

  // Theme toggle persists
  await page.getByTestId('theme-toggle').click();
  await page.reload({ waitUntil: 'networkidle' });
  expect(await page.evaluate(() => document.documentElement.classList.contains('dark'))).toBe(false);
  await page.getByTestId('theme-toggle').click();

  // Workspace: run and submit
  await page.goto('/problem/pair-sum-sorted', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Run' }).click();
  await expect(page.getByText(/Accepted/i)).toBeVisible();
  await page.getByRole('button', { name: 'Submit' }).click();
  await expect(page.getByText(/Complexity self-check/i)).toBeVisible();

  // Squad: join by code & create room
  await page.goto('/squad', { waitUntil: 'networkidle' });
  await page.getByLabel('Join with room code').fill('QC101A');
  await page.getByRole('button', { name: 'Join', exact: true }).first().click();
  await page.waitForURL('**/squad/QC101A');
  await page.goto('/squad', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Create room' }).click();
  await page.waitForURL('**/squad/NEW777');

  // Contest: create
  await page.goto('/contest', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Create contest' }).click();
  await page.waitForURL('**/contest/CNT222');

  // Mock: honest Not attempted shown + start test
  await page.goto('/mock', { waitUntil: 'networkidle' });
  await expect(page.getByText('Not attempted')).toBeVisible();
  await page.getByRole('button', { name: 'Start mock test' }).click();
  await page.waitForURL('**/mock-test/6');

  // Profile: tabs + save button dirty state
  await page.goto('/profile', { waitUntil: 'networkidle' });
  await page.getByRole('tab', { name: 'Settings' }).click();
  const saveBtn = page.getByRole('button', { name: 'Save changes' });
  await expect(saveBtn).toBeDisabled();
  await page.getByLabel('Display name').fill('Ankit M');
  await expect(saveBtn).toBeEnabled();
  await saveBtn.click();
});
