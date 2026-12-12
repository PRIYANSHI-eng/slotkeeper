import { CalendarCheck, Check } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Navigate } from 'react-router-dom';
import { getErrorMessage } from '../api/http';
import { useAuth } from '../auth/AuthContext';
import { Alert } from '../components/Alert';
import { TextField } from '../components/TextField';

const OWNER_FEATURES = [
  'See every booking, grouped by day',
  'Mark visits as completed, or cancel them',
  'Set opening hours, slot length and holidays',
];

export function AdminLoginPage() {
  const { token, login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Already logged in (or just logged in): go straight to the dashboard.
  if (token) {
    return <Navigate to="/admin" replace />;
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();

    if (!email.trim() || !password) {
      setError('Enter your email and password.');
      return;
    }

    setIsSubmitting(true);
    setError(null);
    try {
      await login(email.trim(), password);
    } catch (caught) {
      setError(getErrorMessage(caught));
      setIsSubmitting(false);
    }
  }

  return (
    <section className="auth rise-in">
      <div className="auth-aside">
        <span className="brand-mark">
          <CalendarCheck size={19} aria-hidden />
        </span>
        <h2>Your whole day, on one page.</h2>
        <ul className="auth-points">
          {OWNER_FEATURES.map((feature) => (
            <li key={feature}>
              <Check size={18} aria-hidden />
              {feature}
            </li>
          ))}
        </ul>
      </div>

      <div className="auth-form">
        <div className="page-heading">
          <h1>Owner login</h1>
          <p className="muted">For the business owner. Customers do not need an account.</p>
        </div>

        {error && <Alert kind="error">{error}</Alert>}

        <form className="form" onSubmit={handleSubmit} noValidate>
          <TextField
            label="Email"
            type="email"
            value={email}
            autoComplete="username"
            onChange={(event) => setEmail(event.target.value)}
          />
          <TextField
            label="Password"
            type="password"
            value={password}
            autoComplete="current-password"
            onChange={(event) => setPassword(event.target.value)}
          />
          <button type="submit" className="button primary block" disabled={isSubmitting}>
            {isSubmitting ? 'Logging in…' : 'Log in'}
          </button>
        </form>
      </div>
    </section>
  );
}
