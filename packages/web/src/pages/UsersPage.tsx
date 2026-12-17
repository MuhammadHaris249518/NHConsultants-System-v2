import { useEffect, useState, type FormEvent, type ReactElement } from "react";
import type { Student, UserRow } from "../lib/types.js";
import { apiRequest } from "../lib/api.js";
import { initials, studentName } from "../lib/format.js";
import { Alert, Badge, EmptyState, Modal, PageHeader, Skeleton, useToast } from "../components/ui.js";
import { Icon } from "../components/Icon.js";

export function UsersPage(): ReactElement {
  const notify = useToast();
  const [users, setUsers] = useState<UserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [assignmentUser, setAssignmentUser] = useState<UserRow | null>(null);
  const [assignmentStudents, setAssignmentStudents] = useState<Student[]>([]);
  const [assignmentStudentIds, setAssignmentStudentIds] = useState<number[]>([]);
  const [assignmentSearch, setAssignmentSearch] = useState("");
  const [assignmentLoading, setAssignmentLoading] = useState(false);
  const [assignmentSaving, setAssignmentSaving] = useState(false);
  const [error, setError] = useState("");

  async function load(): Promise<void> {
    const result = await apiRequest<{ users?: UserRow[]; error?: string }>("/api/users");
    if (result.ok && result.data.users) {
      setUsers(result.data.users);
    } else {
      setError(result.data.error ?? "Could not load users");
    }
    setLoading(false);
  }

  useEffect(() => {
    void load();
  }, []);

  async function create(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setError("");
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const result = await apiRequest<{ error?: string }>("/api/users", {
      method: "POST",
      body: JSON.stringify({
        username: String(form.get("username") ?? ""),
        displayName: String(form.get("displayName") ?? ""),
        password: String(form.get("password") ?? ""),
        role: String(form.get("role") ?? "member"),
      }),
    });
    if (!result.ok) {
      setError(result.data.error ?? "Could not create user");
    } else {
      formElement.reset();
      notify("success", "User created");
      await load();
    }
  }

  async function manageAssignments(row: UserRow): Promise<void> {
    setError("");
    setAssignmentUser(row);
    setAssignmentStudents([]);
    setAssignmentStudentIds([]);
    setAssignmentSearch("");
    setAssignmentLoading(true);
    const result = await apiRequest<{ students?: Student[]; error?: string }>("/api/students");
    if (!result.ok || !result.data.students) {
      setError(result.data.error ?? "Could not load students");
    } else {
      setAssignmentStudents(result.data.students);
      setAssignmentStudentIds(
        result.data.students.filter((student) => student.assignedMember === row.id).map((student) => student.id),
      );
    }
    setAssignmentLoading(false);
  }

  async function saveAssignments(): Promise<void> {
    if (!assignmentUser) return;
    setError("");
    setAssignmentSaving(true);
    const result = await apiRequest<{ error?: string }>(`/api/users/${assignmentUser.id}/assignments`, {
      method: "PUT",
      body: JSON.stringify({ studentIds: assignmentStudentIds }),
    });
    if (!result.ok) {
      setError(result.data.error ?? "Could not save student assignments");
    } else {
      const selectedIds = new Set(assignmentStudentIds);
      setAssignmentStudents((current) => current.map((student) => {
        if (selectedIds.has(student.id)) {
          return { ...student, assignedMember: assignmentUser.id };
        }
        if (student.assignedMember === assignmentUser.id) {
          return { ...student, assignedMember: null };
        }
        return student;
      }));
      notify("success", "Student assignments saved");
    }
    setAssignmentSaving(false);
  }

  const search = assignmentSearch.trim().toLowerCase();
  const filteredAssignmentStudents = assignmentStudents.filter((student) => {
    return !search || `${student.refNo} ${studentName(student)}`.toLowerCase().includes(search);
  });

  return (
    <>
      <PageHeader title="User management" description="Create accounts and assign students to team members." />
      {error && <Alert tone="danger">{error}</Alert>}

      <form className="card" onSubmit={(event) => void create(event)}>
        <div className="card-header"><div><h2 className="card-title">Add a user</h2><p className="card-sub">Passwords must be at least 12 characters</p></div></div>
        <div className="card-body grid cols-4">
          <label className="field"><span>Username</span><input name="username" required minLength={3} autoComplete="off" /></label>
          <label className="field"><span>Display name</span><input name="displayName" required /></label>
          <label className="field"><span>Password</span><input name="password" type="password" required minLength={12} autoComplete="new-password" /></label>
          <label className="field"><span>Role</span><select name="role" defaultValue="member"><option value="member">Member</option><option value="admin">Admin</option></select></label>
        </div>
        <div className="card-footer"><button type="submit" className="btn btn-primary"><Icon name="plus" />Create user</button></div>
      </form>

      <section className="card">
        <div className="card-header"><h2 className="card-title">Team ({users.length})</h2></div>
        {loading ? (
          <div className="card-body stack" style={{ gap: 12 }}>{[0, 1, 2].map((n) => <Skeleton key={n} height={36} />)}</div>
        ) : users.length === 0 ? (
          <EmptyState icon="user" title="No users" />
        ) : (
          <div className="table-wrap">
            <table className="data">
              <thead><tr><th>User</th><th>Role</th><th>Status</th><th /></tr></thead>
              <tbody>
                {users.map((row) => {
                  const isActive = row.active === 1 || row.active === true;
                  return (
                    <tr key={row.id}>
                      <td>
                        <div className="row" style={{ gap: 10, flexWrap: "nowrap" }}>
                          <div className="avatar" style={{ background: "var(--neutral-bg)", color: "var(--text-2)" }}>{initials(row.displayName)}</div>
                          <div><span className="cell-strong">{row.displayName}</span><span className="cell-sub">@{row.username}</span></div>
                        </div>
                      </td>
                      <td><Badge tone={row.role === "admin" ? "primary" : "neutral"}>{row.role === "admin" ? "Admin" : "Member"}</Badge></td>
                      <td><Badge tone={isActive ? "success" : "neutral"} dot>{isActive ? "Active" : "Inactive"}</Badge></td>
                      <td className="actions">
                        {row.role === "member" && isActive ? (
                          <button type="button" className="btn btn-secondary btn-sm" onClick={() => void manageAssignments(row)} disabled={assignmentLoading || assignmentSaving}>
                            <Icon name="students" />Manage students
                          </button>
                        ) : <span className="faint">—</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {assignmentUser && (
        <Modal
          size="lg"
          title={`Students assigned to ${assignmentUser.displayName}`}
          onClose={() => { if (!assignmentSaving) setAssignmentUser(null); }}
          footer={(
            <>
              <span className="faint" style={{ marginRight: "auto", alignSelf: "center" }}>{assignmentStudentIds.length} selected</span>
              <button type="button" className="btn btn-secondary" onClick={() => setAssignmentUser(null)} disabled={assignmentSaving}>Close</button>
              <button type="button" className="btn btn-primary" onClick={() => void saveAssignments()} disabled={assignmentSaving || assignmentLoading}>
                {assignmentSaving ? "Saving..." : "Save assignments"}
              </button>
            </>
          )}
        >
          <div className="stack" style={{ gap: 14 }}>
            <p className="muted">Select students to assign them here. Selecting a student assigned to someone else will transfer them.</p>
            <input aria-label="Search students" placeholder="Search by name or reference number" value={assignmentSearch} onChange={(event) => setAssignmentSearch(event.currentTarget.value)} />
            {error && <Alert tone="danger">{error}</Alert>}
            {assignmentLoading ? (
              <div className="stack" style={{ gap: 10 }}>{[0, 1, 2, 3].map((n) => <Skeleton key={n} height={36} />)}</div>
            ) : (
              <div>
                {filteredAssignmentStudents.map((student) => {
                  const currentAssignee = users.find((userRow) => userRow.id === student.assignedMember);
                  return (
                    <label className="assign-row" key={student.id}>
                      <input
                        type="checkbox"
                        checked={assignmentStudentIds.includes(student.id)}
                        disabled={assignmentSaving}
                        onChange={(event) => {
                          const checked = event.currentTarget.checked;
                          setAssignmentStudentIds((current) => checked
                            ? [...current, student.id]
                            : current.filter((id) => id !== student.id));
                        }}
                      />
                      <span><strong>{studentName(student)}</strong><small>{student.refNo}</small></span>
                      <Badge tone={currentAssignee ? "info" : "neutral"}>{currentAssignee?.displayName ?? "Unassigned"}</Badge>
                    </label>
                  );
                })}
                {filteredAssignmentStudents.length === 0 && <EmptyState icon="search" title="No students match this search" />}
              </div>
            )}
          </div>
        </Modal>
      )}
    </>
  );
}
