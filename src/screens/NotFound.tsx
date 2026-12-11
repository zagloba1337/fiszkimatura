import { Link } from 'react-router-dom';

export function NotFound() {
  return (
    <main className="page center">
      <h1 className="page-title">Nie ma takiej strony</h1>
      <p className="muted">Możliwe, że dział zmienił nazwę.</p>
      <Link to="/" className="btn btn--primary">
        Wróć na start
      </Link>
    </main>
  );
}
