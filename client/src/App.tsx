import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './auth/AuthContext';
import { RequireAuth } from './auth/RequireAuth';
import { Layout } from './components/Layout';
import { AdminLoginPage } from './pages/AdminLoginPage';
import { BookingPage } from './pages/BookingPage';
import { DashboardPage } from './pages/DashboardPage';
import { ManageBookingPage } from './pages/ManageBookingPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { SettingsPage } from './pages/SettingsPage';

/** The page map: which URL shows which page. */
export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            {/* Customer pages */}
            <Route index element={<BookingPage />} />
            <Route path="manage" element={<ManageBookingPage />} />

            {/* Owner pages */}
            <Route path="admin/login" element={<AdminLoginPage />} />
            <Route element={<RequireAuth />}>
              <Route path="admin" element={<DashboardPage />} />
              <Route path="admin/settings" element={<SettingsPage />} />
            </Route>

            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
