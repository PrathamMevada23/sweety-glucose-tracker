import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { LoadingScreen } from './components/feedback';
import { AppLayout } from './layouts/app-layout';

const AuthPage = lazy(() => import('./features/auth/auth-page'));
const DashboardPage = lazy(() => import('./pages/dashboard'));
const ReadingsPage = lazy(() => import('./pages/readings'));
const ReportsPage = lazy(() => import('./pages/reports'));

export function App() {
  return (
    <Suspense fallback={<LoadingScreen />}>
      <Routes>
        <Route path="/login" element={<AuthPage />} />
        <Route path="/register" element={<AuthPage registration />} />
        <Route element={<AppLayout />}>
          <Route index element={<DashboardPage />} />
          <Route path="/readings" element={<ReadingsPage />} />
          <Route path="/reports" element={<ReportsPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
