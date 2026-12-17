import { useEffect, useState, type FormEvent, type ReactElement } from "react";
import type { StudentLevel } from "@nhec/shared";
import type { ChecklistItem, DocumentItem, Student } from "../lib/types.js";
import { apiRequest } from "../lib/api.js";
import { fileSize, formatDateTime, initials, levelLabel, statusTone, studentName } from "../lib/format.js";
import { Alert, Badge, ConfirmDialog, EmptyState, Modal, PageHeader, Skeleton, useToast } from "../components/ui.js";
import { DynamicForm } from "../components/forms.js";
import { Icon } from "../components/Icon.js";

export function StudentsPage(): ReactElement {
  const notify = useToast();
  const [students, setStudents] = useState<Student[]>([]);
  const [listLoading, setListLoading] = useState(true);
  const [listQuery, setListQuery] = useState("");
  const [selected, setSelected] = useState<Student | null>(null);
  const [level, setLevel] = useState<StudentLevel>("bachelor_diploma");
  const [formData, setFormData] = useState<Record<string, unknown>>({});
  const [error, setError] = useState("");
  const [conflict, setConflict] = useState<Student | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [checklist, setChecklist] = useState<ChecklistItem[]>([]);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [uploading, setUploading] = useState(false);

  async function load(): Promise<void> {
    const result = await apiRequest<{ students?: Student[]; error?: string }>("/api/students");
    if (result.ok && result.data.students) {
      setStudents(result.data.students);
    } else {
      setError(result.data.error ?? "Could not load students");
    }
    setListLoading(false);
  }

  useEffect(() => {
    void load();
    const events = new EventSource("/api/events", { withCredentials: true });
    events.addEventListener("document", () => {
      void load();
    });
    events.addEventListener("change", () => {
      void load();
    });
    return () => events.close();
  }, []);

  useEffect(() => {
    if (selected) {
      void loadDocuments(selected.id);
    }
  }, [selected?.id]);

  async function createStudent(data: Record<string, unknown>): Promise<void> {
    setError("");
    const result = await apiRequest<{ student?: Student; error?: string }>("/api/students", {
      method: "POST",
      body: JSON.stringify({
        level,
        intake: typeof data.intake === "string" ? data.intake : null,
        status: "New",
        data,
      }),
    });
    if (!result.ok || !result.data.student) {
      setError(result.data.error ?? "Could not create student");
      return;
    }
    setSelected(result.data.student);
    setFormData(result.data.student.data);
    notify("success", "Student profile created");
    await loadDocuments(result.data.student.id);
    await load();
  }

  async function saveStudent(data: Record<string, unknown>): Promise<void> {
    if (!selected) {
      await createStudent(data);
      return;
    }
    setError("");
    const result = await apiRequest<{ student?: Student; current?: Student; error?: string }>(
      `/api/students/${selected.id}`,
      {
        method: "PUT",
        body: JSON.stringify({
          version: selected.version,
          level: selected.level,
          intake: selected.intake,
          status: selected.status,
          data,
        }),
      },
    );
    if (result.status === 409 && result.data.current) {
      setConflict(result.data.current);
      return;
    }
    if (!result.ok || !result.data.student) {
      setError(result.data.error ?? "Could not save student");
      return;
    }
    setSelected(result.data.student);
    setFormData(result.data.student.data);
    notify("success", "Profile saved");
    await load();
  }

  function startNew(): void {
    setSelected(null);
    setLevel("bachelor_diploma");
    setFormData({});
    setConflict(null);
    setError("");
    setDocuments([]);
    setChecklist([]);
  }

  function openStudent(student: Student): void {
    setSelected(student);
    setLevel(student.level);
    setFormData(student.data);
    setConflict(null);
    setError("");
    void loadDocuments(student.id);
  }

  async function loadDocuments(studentId: number): Promise<void> {
    const result = await apiRequest<{ documents?: DocumentItem[]; checklist?: ChecklistItem[]; error?: string }>(
      `/api/students/${studentId}/documents`,
    );
    if (result.ok) {
      setDocuments(result.data.documents ?? []);
      setChecklist(result.data.checklist ?? []);
    }
  }

  async function uploadDocument(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (!selected) return;
    const form = event.currentTarget;
    const body = new FormData(form);
    setUploading(true);
    const response = await fetch(`/api/students/${selected.id}/documents`, {
      method: "POST",
      body,
      credentials: "same-origin",
    });
    const data = await response.json().catch(() => ({})) as { error?: string };
    if (!response.ok) {
      setError(data.error ?? "Upload failed");
    } else {
      form.reset();
      notify("success", "Document uploaded");
      await loadDocuments(selected.id);
    }
    setUploading(false);
  }

  async function deleteStudent(): Promise<void> {
    if (!selected) return;
    setDeleting(true);
    const result = await apiRequest(`/api/students/${selected.id}`, { method: "DELETE" });
    if (result.ok) {
      notify("success", "Student moved to deleted items");
      startNew();
      await load();
    } else {
      setError("Could not delete this student");
    }
    setDeleting(false);
    setConfirmDelete(false);
  }

  function masked(value: unknown): string {
    if (typeof value !== "string" || !value) return "";
    if (revealed) return value;
    return value.length <= 4 ? "****" : `${"*".repeat(Math.max(4, value.length - 4))}${value.slice(-4)}`;
  }

  const query = listQuery.trim().toLowerCase();
  const visibleStudents = students.filter((student) => !query || `${student.refNo} ${studentName(student)}`.toLowerCase().includes(query));
  const requiredItems = checklist.filter((item) => item.required);
  const receivedRequired = requiredItems.filter((item) => item.received).length;
  const progress = requiredItems.length === 0 ? 0 : Math.round((receivedRequired / requiredItems.length) * 100);

  return (
    <>
      <PageHeader
        title="Student profiles"
        description="Create, review and update student records and documents."
        actions={<button type="button" className="btn btn-primary" onClick={startNew}><Icon name="plus" />Add student</button>}
      />
      {error && <Alert tone="danger">{error}</Alert>}
      {conflict && (
        <Alert
          tone="warning"
          action={<button type="button" className="btn btn-secondary btn-sm" onClick={() => openStudent(conflict)}>Reload current version</button>}
        >
          <strong>Conflict:</strong> another browser changed this student (version {conflict.version}).
        </Alert>
      )}

      <div className="split students">
        <aside className="card sticky">
          <div className="card-header">
            <div>
              <h2 className="card-title">All students</h2>
              <p className="card-sub">{students.length} {students.length === 1 ? "profile" : "profiles"}</p>
            </div>
          </div>
          <div style={{ padding: "12px 16px", borderBottom: "1px solid var(--border)" }}>
            <input type="search" placeholder="Filter by name or reference" value={listQuery} onChange={(event) => setListQuery(event.target.value)} aria-label="Filter students" />
          </div>
          <div className="list">
            {listLoading && [0, 1, 2, 3].map((n) => <div key={n} style={{ padding: 16 }}><Skeleton height={36} /></div>)}
            {!listLoading && visibleStudents.length === 0 && (
              <EmptyState icon="students" title={students.length === 0 ? "No students yet" : "No matches"} hint={students.length === 0 ? "Click “Add student” to create the first profile." : "Try a different name or reference."} />
            )}
            {visibleStudents.map((student) => (
              <button
                key={student.id}
                type="button"
                className={`list-item${selected?.id === student.id ? " active" : ""}`}
                onClick={() => openStudent(student)}
              >
                <div className="avatar">{initials(studentName(student))}</div>
                <div className="list-main">
                  <div className="list-title">{studentName(student)}</div>
                  <div className="list-sub">{student.refNo} · {levelLabel(student.level)}</div>
                </div>
              </button>
            ))}
          </div>
        </aside>

        <div className="stack">
          <section className="card">
            {selected ? (
              <>
                <div className="profile-head">
                  <div className="avatar lg">{initials(studentName(selected))}</div>
                  <div className="grow">
                    <h2>{studentName(selected)}</h2>
                    <div className="profile-meta">
                      <Badge>{selected.refNo}</Badge>
                      <Badge tone="info">{levelLabel(selected.level)}</Badge>
                      <Badge tone={statusTone(selected.status)} dot>{selected.status}</Badge>
                    </div>
                  </div>
                  <button type="button" className="btn btn-danger-ghost btn-sm" onClick={() => setConfirmDelete(true)}>
                    <Icon name="trash" />Delete
                  </button>
                </div>
                <div className="sensitive">
                  <div><span className="label">CNIC</span><code>{masked(formData.cnic) || "—"}</code></div>
                  <div><span className="label">Passport</span><code>{masked(formData.passport) || "—"}</code></div>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => setRevealed(!revealed)} style={{ marginLeft: "auto" }}>
                    <Icon name={revealed ? "eyeOff" : "eye"} />{revealed ? "Mask" : "Reveal"}
                  </button>
                </div>
              </>
            ) : (
              <div className="card-body">
                <div className="row" style={{ justifyContent: "space-between" }}>
                  <div>
                    <h2 className="card-title">New student profile</h2>
                    <p className="card-sub">Choose the level, then fill in the details below.</p>
                  </div>
                  <label className="field" style={{ minWidth: 220 }}>
                    <span>Profile level</span>
                    <select value={level} onChange={(event) => setLevel(event.target.value as StudentLevel)}>
                      <option value="bachelor_diploma">Bachelor / Diploma</option>
                      <option value="master_phd">Master / PhD</option>
                    </select>
                  </label>
                </div>
              </div>
            )}
          </section>

          <DynamicForm
            level={level}
            value={formData}
            onChange={(next: Record<string, unknown>) => {
              setFormData(next);
              if (typeof window !== "undefined" && selected) {
                window.localStorage.setItem(`nhec-draft-${selected.id}`, JSON.stringify(next));
              }
            }}
            onSubmit={(next: Record<string, unknown>) => void saveStudent(next)}
            submitLabel={selected ? "Save profile" : "Create profile"}
          />

          {selected && (
            <section className="card">
              <div className="card-header">
                <div>
                  <h2 className="card-title">Documents</h2>
                  <p className="card-sub">
                    {requiredItems.length > 0 ? `${receivedRequired} of ${requiredItems.length} required documents received` : "Upload and track student documents"}
                  </p>
                </div>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => void loadDocuments(selected.id)}><Icon name="refresh" />Refresh</button>
              </div>
              <div className="card-body stack" style={{ gap: 20 }}>
                <form className="upload-row" onSubmit={(event) => void uploadDocument(event)}>
                  <label className="field"><span>File</span><input type="file" name="file" required /></label>
                  <label className="field">
                    <span>Document type</span>
                    <select name="type" defaultValue="untagged">
                      <option value="untagged">Untagged</option>
                      {checklist.map((item) => <option key={item.key} value={item.key}>{item.label.en}</option>)}
                    </select>
                  </label>
                  <button type="submit" className="btn btn-primary" disabled={uploading}><Icon name="upload" />{uploading ? "Uploading..." : "Upload"}</button>
                </form>

                {checklist.length > 0 && (
                  <div className="stack" style={{ gap: 12 }}>
                    <div className="progress" aria-label={`${progress}% of required documents received`}><div style={{ width: `${progress}%` }} /></div>
                    <div className="checklist">
                      {checklist.map((item) => (
                        <div key={item.key} className={`check-item${item.received ? " done" : ""}`}>
                          <span className="check-icon"><Icon name="check" /></span>
                          <div>
                            <div>{item.label.en}</div>
                            {(item.required || item.internalOnly) && (
                              <div className="check-tags">
                                {item.required && <Badge tone="danger">Required</Badge>}
                                {item.internalOnly && <Badge tone="warning">Internal</Badge>}
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {documents.length === 0
                  ? <EmptyState icon="file" title="No documents uploaded yet" />
                  : (
                    <div>
                      {documents.map((document) => (
                        <div className="doc-row" key={document.id}>
                          <div className="doc-icon"><Icon name="file" /></div>
                          <div className="grow">
                            <div className="cell-strong" style={{ overflowWrap: "anywhere" }}>{document.originalName}</div>
                            <div className="faint" style={{ fontSize: 12 }}>{document.type} · v{document.version} · {fileSize(document.size)}</div>
                          </div>
                          <a className="btn btn-secondary btn-sm" href={`/api/documents/${document.id}/content`} target="_blank" rel="noreferrer"><Icon name="external" />View</a>
                        </div>
                      ))}
                    </div>
                  )}
              </div>
            </section>
          )}
        </div>
      </div>

      {confirmDelete && selected && (
        <ConfirmDialog
          title="Delete this student?"
          message={`${studentName(selected)} (${selected.refNo}) will be removed from the active list. This is a soft delete.`}
          confirmLabel="Delete student"
          busy={deleting}
          onConfirm={() => void deleteStudent()}
          onCancel={() => setConfirmDelete(false)}
        />
      )}
    </>
  );
}
