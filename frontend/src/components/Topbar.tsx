import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  Check,
  ChevronDown,
  Flame,
  LogOut,
  Menu,
  Moon,
  Search,
  Sun,
  UserCircle2,
  X,
} from 'lucide-react';
import api from '../api/client';
import Avatar from './Avatar';
import BrandMark from './BrandMark';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useNotifications } from '../context/NotificationContext';
import { useProgress } from '../context/ProgressContext';
import { formatPatternName } from '../utils/format';

const LANGUAGES = ['Python', 'C++', 'Java'];

const PAGE_LINKS = [
  { label: 'Dashboard', to: '/dashboard', meta: 'Page' },
  { label: 'Pattern tracks', to: '/tracks', meta: 'Page' },
  { label: 'Company prep', to: '/company', meta: 'Page' },
  { label: 'Squad rooms', to: '/squad', meta: 'Page' },
  { label: 'Timed contests', to: '/contest', meta: 'Page' },
  { label: 'Mock tests', to: '/mock', meta: 'Page' },
  { label: 'Profile', to: '/profile', meta: 'Page' },
];

function getBreadcrumb(pathname: string): { section: string; page: string } {
  if (pathname === '/dashboard') return { section: 'Learn', page: 'Dashboard' };
  if (pathname === '/tracks' || pathname === '/roadmap') return { section: 'Learn', page: 'Pattern tracks' };
  if (pathname.startsWith('/company') || pathname.startsWith('/companies')) {
    return { section: 'Learn', page: 'Company prep' };
  }
  if (pathname.startsWith('/problem/') || pathname.startsWith('/workspace/')) {
    return { section: 'Practice', page: 'Workspace' };
  }
  if (pathname.startsWith('/squad')) return { section: 'Collaborate', page: 'Squad rooms' };
  if (pathname.startsWith('/contest')) return { section: 'Practice', page: 'Timed contests' };
  if (pathname.startsWith('/mock')) return { section: 'Practice', page: 'Mock tests' };
  if (pathname === '/profile') return { section: 'Account', page: 'Profile' };
  return { section: 'QuadCode', page: 'Home' };
}

interface TopbarProps {
  showSidebar: boolean;
  onOpenMobile: () => void;
}

export default function Topbar({ showSidebar, onOpenMobile }: TopbarProps) {
  const { user, logout, refreshUser } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const { problems, rooms, contests, patternProficiency, streakCount } = useProgress();
  const {
    invites,
    joinRequests,
    totalPending,
    acceptInvite,
    declineInvite,
    approveJoinRequest,
    declineJoinRequest,
    pushToast,
  } = useNotifications();

  const location = useLocation();
  const navigate = useNavigate();
  const crumb = getBreadcrumb(location.pathname);

  const [showBell, setShowBell] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showLangMenu, setShowLangMenu] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const paletteInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen(true);
        requestAnimationFrame(() => paletteInputRef.current?.focus());
      } else if (e.key === 'Escape') {
        setPaletteOpen(false);
        setShowBell(false);
        setShowProfileMenu(false);
        setShowLangMenu(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const paletteResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const out: Array<{ label: string; meta: string; to: string; kind: string }> = [];

    const matchPages = PAGE_LINKS.filter((p) => !q || p.label.toLowerCase().includes(q));
    matchPages.forEach((p) => out.push({ ...p, kind: 'page' }));

    const matchPatterns = patternProficiency
      .filter((p) => !q || p.name.toLowerCase().includes(q))
      .slice(0, q ? 5 : 2);
    matchPatterns.forEach((p) =>
      out.push({
        label: p.name,
        meta: `Pattern · ${p.solved}/${p.total} solved`,
        to: `/tracks?pattern=${p.slug}`,
        kind: 'pattern',
      })
    );

    const matchProblems = problems
      .filter(
        (p) =>
          !q ||
          p.title.toLowerCase().includes(q) ||
          formatPatternName(p.pattern_name).toLowerCase().includes(q) ||
          p.difficulty.toLowerCase().includes(q)
      )
      .slice(0, q ? 8 : 5);
    matchProblems.forEach((p) =>
      out.push({
        label: p.title,
        meta: `${formatPatternName(p.pattern_name)} · ${p.difficulty}`,
        to: `/problem/${p.slug}`,
        kind: 'problem',
      })
    );

    const matchRooms = rooms
      .filter(
        (r) =>
          !q ||
          r.room_code.toLowerCase().includes(q) ||
          (r.problem_title || '').toLowerCase().includes(q)
      )
      .slice(0, 4);
    matchRooms.forEach((r) =>
      out.push({
        label: `${r.room_code} · ${r.problem_title}`,
        meta: `Room · ${r.member_count}/${r.max_members} seats`,
        to: `/squad/${r.room_code}`,
        kind: 'room',
      })
    );

    const matchContests = (contests || [])
      .filter(
        (c) =>
          !q ||
          (c.title || '').toLowerCase().includes(q) ||
          (c.room_code || '').toLowerCase().includes(q)
      )
      .slice(0, 3);
    matchContests.forEach((c) =>
      out.push({
        label: c.title || c.room_code,
        meta: `Contest · ${c.room_code} · ${c.duration_minutes}m`,
        to: `/contest/${c.room_code}`,
        kind: 'contest',
      })
    );

    return out;
  }, [searchQuery, problems, patternProficiency, rooms, contests]);

  const handlePaletteEnter = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return;
    const raw = searchQuery.trim().toUpperCase();
    if (/^[A-Z0-9]{6}$/.test(raw)) {
      setPaletteOpen(false);
      setSearchQuery('');
      navigate(`/squad/${raw}`);
    } else if (paletteResults[0]) {
      setPaletteOpen(false);
      setSearchQuery('');
      navigate(paletteResults[0].to);
    }
  };

  const handleLanguageChange = async (lang: string) => {
    setShowLangMenu(false);
    if (!user || lang === user.preferred_language) return;
    try {
      await api.patch('/auth/profile', { preferred_language: lang });
      await refreshUser();
      pushToast(`Language updated to ${lang}.`, 'success');
    } catch {
      pushToast('Could not update language.', 'error');
    }
  };

  const handleLogout = async () => {
    setShowProfileMenu(false);
    await logout();
    navigate('/login');
  };

  return (
    <>
      <header
        data-testid="topbar"
        className="sticky top-0 z-20 h-[52px] px-4 lg:px-6 flex items-center justify-between gap-4 bg-topbar text-text border-b border-border"
      >
        <div className="flex items-center gap-3 min-w-0">
          {showSidebar ? (
            <button
              type="button"
              onClick={onOpenMobile}
              aria-label="Open navigation menu"
              title="Open menu"
              className="lg:hidden p-1.5 rounded-[8px] text-text-muted hover:text-text hover:bg-raised"
            >
              <Menu className="w-4 h-4" strokeWidth={1.5} />
            </button>
          ) : (
            <Link to="/dashboard" className="flex items-center gap-2 shrink-0">
              <BrandMark size={22} />
              <span className="text-[14px] font-semibold text-text hidden sm:inline">QuadCode</span>
            </Link>
          )}

          <nav aria-label="Breadcrumb" className="hidden sm:flex items-center gap-1.5 text-[13px] min-w-0">
            <span className="text-text-muted truncate">{crumb.section}</span>
            <span className="text-text-subtle" aria-hidden="true">/</span>
            <span className="font-medium text-text truncate">{crumb.page}</span>
          </nav>
        </div>

        {/* Command palette trigger */}
        <button
          type="button"
          data-testid="cmd-palette-trigger"
          onClick={() => {
            setPaletteOpen(true);
            requestAnimationFrame(() => paletteInputRef.current?.focus());
          }}
          aria-label="Search problems, patterns, rooms, or pages"
          title="Search (Ctrl+K)"
          className="flex-1 max-w-xs hidden md:flex items-center justify-between gap-2 px-2.5 py-1 rounded-[6px] bg-bg border border-border hover:border-border-strong text-[13px] text-text-muted transition-colors duration-150"
        >
          <span className="inline-flex items-center gap-2 truncate">
            <Search className="w-3.5 h-3.5 text-text-subtle" strokeWidth={1.5} />
            <span>Search...</span>
          </span>
          <kbd className="text-[12px] px-1.5 rounded-[4px] bg-raised border border-border text-text-subtle font-mono">
            ⌘K
          </kbd>
        </button>

        {user && (
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => {
                setPaletteOpen(true);
                requestAnimationFrame(() => paletteInputRef.current?.focus());
              }}
              aria-label="Search"
              title="Search"
              className="md:hidden p-1.5 rounded-[6px] text-text-muted hover:text-text hover:bg-raised"
            >
              <Search className="w-4 h-4" strokeWidth={1.5} />
            </button>

            {/* Single language switcher mirroring Profile source of truth */}
            <div className="relative hidden sm:block">
              <button
                type="button"
                onClick={() => {
                  setShowLangMenu((s) => !s);
                  setShowBell(false);
                  setShowProfileMenu(false);
                }}
                aria-label="Coding language"
                title="Coding language"
                className="inline-flex items-center gap-1 px-2 py-1 rounded-[6px] hover:bg-raised text-[13px] text-text transition-colors duration-150"
              >
                <span>{user.preferred_language || 'Python'}</span>
                <ChevronDown className="w-3.5 h-3.5 text-text-subtle" strokeWidth={1.5} />
              </button>
              {showLangMenu && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setShowLangMenu(false)} />
                  <div className="absolute right-0 mt-1 w-32 rounded-[8px] bg-raised border border-border-strong p-1 z-30">
                    {LANGUAGES.map((lang) => {
                      const active = (user.preferred_language || 'Python') === lang;
                      return (
                        <button
                          key={lang}
                          type="button"
                          onClick={() => handleLanguageChange(lang)}
                          className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-[6px] text-[13px] transition-colors duration-150 ${
                            active
                              ? 'bg-surface text-accent-text font-medium'
                              : 'text-text-muted hover:text-text hover:bg-surface/60'
                          }`}
                        >
                          <span>{lang}</span>
                          {active && <Check className="w-3.5 h-3.5" strokeWidth={1.75} />}
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
            </div>

            <div
              title="Current streak"
              aria-label={`Streak: ${streakCount} days`}
              className="hidden sm:inline-flex items-center gap-1 px-2 py-1 text-[13px] text-text tabular-nums"
            >
              <Flame className="w-3.5 h-3.5 text-medium" strokeWidth={1.5} />
              <span>{streakCount}d</span>
            </div>

            <button
              type="button"
              data-testid="theme-toggle"
              onClick={toggleTheme}
              aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
              title={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
              className="p-1.5 rounded-[6px] text-text-muted hover:text-text hover:bg-raised transition-colors duration-150"
            >
              {isDark ? <Sun className="w-4 h-4" strokeWidth={1.5} /> : <Moon className="w-4 h-4" strokeWidth={1.5} />}
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setShowBell((s) => !s);
                  setShowProfileMenu(false);
                  setShowLangMenu(false);
                }}
                aria-label="Notifications"
                title="Notifications"
                className="relative p-1.5 rounded-[6px] text-text-muted hover:text-text hover:bg-raised transition-colors duration-150"
              >
                <Bell className="w-4 h-4" strokeWidth={1.5} />
                {totalPending > 0 && (
                  <span
                    aria-label={`${totalPending} unread notifications`}
                    className="absolute top-1 right-1 w-2 h-2 rounded-full bg-accent"
                  />
                )}
              </button>
              {showBell && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setShowBell(false)} />
                  <div className="absolute right-0 mt-1 w-72 rounded-[8px] bg-raised border border-border-strong p-3 z-50">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[13px] font-medium text-text">
                        Notifications ({totalPending})
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowBell(false)}
                        aria-label="Close notifications"
                        className="text-text-muted hover:text-text"
                      >
                        <X className="w-4 h-4" strokeWidth={1.5} />
                      </button>
                    </div>
                    {totalPending === 0 ? (
                      <p className="text-[13px] text-text-muted py-3 text-center">
                        No pending notifications.
                      </p>
                    ) : (
                      <div className="space-y-2 max-h-64 overflow-y-auto qc-scroll">
                        {joinRequests.map((req) => (
                          <div key={`req-${req.id}`} className="p-2.5 rounded-[6px] bg-surface border border-border text-[13px] space-y-2">
                            <div className="text-text">
                              @{req.requester_username} requested to join{' '}
                              <span className="font-mono text-accent-text">{req.room_code}</span>
                            </div>
                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={() => approveJoinRequest(req.id)}
                                className="qc-btn-primary flex-1 py-1 text-[12px]"
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                onClick={() => declineJoinRequest(req.id)}
                                className="qc-btn-secondary px-2.5 py-1 text-[12px]"
                              >
                                Decline
                              </button>
                            </div>
                          </div>
                        ))}
                        {invites.map((inv) => (
                          <div key={`inv-${inv.id}`} className="p-2.5 rounded-[6px] bg-surface border border-border text-[13px] space-y-2">
                            <div className="text-text">
                              @{inv.inviter_username} invited you to{' '}
                              <span className="font-mono text-accent-text">{inv.room_code}</span>
                            </div>
                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setShowBell(false);
                                  acceptInvite(inv.id);
                                }}
                                className="qc-btn-primary flex-1 py-1 text-[12px]"
                              >
                                Join
                              </button>
                              <button
                                type="button"
                                onClick={() => declineInvite(inv.id)}
                                className="qc-btn-secondary px-2.5 py-1 text-[12px]"
                              >
                                Decline
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setShowProfileMenu((s) => !s);
                  setShowBell(false);
                  setShowLangMenu(false);
                }}
                aria-label="Account menu"
                title="Account menu"
                className="p-0.5 rounded-full hover:bg-raised transition-colors duration-150"
              >
                <Avatar user={user} size="sm" />
              </button>
              {showProfileMenu && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setShowProfileMenu(false)} />
                  <div className="absolute right-0 mt-1 w-48 rounded-[8px] bg-raised border border-border-strong p-1 z-50">
                    <div className="px-2.5 py-1.5 border-b border-border mb-1">
                      <div className="text-[13px] font-medium text-text truncate">{user.name}</div>
                      <div className="text-[12px] text-text-muted truncate">@{user.username}</div>
                    </div>
                    <Link
                      to="/profile"
                      onClick={() => setShowProfileMenu(false)}
                      className="flex items-center gap-2 px-2.5 py-1.5 rounded-[6px] text-[13px] text-text-muted hover:text-text hover:bg-surface"
                    >
                      <UserCircle2 className="w-4 h-4" strokeWidth={1.5} />
                      Profile
                    </Link>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-[6px] text-[13px] text-hard hover:bg-surface"
                    >
                      <LogOut className="w-4 h-4" strokeWidth={1.5} />
                      Sign out
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Command Palette */}
      {paletteOpen && (
        <div
          className="fixed inset-0 z-50 bg-overlay/60 flex items-start justify-center pt-[12vh] px-4"
          onClick={() => setPaletteOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="Command palette"
            data-testid="command-palette"
            className="w-full max-w-lg rounded-[8px] bg-surface border border-border-strong overflow-hidden"
          >
            <div className="flex items-center gap-2.5 px-3.5 py-2.5 border-b border-border">
              <Search className="w-4 h-4 text-text-subtle" strokeWidth={1.5} />
              <input
                ref={paletteInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={handlePaletteEnter}
                placeholder="Search problems, patterns, rooms, or pages..."
                className="flex-1 bg-transparent text-[14px] text-text placeholder:text-text-subtle focus:outline-none"
              />
              <kbd className="text-[12px] px-1.5 rounded-[4px] bg-raised border border-border text-text-subtle font-mono">
                Esc
              </kbd>
            </div>
            <div className="max-h-80 overflow-y-auto p-1.5 qc-scroll space-y-0.5">
              {paletteResults.map((item, idx) => (
                <button
                  key={`${item.kind}-${item.to}-${idx}`}
                  type="button"
                  onClick={() => {
                    setPaletteOpen(false);
                    setSearchQuery('');
                    navigate(item.to);
                  }}
                  className="w-full flex items-center justify-between gap-3 px-2.5 py-2 rounded-[6px] text-left hover:bg-raised transition-colors duration-150"
                >
                  <span className="text-[13px] font-medium text-text truncate">{item.label}</span>
                  <span className="text-[12px] text-text-muted shrink-0">{item.meta}</span>
                </button>
              ))}
              {paletteResults.length === 0 && (
                <div className="text-[13px] text-text-muted text-center py-6">
                  No results. Press Enter to open a 6-character room code.
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
