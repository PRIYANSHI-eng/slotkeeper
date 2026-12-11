import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from './AuthContext';

/**
 * Wraps the owner pages. Without a token the visitor is sent to the login page.
 * This is only for convenience - the real protection is on the server,
 * which rejects every admin request that has no valid token.
 */
export function RequireAuth() {
  const { token } = useAuth();

  return token ? <Outlet /> : <Navigate to="/admin/login" replace />;
}
