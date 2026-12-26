import { Link } from "react-router-dom";

export function NotFoundPage() {
  return (
    <div className="status-page">
      <div className="status-code">404</div>
      <h1>Page not found</h1>
      <p className="text-secondary text-sm" style={{ maxWidth: 380 }}>
        The page you are looking for does not exist or may have been moved.
      </p>
      <Link to="/dashboard" className="btn btn-primary" style={{ marginTop: 8 }}>
        Back to Dashboard
      </Link>
    </div>
  );
}
