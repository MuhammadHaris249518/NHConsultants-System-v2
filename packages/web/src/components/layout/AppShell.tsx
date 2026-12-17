import { useState, type ReactElement } from "react";
import type { User } from "../../lib/types.js";
import { initials } from "../../lib/format.js";
import { Badge } from "../ui.js";
import { Icon, type IconName } from "../Icon.js";
import { DashboardPage } from "../../pages/DashboardPage.js";
import { StudentsPage } from "../../pages/StudentsPage.js";
import { ApplicationsPage } from "../../pages/ApplicationsPage.js";
import { ImportPage } from "../../pages/ImportPage.js";
import { ExportBackupPage } from "../../pages/ExportBackupPage.js";
import { SearchPage } from "../../pages/SearchPage.js";
import { MessagesPage } from "../../pages/MessagesPage.js";
import { TemplatesPage } from "../../pages/TemplatesPage.js";
import { UsersPage } from "../../pages/UsersPage.js";

type PageKey = "dashboard" | "users" | "students" | "applications" | "import" | "messages" | "search" | "templates" | "export";

const PAGE_TITLES: Record<PageKey, string> = {
  dashboard: "Dashboard",
  students: "Students",
  applications: "Applications",
  search: "Search",
  import: "Excel import",
  messages: "Messages",
  export: "Export & backup",
  templates: "Templates",
  users: "Users",
};

const NAV_GROUPS: Array<{
  label: string;
  items: Array<{ key: PageKey; label: string; icon: IconName; adminOnly?: boolean }>;
}> = [
  {
    label: "Workspace",
    items: [
      { key: "dashboard", label: "Dashboard", icon: "dashboard" },
      { key: "students", label: "Students", icon: "students" },
      { key: "applications", label: "Applications", icon: "applications" },
      { key: "search", label: "Search", icon: "search" },
    ],
  },
  {
    label: "Tools",
    items: [
      { key: "import", label: "Import", icon: "upload" },
      { key: "messages", label: "Messages", icon: "messages" },
      { key: "export", label: "Export / Backup", icon: "download" },
    ],
  },
  {
    label: "Administration",
    items: [
      { key: "templates", label: "Templates", icon: "templates", adminOnly: true },
      { key: "users", label: "Users", icon: "shield", adminOnly: true },
    ],
  },
];

export function Shell({ user, onLogout }: { user: User; onLogout: () => void }): ReactElement {
  const [page, setPage] = useState<PageKey>("dashboard");

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">NH</div>
          <div className="brand-text">
            <div className="brand-name">NHEC</div>
            <div className="brand-sub">Student Profiles</div>
          </div>
        </div>
        <nav className="nav" aria-label="Main">
          {NAV_GROUPS.map((group) => {
            const items = group.items.filter((item) => !item.adminOnly || user.role === "admin");
            if (items.length === 0) return null;
            return (
              <div key={group.label} style={{ display: "contents" }}>
                <div className="nav-label">{group.label}</div>
                {items.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    className={`nav-item${page === item.key ? " active" : ""}`}
                    aria-current={page === item.key ? "page" : undefined}
                    title={item.label}
                    onClick={() => setPage(item.key)}
                  >
                    <Icon name={item.icon} />
                    <span>{item.label}</span>
                  </button>
                ))}
              </div>
            );
          })}
        </nav>
        <div className="sidebar-footer">
          <div className="user-chip">
            <div className="avatar">{initials(user.displayName)}</div>
            <div className="user-text">
              <div className="user-name">{user.displayName}</div>
              <div className="user-role">{user.role}</div>
            </div>
          </div>
          <button type="button" className="nav-item" title="Log out" onClick={onLogout}>
            <Icon name="logout" />
            <span>Log out</span>
          </button>
        </div>
      </aside>
      <div className="main">
        <header className="topbar">
          <div className="crumbs">NHEC <span>/</span> <strong>{PAGE_TITLES[page]}</strong></div>
          <Badge tone={user.role === "admin" ? "primary" : "neutral"}>{user.role === "admin" ? "Administrator" : "Team member"}</Badge>
        </header>
        <main className="content">
          {page === "users" && user.role === "admin" ? <UsersPage />
            : page === "students" ? <StudentsPage />
            : page === "applications" ? <ApplicationsPage />
            : page === "import" ? <ImportPage />
            : page === "messages" ? <MessagesPage />
            : page === "search" ? <SearchPage />
            : page === "templates" && user.role === "admin" ? <TemplatesPage />
            : page === "export" ? <ExportBackupPage />
            : <DashboardPage user={user} />}
        </main>
      </div>
    </div>
  );
}
