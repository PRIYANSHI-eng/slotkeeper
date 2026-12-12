import { Link } from 'react-router-dom';

export function NotFoundPage() {
  return (
    <section className="not-found">
      <p className="not-found-code" aria-hidden>
        404
      </p>
      <h1>Page not found</h1>
      <p className="muted">The page you are looking for does not exist.</p>
      <Link to="/" className="button primary">
        Go to booking
      </Link>
    </section>
  );
}
