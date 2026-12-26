import { Link } from "react-router-dom";
import { ShieldAlert } from "lucide-react";

export function UnauthorizedPage() {
  return (
    <div className="status-page">
      <ShieldAlert size={40} color="#b91c1c" />
      <h1>Access denied</h1>
      <p className="text-secondary text-sm" style={{ maxWidth: 400 }}>
        You do not have permission to view this resource. Contact your project Admin if you believe
        this is an error.
      </p>
      <Link to="/dashboard" className="btn btn-primary" style={{ marginTop: 8 }}>
        Return to Dashboard
      </Link>
    </div>
  );
}
