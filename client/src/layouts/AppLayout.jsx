import { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  BarChart3,
  Bell,
  CheckSquare,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  User,
  X,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useSocket } from "../context/SocketContext";
import { useToast } from "../context/ToastContext";
import { Avatar } from "../components/common/Avatar";

const navLinks = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/projects", label: "Projects", icon: FolderKanban },
  { to: "/tasks", label: "My Tasks", icon: CheckSquare },
  { to: "/analytics", label: "Analytics", icon: BarChart3 },
  { to: "/notifications", label: "Notifications", icon: Bell },
];

export function AppLayout() {
  const { user, logout } = useAuth();
  const { unreadCount } = useSocket();
  const toast = useToast();
  const navigate = useNavigate();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [quickSearch, setQuickSearch] = useState("");
  const menuRef = useRef(null);

  // Close user menu when clicking outside
  useEffect(() => {
    function handleOutsideClick(event) {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  async function handleLogout() {
    setMenuOpen(false);
    await logout();
    toast.info("Signed out of TaskFlow");
    navigate("/login", { replace: true });
  }

  function handleSearchSubmit(event) {
    event.preventDefault();
    const query = quickSearch.trim();
    if (!query) return;
    navigate(`/projects?search=${encodeURIComponent(query)}`);
    setQuickSearch("");
  }

  return (
    <div className="app-shell">
      <div
        className={`sidebar-backdrop ${sidebarOpen ? "open" : ""}`}
        onClick={() => setSidebarOpen(false)}
        aria-hidden="true"
      />

      <aside className={`sidebar ${sidebarOpen ? "open" : ""}`}>
        <div className="sidebar-brand">
          <Link to="/dashboard" className="sidebar-brand-link" onClick={() => setSidebarOpen(false)}>
            <span className="brand-mark" aria-hidden="true">
              T
            </span>
            <span className="brand-name">TaskFlow</span>
          </Link>
          <button
            type="button"
            className="btn btn-ghost btn-icon mobile-menu-btn"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close navigation menu"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="sidebar-nav" aria-label="Main navigation">
          <span className="sidebar-section-label">Workspace</span>
          {navLinks.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) => `nav-item ${isActive ? "active" : ""}`}
              onClick={() => setSidebarOpen(false)}
            >
              <Icon size={17} />
              <span className="nav-item-label">{label}</span>
              {to === "/notifications" && unreadCount > 0 && (
                <span className="count-badge">{unreadCount > 99 ? "99+" : unreadCount}</span>
              )}
            </NavLink>
          ))}

          <span className="sidebar-section-label">Account</span>
          <NavLink
            to="/profile"
            className={({ isActive }) => `nav-item ${isActive ? "active" : ""}`}
            onClick={() => setSidebarOpen(false)}
          >
            <User size={17} />
            <span>Profile & Security</span>
          </NavLink>
        </nav>

        <div className="sidebar-footer">
          <Link
            to="/profile"
            className="sidebar-user"
            onClick={() => setSidebarOpen(false)}
          >
            <Avatar name={user?.name} src={user?.avatarUrl} size="sm" />
            <div className="sidebar-user-meta">
              <span className="sidebar-user-name truncate">{user?.name}</span>
              <span className="sidebar-user-title truncate">{user?.jobTitle || user?.email}</span>
            </div>
          </Link>
        </div>
      </aside>

      <div className="app-main">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="btn btn-ghost btn-icon mobile-menu-btn"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu size={19} />
            </button>

            <form className="topbar-search" onSubmit={handleSearchSubmit}>
              <Search size={15} />
              <input
                type="search"
                value={quickSearch}
                onChange={(e) => setQuickSearch(e.target.value)}
                placeholder="Search projects..."
                aria-label="Search projects"
              />
            </form>
          </div>

          <div className="topbar-right">
            <Link
              to="/notifications"
              className="btn btn-ghost btn-icon bell-btn"
              aria-label="Notifications"
              title="Notifications"
            >
              <Bell size={18} />
              {unreadCount > 0 && (
                <span className="bell-dot">{unreadCount > 9 ? "9+" : unreadCount}</span>
              )}
            </Link>

            <div className="menu-wrapper" ref={menuRef}>
              <button
                type="button"
                className="btn btn-ghost"
                style={{ padding: "0 6px", gap: 8 }}
                onClick={() => setMenuOpen((open) => !open)}
                aria-expanded={menuOpen}
                aria-haspopup="menu"
              >
                <Avatar name={user?.name} src={user?.avatarUrl} size="sm" />
                <span className="text-sm font-medium">{user?.name?.split(" ")[0]}</span>
              </button>

              {menuOpen && (
                <div className="dropdown-menu" role="menu">
                  <div className="dropdown-header">
                    <div className="text-sm font-semibold truncate">{user?.name}</div>
                    <div className="text-xs text-muted truncate">{user?.email}</div>
                  </div>
                  <Link
                    to="/profile"
                    className="dropdown-item"
                    role="menuitem"
                    onClick={() => setMenuOpen(false)}
                  >
                    <User size={15} />
                    <span>Profile & Security</span>
                  </Link>
                  <button
                    type="button"
                    className="dropdown-item dropdown-item-danger"
                    role="menuitem"
                    onClick={handleLogout}
                  >
                    <LogOut size={15} />
                    <span>Sign out</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="app-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
