import { Outlet } from "react-router-dom";

export function AuthLayout() {
  return (
    <main className="auth-page">
      <div className="auth-container">
        <div className="auth-brand">
          <span className="brand-mark" aria-hidden="true">
            T
          </span>
          <span className="brand-name">TaskFlow</span>
        </div>
        <div className="auth-card">
          <Outlet />
        </div>
      </div>
    </main>
  );
}
