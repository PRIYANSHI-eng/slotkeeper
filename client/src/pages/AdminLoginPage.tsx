import { Check } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Navigate } from 'react-router-dom';
import { getErrorMessage } from '../api/http';
import { useAuth } from '../auth/AuthContext';
import { Alert } from '../components/Alert';
import { DayDial } from '../components/DayDial';
import { TextField } from '../components/TextField';
import { useBusinessMinute } from '../hooks/useBusinessMinute';

const OWNER_FEATURES = [
  'See every booking, grouped by day',
  'Mark visits as completed, or cancel them',
  'Set opening hours, slot length and holidays',
];

// One list for every render, so the dial is not told that "the slots changed".
const NO_SLOTS: never[] = [];

export function AdminLoginPage() {
  const { token, login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const nowMinute = useBusinessMinute();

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
        <h2>Your whole day, on one page.</h2>
        {/* No slots here: the dial is simply a clock whose shadow shows the time now. */}
        <DayDial slots={NO_SLOTS} slotMinutes={30} pointerMinute={nowMinute} />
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
