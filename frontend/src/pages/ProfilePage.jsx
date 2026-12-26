import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Camera, Trash2 } from 'lucide-react';
import api from '../api/client';
import Layout from '../components/Layout';
import PageHeader from '../components/PageHeader';
import Avatar from '../components/Avatar';
import { getLevelName } from '../components/ProgressRing';
import { QcSelect, QcTabs, QcTabsContent, QcTabsList, QcTabsTrigger } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useProgress } from '../context/ProgressContext';
import { useNotifications } from '../context/NotificationContext';
import { formatShortDate, pluralize } from '../utils/format';

const HEAT_CLASS = [
  'bg-surface-overlay border-border-subtle',
  'bg-accent/25 border-accent/30',
  'bg-accent/50 border-accent/50',
  'bg-accent/75 border-accent/70',
  'bg-accent border-accent',
];

export default function ProfilePage() {
  const { user, refreshUser } = useAuth();
  const { pushToast } = useNotifications();
  const {
    totalSolved,
    totalProblems,
    masteryPct,
    streakCount,
    longestStreak,
    xp,
    level,
    levelProgressPct,
    patternProficiency,
    activityHeatmap,
    groupedSubmissions,
    refreshProgress,
  } = useProgress();

  const fileInputRef = useRef(null);
  const [name, setName] = useState(user?.name || '');
  const [language, setLanguage] = useState(user?.preferred_language || 'Python');
  const [skillLevel, setSkillLevel] = useState(user?.skill_level || 'Beginner');
  const [college, setCollege] = useState(user?.college || '');
  const [githubUrl, setGithubUrl] = useState(user?.github_url || '');
  const [bio, setBio] = useState(user?.bio || '');

  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [hoveredDay, setHoveredDay] = useState(null);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (!user) return;
    setName(user.name || '');
    setLanguage(user.preferred_language || 'Python');
    setSkillLevel(user.skill_level || 'Beginner');
    setCollege(user.college || '');
    setGithubUrl(user.github_url || '');
    setBio(user.bio || '');
  }, [user]);

  const isDirty = useMemo(() => {
    if (!user) return false;
    return (
      name.trim() !== (user.name || '').trim() ||
      language !== (user.preferred_language || 'Python') ||
      skillLevel !== (user.skill_level || 'Beginner') ||
      college.trim() !== (user.college || '').trim() ||
      githubUrl.trim() !== (user.github_url || '').trim() ||
      bio.trim() !== (user.bio || '').trim()
    );
  }, [user, name, language, skillLevel, college, githubUrl, bio]);

  const weeks = useMemo(() => {
    const cols = [];
    for (let i = 0; i < activityHeatmap.length; i += 7) {
      cols.push(activityHeatmap.slice(i, i + 7));
    }
    return cols;
  }, [activityHeatmap]);

  const handleSave = async (e) => {
    e.preventDefault();
    setFormError('');
    if (!name.trim()) {
      setFormError('Display name is required.');
      return;
    }
    if (githubUrl.trim() && !/^https?:\/\//i.test(githubUrl.trim())) {
      setFormError('GitHub URL must start with https:// or http://.');
      return;
    }
    setSaving(true);
    try {
      await api.patch('/auth/profile', {
        name: name.trim(),
        preferred_language: language,
        skill_level: skillLevel,
        college: college.trim(),
        github_url: githubUrl.trim(),
        bio: bio.trim(),
      });
      await refreshUser();
      await refreshProgress();
      pushToast('Profile saved.', 'success');
    } catch (err) {
      setFormError(err?.response?.data?.detail || 'Could not save profile.');
    } finally {
      setSaving(false);
    }
  };

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      pushToast('Choose an image smaller than 2 MB.', 'error');
      return;
    }
    setUploadingPhoto(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      await api.post('/auth/avatar', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      await refreshUser();
      pushToast('Photo updated.', 'success');
    } catch (err) {
      pushToast(err?.response?.data?.detail || 'Could not upload photo.', 'error');
    } finally {
      setUploadingPhoto(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleRemovePhoto = async () => {
    setUploadingPhoto(true);
    try {
      await api.delete('/auth/avatar');
      await refreshUser();
      pushToast('Photo removed.', 'info');
    } catch {
      pushToast('Could not remove photo.', 'error');
    } finally {
      setUploadingPhoto(false);
    }
  };

  return (
    <Layout>
      <div className="space-y-6">
        <PageHeader title="Profile" description="Track proficiency, review submissions, and manage your workspace defaults." />

        {/* Identity + Level Ring + Key Stats */}
        <section className="qc-card p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-4 min-w-0">
            <Avatar user={user} size="xl" progressPct={levelProgressPct} />
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="text-[20px] font-semibold text-text truncate">{user?.name}</h2>
                <span className="px-2 py-0.5 rounded-[6px] bg-achievement-soft text-achievement text-[12px] font-medium">
                  Level {level} · {getLevelName(level)}
                </span>
              </div>
              <div className="text-[13px] text-text-muted truncate">
                @{user?.username} · {user?.email || '—'} · {user?.preferred_language || 'Python'}
              </div>
              <div className="flex items-center gap-2 pt-1">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handlePhotoUpload}
                />
                <button
                  type="button"
                  disabled={uploadingPhoto}
                  onClick={() => fileInputRef.current?.click()}
                  className="qc-btn-secondary px-2.5 py-1 text-[12px] inline-flex items-center gap-1.5"
                >
                  <Camera className="w-3.5 h-3.5" strokeWidth={1.5} />
                  {uploadingPhoto ? 'Uploading...' : 'Change photo'}
                </button>
                {user?.avatar_url && (
                  <button
                    type="button"
                    disabled={uploadingPhoto}
                    onClick={handleRemovePhoto}
                    className="qc-btn-tertiary px-2 py-1 text-[12px] inline-flex items-center gap-1 text-hard"
                  >
                    <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                    Remove
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 shrink-0">
            <div>
              <div className="text-text-muted text-[12px]">Solved</div>
              <div className="font-semibold text-[22px] text-text tabular-nums leading-tight mt-0.5">
                {totalSolved}/{totalProblems}
              </div>
            </div>
            <div>
              <div className="text-text-muted text-[12px]">Mastery</div>
              <div className="font-semibold text-[22px] text-text tabular-nums leading-tight mt-0.5">
                {totalSolved === 0 ? '—' : `${masteryPct}%`}
              </div>
            </div>
            <div>
              <div className="text-text-muted text-[12px]">Streak</div>
              <div className="font-semibold text-[22px] text-achievement tabular-nums leading-tight mt-0.5">
                {streakCount}d
              </div>
            </div>
            <div>
              <div className="text-text-muted text-[12px]">Total XP</div>
              <div className="font-semibold text-[22px] text-text tabular-nums leading-tight mt-0.5">
                {xp}
              </div>
            </div>
          </div>
        </section>

        {/* Tabbed Profile Sections */}
        <QcTabs defaultValue="overview" className="space-y-6">
          <QcTabsList>
            <QcTabsTrigger value="overview">Overview</QcTabsTrigger>
            <QcTabsTrigger value="submissions">
              Submissions ({groupedSubmissions.length})
            </QcTabsTrigger>
            <QcTabsTrigger value="settings">Settings</QcTabsTrigger>
          </QcTabsList>

          <QcTabsContent value="overview" className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <section className="lg:col-span-6 qc-panel p-5 space-y-4">
              <h2 className="text-[16px] font-semibold text-text">Pattern proficiency</h2>
              {patternProficiency.length === 0 ? (
                <p className="text-[13px] text-text-muted">Solve your first problem to build pattern proficiency.</p>
              ) : (
                <div className="space-y-3">
                  {patternProficiency.map((p) => (
                    <div key={p.slug} className="space-y-1">
                      <div className="flex items-center justify-between text-[13px]">
                        <span className="text-text">{p.name}</span>
                        <span className="text-text-muted tabular-nums">
                          {p.solved}/{p.total} ({p.pct}%)
                        </span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-surface-overlay overflow-hidden">
                        <div className="h-full qc-level-fill" style={{ width: `${p.pct}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="lg:col-span-6 qc-panel p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-[16px] font-semibold text-text">Activity (last 12 weeks)</h2>
                <span className="text-[12px] text-text-muted tabular-nums">
                  Longest streak: {longestStreak}d
                </span>
              </div>
              <div className="overflow-x-auto qc-scroll pb-1">
                <div className="flex gap-1 min-w-max" role="group" aria-label="12-week contribution heatmap">
                  {weeks.map((week, wi) => (
                    <div key={wi} className="grid grid-rows-7 gap-1">
                      {week.map((day) => (
                        <button
                          key={day.date}
                          type="button"
                          aria-label={`${day.label}: ${pluralize(day.count, 'submission')}`}
                          onMouseEnter={() => setHoveredDay(day)}
                          onFocus={() => setHoveredDay(day)}
                          onMouseLeave={() => setHoveredDay(null)}
                          className={`w-3.5 h-3.5 rounded-[3px] border ${HEAT_CLASS[day.level]}`}
                        />
                      ))}
                    </div>
                  ))}
                </div>
              </div>
              <div className="text-[12px] text-text-muted min-h-[18px] tabular-nums">
                {hoveredDay
                  ? `${hoveredDay.label}: ${pluralize(hoveredDay.count, 'submission')}`
                  : 'Hover a square to inspect daily submissions.'}
              </div>
            </section>
          </QcTabsContent>

          <QcTabsContent value="submissions">
            {groupedSubmissions.length === 0 ? (
              <div className="qc-panel p-6 text-[13px] text-text-muted">No submissions recorded yet.</div>
            ) : (
              <div className="qc-panel overflow-x-auto qc-scroll">
                <table className="w-full text-left border-collapse min-w-[600px]">
                  <thead className="bg-surface-overlay border-b border-border text-[12px] font-medium text-text-muted uppercase tracking-wide">
                    <tr>
                      <th className="py-2.5 px-4">Problem</th>
                      <th className="py-2.5 px-3">Attempts</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3">Language</th>
                      <th className="py-2.5 px-3">Runtime</th>
                      <th className="py-2.5 px-4 text-right">Last attempt</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle text-[13px]">
                    {groupedSubmissions.slice(0, 20).map((row) => (
                      <tr key={row.problemSlug} className="hover:bg-raised/60">
                        <td className="py-2.5 px-4 font-medium text-text">
                          <Link to={`/problem/${row.problemSlug}`} className="hover:text-accent-text">
                            {row.problemTitle}
                          </Link>
                        </td>
                        <td className="py-2.5 px-3 text-text-muted tabular-nums">{row.attemptCount}</td>
                        <td className={`py-2.5 px-3 font-medium ${row.latestStatus === 'Accepted' ? 'text-easy' : 'text-hard'}`}>
                          {row.latestStatus}
                        </td>
                        <td className="py-2.5 px-3 text-text-muted">{row.language}</td>
                        <td className="py-2.5 px-3 font-mono text-[12px] text-text-muted">
                          {row.runtimeMs !== null ? `${row.runtimeMs}ms` : '—'}
                        </td>
                        <td className="py-2.5 px-4 text-right text-text-muted tabular-nums">
                          {formatShortDate(row.latestAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </QcTabsContent>

          <QcTabsContent value="settings">
            <form onSubmit={handleSave} className="qc-panel p-6 space-y-4 max-w-2xl">
              {formError && (
                <div role="alert" className="p-3 rounded-[8px] border border-hard/40 bg-hard/10 text-[13px] text-hard">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label htmlFor="prof-name" className="block text-[13px] font-medium text-text">
                    Display name
                  </label>
                  <input
                    id="prof-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="qc-input w-full px-3 py-2 text-[14px]"
                  />
                </div>

                <div className="space-y-1">
                  <label htmlFor="prof-lang" className="block text-[13px] font-medium text-text">
                    Default language
                  </label>
                  <QcSelect
                    id="prof-lang"
                    value={language}
                    onValueChange={setLanguage}
                    ariaLabel="Default language"
                    className="w-full"
                    options={[
                      { value: 'Python', label: 'Python' },
                      { value: 'C++', label: 'C++' },
                      { value: 'Java', label: 'Java' },
                    ]}
                  />
                </div>

                <div className="space-y-1">
                  <label htmlFor="prof-level" className="block text-[13px] font-medium text-text">
                    Skill level
                  </label>
                  <QcSelect
                    id="prof-level"
                    value={skillLevel}
                    onValueChange={setSkillLevel}
                    ariaLabel="Skill level"
                    className="w-full"
                    options={[
                      { value: 'Beginner', label: 'Beginner' },
                      { value: 'Intermediate', label: 'Intermediate' },
                      { value: 'Advanced', label: 'Advanced' },
                    ]}
                  />
                </div>

                <div className="space-y-1">
                  <label htmlFor="prof-college" className="block text-[13px] font-medium text-text">
                    College or company
                  </label>
                  <input
                    id="prof-college"
                    type="text"
                    value={college}
                    onChange={(e) => setCollege(e.target.value)}
                    className="qc-input w-full px-3 py-2 text-[14px]"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label htmlFor="prof-github" className="block text-[13px] font-medium text-text">
                  GitHub URL
                </label>
                <input
                  id="prof-github"
                  type="url"
                  value={githubUrl}
                  onChange={(e) => setGithubUrl(e.target.value)}
                  placeholder="https://github.com/username"
                  className="qc-input w-full px-3 py-2 text-[14px]"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="prof-bio" className="block text-[13px] font-medium text-text">
                  Bio
                </label>
                <textarea
                  id="prof-bio"
                  rows={3}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  className="qc-input w-full px-3 py-2 text-[14px]"
                />
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={!isDirty || saving}
                  className="qc-btn-primary px-4 py-2 text-[13px]"
                >
                  {saving ? 'Saving...' : 'Save changes'}
                </button>
              </div>
            </form>
          </QcTabsContent>
        </QcTabs>
      </div>
    </Layout>
  );
}
