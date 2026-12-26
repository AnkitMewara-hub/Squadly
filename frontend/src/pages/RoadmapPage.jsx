import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowUpDown, CheckCircle2, Circle, Search } from 'lucide-react';
import api from '../api/client';
import Layout from '../components/Layout';
import PageHeader from '../components/PageHeader';
import ProgressRing from '../components/ProgressRing';
import PatternMap, { PatternInspectorDrawer } from '../components/PatternMap';
import { DifficultyBadge } from '../components/Badge';
import { EmptyState, QcCheckbox, QcSelect, QcTooltip } from '../components/ui';
import { useProgress } from '../context/ProgressContext';
import { useNotifications } from '../context/NotificationContext';
import { formatPatternName, pluralize } from '../utils/format';

const DIFF_ORDER = { Easy: 1, Medium: 2, Hard: 3 };

export default function RoadmapPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { topics, problems, refreshProgress } = useProgress();
  const { pushToast } = useNotifications();

  const [selectedTopicSlug, setSelectedTopicSlug] = useState(searchParams.get('topic') || '');
  const [topicPatterns, setTopicPatterns] = useState([]);
  const [selectedPattern, setSelectedPattern] = useState(searchParams.get('pattern') || 'all');
  const [difficultyFilter, setDifficultyFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortKey, setSortKey] = useState('level');
  const [sortDir, setSortDir] = useState('asc');
  const [activeRowIdx, setActiveRowIdx] = useState(-1);
  const [checkedSlugs, setCheckedSlugs] = useState({});

  useEffect(() => {
    if (!selectedTopicSlug && topics.length > 0) {
      setSelectedTopicSlug(topics[0].slug);
    }
  }, [topics, selectedTopicSlug]);

  useEffect(() => {
    const paramTopic = searchParams.get('topic');
    if (paramTopic) setSelectedTopicSlug(paramTopic);
    const paramPattern = searchParams.get('pattern');
    if (paramPattern) setSelectedPattern(paramPattern);
  }, [searchParams]);

  useEffect(() => {
    if (!selectedTopicSlug) return;
    api
      .get(`/dsa/patterns/${selectedTopicSlug}`)
      .then(({ data }) => setTopicPatterns(Array.isArray(data) ? data : []))
      .catch(() => setTopicPatterns([]));
  }, [selectedTopicSlug]);

  const handleSort = (key) => {
    if (sortKey === key) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  const filteredProblems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = problems.filter((p) => {
      if (selectedPattern !== 'all' && p.pattern_slug !== selectedPattern) return false;
      if (difficultyFilter !== 'all' && p.difficulty !== difficultyFilter) return false;
      if (statusFilter === 'solved' && !p.solved) return false;
      if (statusFilter === 'todo' && p.solved) return false;
      if (q) {
        const hit =
          p.title.toLowerCase().includes(q) ||
          formatPatternName(p.pattern_name).toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      let cmp;
      if (sortKey === 'title') cmp = a.title.localeCompare(b.title);
      else if (sortKey === 'pattern') cmp = a.pattern_name.localeCompare(b.pattern_name);
      else if (sortKey === 'difficulty') cmp = (DIFF_ORDER[a.difficulty] || 0) - (DIFF_ORDER[b.difficulty] || 0);
      else cmp = (a.level || 0) - (b.level || 0);
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return list;
  }, [problems, selectedPattern, difficultyFilter, statusFilter, searchQuery, sortKey, sortDir]);

  const activePatternObj = useMemo(
    () =>
      selectedPattern === 'all'
        ? null
        : topicPatterns.find((p) => p.slug === selectedPattern) || null,
    [selectedPattern, topicPatterns]
  );

  const activePatternProblems = useMemo(
    () => (activePatternObj ? problems.filter((p) => p.pattern_slug === activePatternObj.slug) : []),
    [activePatternObj, problems]
  );

  const handleStartSquad = async (slug) => {
    try {
      const { data } = await api.post('/squad/rooms', { problem_slug: slug });
      await refreshProgress();
      navigate(`/squad/${data.room_code}`);
    } catch (err) {
      pushToast(err?.response?.data?.detail || 'Could not create room.', 'error');
    }
  };

  const handleTableKeyDown = (e) => {
    if (filteredProblems.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveRowIdx((i) => Math.min(filteredProblems.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveRowIdx((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter' && activeRowIdx >= 0) {
      navigate(`/problem/${filteredProblems[activeRowIdx].slug}`);
    }
  };

  const selectedTopic = topics.find((t) => t.slug === selectedTopicSlug);

  return (
    <Layout wide>
      <div className="space-y-8">
        <PageHeader
          title="Pattern tracks"
          description="Follow the ordered pattern map for each topic, then work through the problems table."
        />

        {/* Topics + Interactive Pattern Map + Inspector Drawer */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <nav
            aria-label="Topics"
            className="lg:col-span-3 qc-panel divide-y divide-border-subtle overflow-hidden"
          >
            {topics.map((t) => {
              const active = t.slug === selectedTopicSlug;
              const pct =
                t.problem_count > 0 ? Math.round((t.solved_count / t.problem_count) * 100) : 0;
              return (
                <button
                  key={t.slug}
                  type="button"
                  onClick={() => {
                    setSelectedTopicSlug(t.slug);
                    setSelectedPattern('all');
                    setSearchParams({ topic: t.slug }, { replace: true });
                  }}
                  className={`w-full px-3.5 py-2.5 flex items-center justify-between gap-2.5 text-left text-[13px] transition-colors duration-150 ${
                    active ? 'bg-raised text-text font-medium' : 'text-text-secondary hover:bg-raised/60 hover:text-text'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <ProgressRing pct={pct} size={22} strokeWidth={2} tone={pct >= 100 ? 'achievement' : 'accent'} />
                    <span className="truncate">{t.name}</span>
                  </div>
                  <span className="text-[12px] text-text-muted tabular-nums shrink-0">
                    {t.solved_count}/{t.problem_count}
                  </span>
                </button>
              );
            })}
          </nav>

          <section
            className={`qc-panel p-5 space-y-4 min-w-0 ${
              activePatternObj ? 'lg:col-span-5' : 'lg:col-span-9'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[16px] font-semibold text-text">
                {selectedTopic ? selectedTopic.name : 'Patterns'} map
              </h2>
              {selectedPattern !== 'all' && (
                <button
                  type="button"
                  onClick={() => setSelectedPattern('all')}
                  className="text-[13px] text-accent-text hover:underline"
                >
                  Clear selection
                </button>
              )}
            </div>
            <PatternMap
              patterns={topicPatterns}
              selectedSlug={selectedPattern === 'all' ? null : selectedPattern}
              onSelect={(slug) => setSelectedPattern((prev) => (prev === slug ? 'all' : slug))}
            />
          </section>

          {activePatternObj && (
            <div className="lg:col-span-4 min-w-0">
              <PatternInspectorDrawer
                pattern={activePatternObj}
                problems={activePatternProblems}
                onClose={() => setSelectedPattern('all')}
              />
            </div>
          )}
        </div>

        {/* Sticky-header Problems Table */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-[16px] font-semibold text-text">
              Problems ({pluralize(filteredProblems.length, 'problem')})
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search
                  className="w-3.5 h-3.5 text-text-muted absolute left-2.5 top-1/2 -translate-y-1/2"
                  strokeWidth={1.5}
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter problems"
                  aria-label="Filter problems"
                  className="qc-input pl-8 pr-3 py-1.5 text-[13px] w-44"
                />
              </div>
              <QcSelect
                value={difficultyFilter}
                onValueChange={setDifficultyFilter}
                ariaLabel="Filter by difficulty"
                options={[
                  { value: 'all', label: 'All difficulties' },
                  { value: 'Easy', label: 'Easy' },
                  { value: 'Medium', label: 'Medium' },
                  { value: 'Hard', label: 'Hard' },
                ]}
              />
              <QcSelect
                value={statusFilter}
                onValueChange={setStatusFilter}
                ariaLabel="Filter by status"
                options={[
                  { value: 'all', label: 'All statuses' },
                  { value: 'todo', label: 'Todo' },
                  { value: 'solved', label: 'Solved' },
                ]}
              />
            </div>
          </div>

          {filteredProblems.length === 0 ? (
            <EmptyState
              title="No matching problems."
              description="Adjust your pattern, difficulty, or status filters to see available problems."
              action={
                <button
                  type="button"
                  onClick={() => {
                    setDifficultyFilter('all');
                    setStatusFilter('all');
                    setSearchQuery('');
                    setSelectedPattern('all');
                  }}
                  className="qc-btn-secondary px-3.5 py-1.5 text-[13px]"
                >
                  Reset filters
                </button>
              }
            />
          ) : (
            <div
              className="qc-panel overflow-x-auto qc-scroll max-h-[540px]"
              tabIndex={0}
              onKeyDown={handleTableKeyDown}
              aria-label="Problems table. Use arrow keys and Enter to open a problem."
            >
              <table className="w-full text-left border-collapse min-w-[740px]">
                <thead className="sticky top-0 z-10 bg-surface-overlay border-b border-border text-[12px] font-medium text-text-muted uppercase tracking-wide">
                  <tr>
                    <th className="py-2.5 pl-4 pr-2 w-10">
                      <span className="sr-only">Select</span>
                    </th>
                    <th className="py-2.5 px-2 w-14">Status</th>
                    <th className="py-2.5 px-3">
                      <button type="button" onClick={() => handleSort('title')} className="inline-flex items-center gap-1 hover:text-text">
                        Title <ArrowUpDown className="w-3 h-3" strokeWidth={1.5} />
                      </button>
                    </th>
                    <th className="py-2.5 px-3">
                      <button type="button" onClick={() => handleSort('pattern')} className="inline-flex items-center gap-1 hover:text-text">
                        Pattern <ArrowUpDown className="w-3 h-3" strokeWidth={1.5} />
                      </button>
                    </th>
                    <th className="py-2.5 px-3">
                      <button type="button" onClick={() => handleSort('difficulty')} className="inline-flex items-center gap-1 hover:text-text">
                        Difficulty <ArrowUpDown className="w-3 h-3" strokeWidth={1.5} />
                      </button>
                    </th>
                    <th className="py-2.5 px-3">Acceptance</th>
                    <th className="py-2.5 px-3">Complexity</th>
                    <th className="py-2.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle text-[13px]">
                  {filteredProblems.map((p, idx) => {
                    const rowActive = idx === activeRowIdx;
                    const acceptance = p.attempts > 0 ? `${p.solved ? 100 : 0}%` : null;
                    return (
                      <tr
                        key={p.slug}
                        className={`group transition-colors duration-150 ${
                          rowActive ? 'bg-raised' : 'hover:bg-raised/70'
                        }`}
                      >
                        <td className="py-2.5 pl-4 pr-2">
                          <QcCheckbox
                            checked={!!checkedSlugs[p.slug]}
                            ariaLabel={`Bookmark ${p.title}`}
                            onCheckedChange={(v) => setCheckedSlugs((prev) => ({ ...prev, [p.slug]: v }))}
                          />
                        </td>
                        <td className="py-2.5 px-2">
                          {p.solved ? (
                            <CheckCircle2 className="w-4 h-4 text-achievement" strokeWidth={1.8} aria-label="Solved" />
                          ) : (
                            <Circle className="w-4 h-4 text-border-strong" strokeWidth={1.6} aria-label="Not solved" />
                          )}
                        </td>
                        <td className="py-2.5 px-3 font-medium text-text">
                          <Link to={`/problem/${p.slug}`} className="hover:text-accent-text">
                            {p.title}
                          </Link>
                        </td>
                        <td className="py-2.5 px-3 text-text-secondary">
                          {formatPatternName(p.pattern_name)}
                        </td>
                        <td className="py-2.5 px-3">
                          <DifficultyBadge difficulty={p.difficulty} />
                        </td>
                        <td className="py-2.5 px-3 text-text-muted tabular-nums">
                          {acceptance ? (
                            acceptance
                          ) : (
                            <QcTooltip label="No submission data yet for this problem">
                              <span className="cursor-help border-b border-dotted border-border-strong">
                                No data yet
                              </span>
                            </QcTooltip>
                          )}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[12px] text-text-muted">
                          {p.optimal_complexity || '—'}
                        </td>
                        <td className="py-2.5 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-3">
                            <Link to={`/problem/${p.slug}`} className="text-accent-text font-medium hover:underline">
                              Solve
                            </Link>
                            <button
                              type="button"
                              onClick={() => handleStartSquad(p.slug)}
                              className="text-text-muted hover:text-text transition-opacity duration-150 lg:opacity-0 lg:group-hover:opacity-100 focus:opacity-100"
                            >
                              Squad
                            </button>
                          </div>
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
