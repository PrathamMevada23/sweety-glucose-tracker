import { Navigate, Route, Routes } from 'react-router-dom';
import { AuthPage } from './features/auth/auth-page';
import { AppLayout } from './layouts/app-layout';
import { DashboardPage } from './pages/dashboard';
import { ReadingsPage } from './pages/readings';
import { ReportsPage } from './pages/reports';

export function App() {
  return (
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
  );
}
