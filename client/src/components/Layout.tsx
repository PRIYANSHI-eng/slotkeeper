import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';

/** The frame around every page: header with navigation, then the page itself. */
export function Layout() {
  const { token, logout } = useAuth();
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
            <img src="/favicon.svg" alt="" width="28" height="28" />
            SlotKeeper
          </NavLink>

          <nav className="nav" aria-label="Main">
            <NavLink to="/" end>
              Book
            </NavLink>
            <NavLink to="/manage">My booking</NavLink>
            {token ? (
              <>
                <NavLink to="/admin" end>
                  Dashboard
                </NavLink>
                <NavLink to="/admin/settings">Settings</NavLink>
                <button type="button" className="link-button" onClick={handleLogout}>
                  Log out
                </button>
              </>
            ) : (
              <NavLink to="/admin/login">Owner login</NavLink>
            )}
          </nav>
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
