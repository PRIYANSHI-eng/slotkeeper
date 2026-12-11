import { Link } from 'react-router-dom';

export function NotFoundPage() {
  return (
    <section className="card narrow">
      <h1>Page not found</h1>
      <p className="muted">The page you are looking for does not exist.</p>
      <Link to="/" className="button primary">
        Go to booking
      </Link>
    </section>
  );
}
