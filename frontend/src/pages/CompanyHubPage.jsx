import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/client';
import Layout from '../components/Layout';
import PageHeader from '../components/PageHeader';
import ProgressRing from '../components/ProgressRing';
import { useNotifications } from '../context/NotificationContext';
import { pluralize } from '../utils/format';

const PLANNED_COMPANIES = [
  { slug: 'accenture', name: 'Accenture', summary: 'Pseudocode, arrays, strings, and assessment sets for ASE and AASE roles.' },
  { slug: 'infosys', name: 'Infosys', summary: 'Greedy, dynamic programming, and stdin problems for SE, DSE, and SP roles.' },
  { slug: 'capgemini', name: 'Capgemini', summary: 'Core CS flashcards, pseudocode drills, and timed coding sprints.' },
];

const NOTIFY_KEY = 'qc_company_notify_v1';

export default function CompanyHubPage() {
  const { pushToast } = useNotifications();
  const [tracks, setTracks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notifyList, setNotifyList] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(NOTIFY_KEY) || '[]');
    } catch {
      return [];
    }
  });

  useEffect(() => {
    api
      .get('/company-tracks')
      .then(({ data }) => setTracks(Array.isArray(data) ? data : []))
      .catch(() => setError('Could not load company tracks.'))
      .finally(() => setLoading(false));
  }, []);

  const toggleNotify = (co) => {
    setNotifyList((prev) => {
      const exists = prev.includes(co.slug);
      const next = exists ? prev.filter((s) => s !== co.slug) : [...prev, co.slug];
      try {
        localStorage.setItem(NOTIFY_KEY, JSON.stringify(next));
      } catch {}
      pushToast(exists ? `Notification removed for ${co.name}.` : `You will be notified when ${co.name} launches.`, 'info');
      return next;
    });
  };

  return (
    <Layout>
      <div className="space-y-8">
        <PageHeader
          title="Company prep"
          description="Structured question books matched to real assessment formats."
        />

        {error && (
          <div className="qc-panel p-4 text-[13px] text-hard border-hard/40">{error}</div>
        )}

        {loading ? (
          <div className="qc-skeleton h-40 w-full" />
        ) : (
          <section className="space-y-4">
            {tracks.map((track) => (
              <div
                key={track.slug}
                className="qc-hero-wash p-6 flex flex-col md:flex-row md:items-center justify-between gap-6"
              >
                <div className="flex flex-col sm:flex-row sm:items-center gap-5 min-w-0 max-w-2xl">
                  <ProgressRing
                    pct={track.progress_pct || 0}
                    size={64}
                    strokeWidth={4}
                    tone={track.progress_pct >= 100 ? 'achievement' : 'accent'}
                    label={`${track.name} progress ${track.progress_pct || 0}%`}
                  >
                    <span className="text-[13px] font-semibold text-text tabular-nums">
                      {track.progress_pct || 0}%
                    </span>
                  </ProgressRing>
                  <div className="space-y-2 min-w-0">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h2 className="text-[20px] font-semibold text-text">{track.name}</h2>
                      <span className="text-[12px] text-accent-text font-medium">
                        {(track.tracks || []).join(' · ')}
                      </span>
                    </div>
                    <p className="text-[14px] text-text-secondary leading-relaxed">
                      {track.description}
                    </p>
                    <div className="flex flex-wrap items-center gap-4 text-[13px] text-text-muted tabular-nums">
                      <span>{pluralize(track.chapter_count, 'chapter')}</span>
                      <span>{pluralize(track.mock_count, 'mock set')}</span>
                      <span>
                        {track.solved_count}/{track.total_questions} solved
                      </span>
                    </div>
                  </div>
                </div>
                <div className="shrink-0">
                  <Link
                    to={`/companies/${track.slug}`}
                    className="qc-btn-primary inline-block px-4 py-2.5 text-[13px] text-center"
                  >
                    Continue track
                  </Link>
                </div>
              </div>
            ))}
          </section>
        )}

        <section className="space-y-3 pt-4 border-t border-border">
          <h2 className="text-[16px] font-semibold text-text">Planned</h2>
          <div className="qc-panel divide-y divide-border-subtle overflow-hidden">
            {PLANNED_COMPANIES.map((co) => {
              const subscribed = notifyList.includes(co.slug);
              return (
                <div
                  key={co.slug}
                  className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-[14px] font-medium text-text">{co.name}</div>
                    <div className="text-[13px] text-text-muted">{co.summary}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleNotify(co)}
                    className={`px-3.5 py-1.5 rounded-[8px] text-[13px] font-medium shrink-0 border transition-colors duration-150 ${
                      subscribed
                        ? 'border-accent text-accent-text bg-accent-soft'
                        : 'border-border-strong text-text bg-raised hover:bg-overlay'
                    }`}
                  >
                    {subscribed ? 'Notifying' : 'Notify me'}
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </Layout>
  );
}
