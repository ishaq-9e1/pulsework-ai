import { NavLink, Link } from "react-router-dom";
import { useEffect, useRef } from "react";
import {
  MessageSquare,
  LayoutDashboard,
  CheckSquare,
  FolderKanban,
  Users,
  Settings,
  ScrollText,
  X,
} from "lucide-react";
import { initials } from "../services/profileService";
function SideBar({ open = false, onNavigate, profile = {} }) {
  const navigationRef = useRef(null);
  const closeRef = useRef(null);
  const links = [
    ["/dashboard", "Dashboard", LayoutDashboard],
    ["/tasks", "My Tasks", CheckSquare],
    ["/projects", "Projects", FolderKanban],
    ["/chat", "AI Chat", MessageSquare],
    ["/team", "Teams", Users],
  ];
  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = originalOverflow;
    };
  }, [open]);
  function handleKey(event) {
    if (!open) return;
    if (event.key === "Escape") onNavigate();
    if (event.key === "Tab") {
      const elements = [...navigationRef.current.querySelectorAll("a, button")];
      const first = elements[0],
        last = elements[elements.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  }
  return (
    <aside
      id="workspace-navigation"
      ref={navigationRef}
      onKeyDown={handleKey}
      className={"sidebar" + (open ? " sidebar-open" : "")}
    >
      <button
        ref={closeRef}
        className="sidebar-close"
        type="button"
        aria-label="Close navigation"
        onClick={onNavigate}
      >
        <X size={20} />
      </button>
      <Link to="/" className="sidebar-brand" onClick={onNavigate}>
        <span className="brand-mark">P</span>
        <span>
          PulseWorks <span className="ai">AI</span>
        </span>
      </Link>
      <div className="workspace-switch">
        <span className="workspace-symbol">W</span>
        <div>
          <strong>My workspace</strong>
          <span>Personal workspace</span>
        </div>
      </div>
      <p className="menu-title">WORKSPACE</p>
      <nav aria-label="Workspace">
        {links.map(([to, label, Icon]) => (
          <NavLink key={to} to={to} onClick={onNavigate}>
            <Icon size={18} />
            {label}
          </NavLink>
        ))}
      </nav>
      <p className="menu-title">MANAGEMENT</p>
      <nav aria-label="Management">
        {["Admin", "Manager"].includes(profile.role) && <NavLink to="/employees" onClick={onNavigate}>
          <Users size={18} />
          Employees
        </NavLink>}
        {profile.role === "Admin" && <NavLink to="/users" onClick={onNavigate}><Users size={18} />Users</NavLink>}
        {profile.role === "Admin" && <NavLink to="/logs" onClick={onNavigate}><ScrollText size={18} />Logs</NavLink>}
        <NavLink to="/settings" onClick={onNavigate}>
          <Settings size={18} />
          Settings
        </NavLink>
      </nav>
      <div className="sidebar-account">
        <span className="avatar">{initials(profile.fullName)}</span>
        <div>
          <strong>{profile.fullName || "Workspace visitor"}</strong>
          <span>{profile.email || "Preview access"}</span>
        </div>
      </div>
      <Link className="back-home" to="/" onClick={onNavigate}>
        Back to home
      </Link>
    </aside>
  );
}
export default SideBar;
