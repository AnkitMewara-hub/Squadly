import { Suspense, lazy } from 'react';
import { MotionConfig } from 'framer-motion';
import { Navigate, Route, Routes } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute';
import AuthPage from './pages/AuthPage';

const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const RoadmapPage = lazy(() => import('./pages/RoadmapPage'));
const WorkspacePage = lazy(() => import('./pages/WorkspacePage'));
const SquadRoomPage = lazy(() => import('./pages/SquadRoomPage'));
const SquadConsolePage = lazy(() => import('./pages/SquadConsolePage'));
const ProfilePage = lazy(() => import('./pages/ProfilePage'));
const ContestPage = lazy(() => import('./pages/ContestPage'));
const MockTestPage = lazy(() => import('./pages/MockTestPage'));
const VerifyEmailPage = lazy(() => import('./pages/VerifyEmailPage'));
const CompanyHubPage = lazy(() => import('./pages/CompanyHubPage'));
const CompanyTrackPage = lazy(() => import('./pages/CompanyTrackPage'));
const CompanyWorkspacePage = lazy(() => import('./pages/CompanyWorkspacePage'));
const CompanyMockPage = lazy(() => import('./pages/CompanyMockPage'));

function RouteFallback() {
  return (
    <div className="min-h-screen bg-bg flex items-center justify-center p-8">
      <div className="qc-skeleton h-8 w-40" aria-label="Loading page" />
    </div>
  );
}

const wrap = (node) => (
  <ProtectedRoute>
    <Suspense fallback={<RouteFallback />}>{node}</Suspense>
  </ProtectedRoute>
);

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <Routes>
        <Route path="/" element={<AuthPage />} />
        <Route path="/login" element={<AuthPage />} />
        <Route path="/auth" element={<AuthPage />} />
        <Route
          path="/verify-email"
          element={
            <Suspense fallback={<RouteFallback />}>
              <VerifyEmailPage />
            </Suspense>
          }
        />
        <Route path="/dashboard" element={wrap(<DashboardPage />)} />
        <Route path="/tracks" element={wrap(<RoadmapPage />)} />
        <Route path="/roadmap" element={wrap(<RoadmapPage />)} />
        <Route path="/problem/:problemSlug" element={wrap(<WorkspacePage />)} />
        <Route path="/workspace/:problemSlug" element={wrap(<WorkspacePage />)} />
        <Route path="/squad" element={wrap(<SquadRoomPage />)} />
        <Route path="/squad/:roomCode" element={wrap(<SquadRoomPage />)} />
        <Route path="/squad/:roomCode/console" element={wrap(<SquadConsolePage />)} />
        <Route path="/profile" element={wrap(<ProfilePage />)} />
        <Route path="/contest" element={wrap(<ContestPage />)} />
        <Route path="/contest/:roomCode" element={wrap(<ContestPage />)} />
        <Route path="/mock" element={wrap(<MockTestPage />)} />
        <Route path="/mock-test" element={wrap(<MockTestPage />)} />
        <Route path="/mock-test/:testId" element={wrap(<MockTestPage />)} />
        <Route path="/company" element={wrap(<CompanyHubPage />)} />
        <Route path="/company/:slug" element={wrap(<CompanyTrackPage />)} />
        <Route path="/companies" element={wrap(<CompanyHubPage />)} />
        <Route path="/companies/:slug" element={wrap(<CompanyTrackPage />)} />
        <Route path="/companies/:slug/solve/:questionId" element={wrap(<CompanyWorkspacePage />)} />
        <Route path="/companies/:slug/mock/:mockCode" element={wrap(<CompanyMockPage />)} />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </MotionConfig>
  );
}
