import { Outlet, Link, useLocation, useNavigate } from "react-router-dom";
import { useEffect, useRef, useState } from "react";
import { Menu, Plus, Search, ChevronRight } from "lucide-react";
import SideBar from "./SideBar";
import SystemBanner from "./SystemBanner";
import { Button } from "./ui/Button";
import { getProfile, initials } from "../services/profileService";

export default function WorkspaceLayout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [profile, setProfile] = useState(getProfile);
  const [search, setSearch] = useState("");
  const toggleRef = useRef(null);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const section = pathname.startsWith("/tasks")
    ? "Tasks"
    : {
        "/dashboard": "Overview",
        "/projects": "Projects",
        "/team": "Team members",
        "/employees": "Employees",
        "/chat": "AI Chat",
        "/settings": "Settings",
      }[pathname] || "Workspace";
  useEffect(() => {
    const sync = () => setProfile(getProfile());
    window.addEventListener("pulseworks:profile", sync);
    return () => window.removeEventListener("pulseworks:profile", sync);
  }, []);
  function closeMenu() {
    setMenuOpen(false);
    toggleRef.current?.focus();
  }
  function searchTasks(event) {
    event.preventDefault();
    navigate("/tasks?q=" + encodeURIComponent(search.trim()));
    setSearch("");
  }
  return (
    <div className="app-container">
      {menuOpen && (
        <button
          className="navigation-backdrop"
          type="button"
          aria-label="Close navigation overlay"
          onClick={closeMenu}
        />
      )}
      <SideBar open={menuOpen} onNavigate={closeMenu} profile={profile} />
      <div className="main-content">
        <SystemBanner />
        <header className="topbar">
          <div className="topbar-left">
            <button
              ref={toggleRef}
              type="button"
              className="mobile-menu"
              aria-label="Toggle navigation"
              aria-controls="workspace-navigation"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen(!menuOpen)}
            >
              <Menu size={21} />
            </button>
            <div className="breadcrumbs">
              <span>Workspace</span>
              <ChevronRight size={14} />
              <strong>{section}</strong>
            </div>
          </div>
          <div className="topbar-actions">
            <form
              className="topbar-search"
              role="search"
              onSubmit={searchTasks}
            >
              <Search size={15} />
              <input
                aria-label="Find a task"
                placeholder="Find a task..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </form>
            <Button size="sm" asChild>
              <Link to="/tasks/new" aria-label="Create task">
                <Plus size={16} />
                <span>Create task</span>
              </Link>
            </Button>
            <Link
              to="/settings"
              className="avatar profile-avatar"
              aria-label="Profile settings"
            >
              {initials(profile.fullName)}
            </Link>
          </div>
        </header>
        <main id="main-content" className="dashboard-content">
          <Outlet />
        </main>
        <footer className="workspace-footer">
          <span>PulseWorks AI</span>
          <Link to="/settings">
            {pathname === "/employees"
              ? "Employee records · backend API"
              : "Preview workspace · tasks saved on this device"}
          </Link>
        </footer>
      </div>
    </div>
  );
}
