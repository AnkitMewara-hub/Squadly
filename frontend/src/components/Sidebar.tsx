import { Link, useLocation } from 'react-router-dom';
import {
  Building2,
  ClipboardCheck,
  Compass,
  LayoutGrid,
  PanelLeftClose,
  PanelLeftOpen,
  Trophy,
  UserCircle2,
  Users,
  X,
} from 'lucide-react';
import Avatar from './Avatar';
import BrandMark from './BrandMark';
import { getLevelName } from './ProgressRing';
import { QcTooltip } from './ui';

export const NAV_SECTIONS = [
  {
    heading: 'Learn',
    items: [
      { to: '/dashboard', label: 'Dashboard', icon: LayoutGrid },
      { to: '/tracks', label: 'Pattern tracks', icon: Compass },
      { to: '/company', label: 'Company prep', icon: Building2 },
    ],
  },
  {
    heading: 'Collaborate',
    items: [{ to: '/squad', label: 'Squad rooms', icon: Users }],
  },
  {
    heading: 'Practice',
    items: [
      { to: '/contest', label: 'Timed contests', icon: Trophy },
      { to: '/mock', label: 'Mock tests', icon: ClipboardCheck },
    ],
  },
  {
    heading: 'Account',
    items: [{ to: '/profile', label: 'Profile', icon: UserCircle2 }],
  },
];

interface SidebarProps {
  user: { name?: string; username?: string; avatar_url?: string | null } | null;
  collapsed: boolean;
  onToggleCollapse: () => void;
  onCloseMobile?: () => void;
  level: number;
  xpIntoLevel: number;
  levelSize: number;
  levelProgressPct: number;
}

export function isSidebarRouteActive(pathname: string, to: string): boolean {
  if (pathname === to) return true;
  if (to === '/tracks' && (pathname.startsWith('/roadmap') || pathname.startsWith('/tracks'))) return true;
  if (to === '/company' && (pathname.startsWith('/companies') || pathname.startsWith('/company'))) return true;
  if (to === '/squad' && pathname.startsWith('/squad')) return true;
  if (to === '/contest' && pathname.startsWith('/contest')) return true;
  if (to === '/mock' && (pathname.startsWith('/mock-test') || pathname.startsWith('/mock'))) return true;
  return false;
}

export default function Sidebar({
  user,
  collapsed,
  onToggleCollapse,
  onCloseMobile,
  level,
  xpIntoLevel,
  levelSize,
  levelProgressPct,
}: SidebarProps) {
  const location = useLocation();
  const levelName = getLevelName(level);

  return (
    <div
      data-testid="sidebar"
      className="flex flex-col h-full min-h-screen bg-sidebar text-text border-r border-border"
    >
      {/* Brand Lockup */}
      <div className="h-[52px] px-4 flex items-center justify-between border-b border-border shrink-0">
        <Link
          to="/dashboard"
          onClick={onCloseMobile}
          aria-label="QuadCode home"
          className="flex items-center gap-2.5 min-w-0 rounded-[8px]"
        >
          <BrandMark size={24} className="shrink-0" />
          {!collapsed && (
            <span className="text-[15px] font-semibold tracking-[-0.02em] text-text truncate">
              QuadCode
            </span>
          )}
        </Link>

        <QcTooltip label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="hidden lg:inline-flex p-1.5 rounded-[8px] text-text-muted hover:text-text hover:bg-raised transition-colors duration-150"
          >
            {collapsed ? (
              <PanelLeftOpen className="w-4 h-4" strokeWidth={1.5} />
            ) : (
              <PanelLeftClose className="w-4 h-4" strokeWidth={1.5} />
            )}
          </button>
        </QcTooltip>

        {onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="lg:hidden p-1.5 rounded-[8px] text-text-muted hover:text-text"
          >
            <X className="w-4 h-4" strokeWidth={1.5} />
          </button>
        )}
      </div>

      {/* Navigation Groups */}
      <div className="flex-1 px-2.5 py-4 space-y-5 overflow-y-auto qc-scroll">
        {NAV_SECTIONS.map((section) => (
          <div key={section.heading}>
            {!collapsed && (
              <div className="px-2.5 mb-1.5 text-[12px] font-medium text-text-muted">
                {section.heading}
              </div>
            )}
            <nav className="space-y-0.5" aria-label={section.heading}>
              {section.items.map(({ to, label, icon: Icon }) => {
                const active = isSidebarRouteActive(location.pathname, to);
                const linkEl = (
                  <Link
                    key={to}
                    to={to}
                    aria-label={label}
                    aria-current={active ? 'page' : undefined}
                    onClick={onCloseMobile}
                    className={`flex items-center gap-2.5 px-2.5 py-2 rounded-[8px] text-[13px] transition-all duration-150 ${
                      collapsed ? 'justify-center px-0' : ''
                    } ${
                      active
                        ? 'bg-raised text-text font-medium border border-border shadow-panel'
                        : 'text-text-secondary border border-transparent hover:text-text hover:bg-raised/70'
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 ${active ? 'text-accent-text' : 'text-text-muted'}`}
                      strokeWidth={1.5}
                    />
                    {!collapsed && <span className="truncate">{label}</span>}
                  </Link>
                );
                return collapsed ? (
                  <QcTooltip key={to} label={label}>
                    {linkEl}
                  </QcTooltip>
                ) : (
                  linkEl
                );
              })}
            </nav>
          </div>
        ))}
      </div>

      {/* Bottom Level Progress & User Menu */}
      <div className="p-3 border-t border-border space-y-3 shrink-0 bg-sidebar">
        {!collapsed && (
          <div className="space-y-1.5 px-1">
            <div className="flex items-center justify-between text-[12px] tabular-nums">
              <span className="font-medium text-achievement">
                Level {level} · {levelName}
              </span>
              <span className="text-text-muted">
                {xpIntoLevel}/{levelSize} XP
              </span>
            </div>
            <div className="w-full h-1 rounded-full bg-overlay overflow-hidden">
              <div
                className="h-full qc-level-fill rounded-full transition-[width] duration-300 ease-out"
                style={{ width: `${levelProgressPct}%` }}
              />
            </div>
          </div>
        )}

        <Link
          to="/profile"
          onClick={onCloseMobile}
          aria-label="Open profile"
          className={`flex items-center gap-2.5 px-1.5 py-1.5 rounded-[8px] hover:bg-raised transition-colors duration-150 ${
            collapsed ? 'justify-center px-0' : ''
          }`}
        >
          <Avatar user={user} size="sm" progressPct={collapsed ? levelProgressPct : undefined} />
          {!collapsed && (
            <div className="min-w-0">
              <div className="text-[13px] font-medium text-text truncate">
                {user?.name || user?.username || 'Student'}
              </div>
              <div className="text-[12px] text-text-muted truncate">
                @{user?.username || 'member'}
              </div>
            </div>
          )}
        </Link>
      </div>
    </div>
  );
}
