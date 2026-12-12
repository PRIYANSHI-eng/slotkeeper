import {
  CalendarCheck,
  CalendarPlus,
  LayoutDashboard,
  LogIn,
  LogOut,
  Moon,
  Settings,
  Sun,
  Ticket,
} from 'lucide-react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { useTheme } from '../hooks/useTheme';

/**
 * The frame around every page: header with navigation, then the page itself.
 * On phones the same navigation links are shown as a tab bar at the bottom
 * of the screen (that is done in CSS, see layout.css).
 */
export function Layout() {
  const { token, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate('/');
  }

  return (
    <div className="app">
      <header className="header">
        <div className="container header-inner">
          <NavLink to="/" className="brand">
            <span className="brand-mark">
              <CalendarCheck size={19} aria-hidden />
            </span>
            SlotKeeper
          </NavLink>

          <nav className="nav" aria-label="Main">
            <NavLink to="/" end>
              <CalendarPlus size={18} aria-hidden />
              Book
            </NavLink>
            <NavLink to="/manage">
              <Ticket size={18} aria-hidden />
              My booking
            </NavLink>
            {token ? (
              <>
                <NavLink to="/admin" end>
                  <LayoutDashboard size={18} aria-hidden />
                  Dashboard
                </NavLink>
                <NavLink to="/admin/settings">
                  <Settings size={18} aria-hidden />
                  Settings
                </NavLink>
              </>
            ) : (
              <NavLink to="/admin/login">
                <LogIn size={18} aria-hidden />
                Owner login
              </NavLink>
            )}
          </nav>

          <div className="header-actions">
            <button
              type="button"
              className="icon-button"
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              onClick={toggleTheme}
            >
              {theme === 'dark' ? <Sun size={18} aria-hidden /> : <Moon size={18} aria-hidden />}
            </button>
            {token && (
              <button type="button" className="button small" onClick={handleLogout}>
                <LogOut size={16} aria-hidden />
                Log out
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="container main">
        <Outlet />
      </main>

      <footer className="footer">
        <div className="container">All times are shown in India Standard Time (IST).</div>
      </footer>
    </div>
  );
}
