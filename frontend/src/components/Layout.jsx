import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Building2,
  ClipboardCheck,
  Code2,
  Compass,
  LayoutGrid,
  MoreHorizontal,
  Trophy,
  UserCircle2,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import Sidebar, { isSidebarRouteActive } from './Sidebar';
import Topbar from './Topbar';
import { QcTooltipProvider } from './ui';
import { useAuth } from '../context/AuthContext';
import { useProgress } from '../context/ProgressContext';

const MOBILE_TABS = [
  { to: '/dashboard', label: 'Home', icon: LayoutGrid },
  { to: '/tracks', label: 'Tracks', icon: Compass },
  { to: '/problem/pair-sum-sorted', label: 'Practice', icon: Code2 },
  { to: '/squad', label: 'Rooms', icon: Users },
  { to: '/profile', label: 'Profile', icon: UserCircle2 },
];

export default function Layout({ children, fullWidth = false, wide = false }) {
  const { user } = useAuth();
  const { level, xpIntoLevel, levelSize, levelProgressPct, heroResume } = useProgress();
  const location = useLocation();
  const [mobileDrawer, setMobileDrawer] = useState(false);
  const [moreSheet, setMoreSheet] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [trulyOffline, setTrulyOffline] = useState(false);

  // Only show offline banner when BOTH navigator.onLine is false AND backend /health fails
  useEffect(() => {
    let active = true;
    const checkConnectivity = async () => {
      if (typeof navigator !== 'undefined' && navigator.onLine) {
        if (active) setTrulyOffline(false);
        return;
      }
      try {
        const res = await fetch('/health', { cache: 'no-store' });
        if (active) setTrulyOffline(!res.ok);
      } catch {
        if (active) setTrulyOffline(true);
      }
    };
    checkConnectivity();
    window.addEventListener('online', checkConnectivity);
    window.addEventListener('offline', checkConnectivity);
    return () => {
      active = false;
      window.removeEventListener('online', checkConnectivity);
      window.removeEventListener('offline', checkConnectivity);
    };
  }, []);

  const showSidebar = !fullWidth;
  const practiceHref = heroResume ? `/problem/${heroResume.problemSlug}` : '/tracks';

  return (
    <QcTooltipProvider>
      <div data-testid="app-shell" className="min-h-screen flex bg-bg text-text">
        <a href="#main-content" className="skip-link">
          Skip to content
        </a>

        {showSidebar && (
          <aside
            className={`hidden lg:block shrink-0 sticky top-0 h-screen self-start z-30 transition-all duration-150 bg-sidebar ${
              sidebarCollapsed ? 'w-[60px]' : 'w-[228px]'
            }`}
          >
            <Sidebar
              user={user}
              collapsed={sidebarCollapsed}
              onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
              level={level}
              xpIntoLevel={xpIntoLevel}
              levelSize={levelSize}
              levelProgressPct={levelProgressPct}
            />
          </aside>
        )}

        {/* Mobile full nav drawer */}
        {showSidebar && mobileDrawer && (
          <div className="lg:hidden fixed inset-0 z-50 flex">
            <div className="w-[228px] h-full relative z-10">
              <Sidebar
                user={user}
                collapsed={false}
                onToggleCollapse={() => {}}
                onCloseMobile={() => setMobileDrawer(false)}
                level={level}
                xpIntoLevel={xpIntoLevel}
                levelSize={levelSize}
                levelProgressPct={levelProgressPct}
              />
            </div>
            <button
              type="button"
              aria-label="Close navigation menu"
              className="flex-1 bg-surface-app/70"
              onClick={() => setMobileDrawer(false)}
            />
          </div>
        )}

        <div className="flex-1 min-w-0 flex flex-col min-h-screen bg-bg">
          <Topbar showSidebar={showSidebar} onOpenMobile={() => setMobileDrawer(true)} />

          {trulyOffline && (
            <div
              role="status"
              className="px-4 py-2 bg-raised border-b border-border text-[13px] text-medium flex items-center gap-2"
            >
              <WifiOff className="w-4 h-4 shrink-0" strokeWidth={1.5} />
              <span>You are offline. Changes may not sync until connection returns.</span>
            </div>
          )}

          <main
            id="main-content"
            data-testid="main-content"
            className={`flex-1 flex flex-col pb-20 lg:pb-10 qc-page-enter ${
              fullWidth
                ? 'w-full'
                : wide
                ? 'max-w-[1440px] w-full mx-auto px-4 lg:px-8 py-6 lg:py-8'
                : 'max-w-[1240px] w-full mx-auto px-4 lg:px-8 py-6 lg:py-8'
            }`}
          >
            {children}
          </main>
        </div>

        {/* Mobile bottom tab bar + More sheet */}
        <nav
          aria-label="Mobile navigation"
          className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-sidebar border-t border-border px-1 py-1.5 flex items-center justify-around shadow-raised"
        >
          {MOBILE_TABS.map(({ to, label, icon: Icon }) => {
            const target = label === 'Practice' ? practiceHref : to;
            const active =
              label === 'Practice'
                ? location.pathname.startsWith('/problem/') || location.pathname.startsWith('/workspace/')
                : isSidebarRouteActive(location.pathname, to);
            return (
              <Link
                key={label}
                to={target}
                aria-current={active ? 'page' : undefined}
                className={`flex flex-col items-center gap-0.5 px-2 py-1 rounded-[8px] text-[12px] transition-colors duration-150 ${
                  active ? 'text-accent-text font-medium' : 'text-text-muted'
                }`}
              >
                <Icon className="w-4 h-4" strokeWidth={1.5} />
                <span>{label}</span>
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => setMoreSheet(true)}
            aria-label="More pages"
            className="flex flex-col items-center gap-0.5 px-2 py-1 rounded-[8px] text-[12px] text-text-muted"
          >
            <MoreHorizontal className="w-4 h-4" strokeWidth={1.5} />
            <span>More</span>
          </button>
        </nav>

        {moreSheet && (
          <div
            className="lg:hidden fixed inset-0 z-50 bg-surface-app/75 flex items-end"
            onClick={() => setMoreSheet(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full rounded-t-[16px] bg-overlay border-t border-border-strong p-4 space-y-1 shadow-dialog"
            >
              <div className="flex items-center justify-between pb-2 mb-1 border-b border-border">
                <span className="text-[14px] font-medium text-text">More pages</span>
                <button
                  type="button"
                  onClick={() => setMoreSheet(false)}
                  aria-label="Close menu"
                  className="p-1 text-text-muted hover:text-text"
                >
                  <X className="w-4 h-4" strokeWidth={1.5} />
                </button>
              </div>
              <Link
                to="/contest"
                onClick={() => setMoreSheet(false)}
                className="flex items-center gap-2.5 px-3 py-2.5 rounded-[8px] text-[14px] text-text hover:bg-raised"
              >
                <Trophy className="w-4 h-4 text-text-muted" strokeWidth={1.5} />
                Timed contests
              </Link>
              <Link
                to="/mock"
                onClick={() => setMoreSheet(false)}
                className="flex items-center gap-2.5 px-3 py-2.5 rounded-[8px] text-[14px] text-text hover:bg-raised"
              >
                <ClipboardCheck className="w-4 h-4 text-text-muted" strokeWidth={1.5} />
                Mock tests
              </Link>
              <Link
                to="/company"
                onClick={() => setMoreSheet(false)}
                className="flex items-center gap-2.5 px-3 py-2.5 rounded-[8px] text-[14px] text-text hover:bg-raised"
              >
                <Building2 className="w-4 h-4 text-text-muted" strokeWidth={1.5} />
                Company prep
              </Link>
            </div>
          </div>
        )}
      </div>
    </QcTooltipProvider>
  );
}
