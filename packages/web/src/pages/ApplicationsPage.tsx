import { useEffect, useState, type FormEvent, type ReactElement } from "react";
import type { Student } from "../lib/types.js";
import { apiRequest } from "../lib/api.js";
import { formatDate, formatDateTime, statusTone, studentName } from "../lib/format.js";
import { Alert, Badge, EmptyState, PageHeader, Skeleton, useToast } from "../components/ui.js";
import { ImagePicker } from "../components/ImagePicker.js";
import { Icon } from "../components/Icon.js";

interface ApplicationRow {
  id: number;
  student_id: number;
  refNo: string;
  university: string;
  program: string;
  field_of_study: string | null;
  status: string;
  fee: string | null;
  remarks: string | null;
  deadline: string | null;
}

interface StatusRow {
  status: string;
  sortOrder: number;
  active: number;
}

export function ApplicationsPage(): ReactElement {
  const notify = useToast();
  const [students, setStudents] = useState<Student[]>([]);
  const [applications, setApplications] = useState<ApplicationRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [statuses, setStatuses] = useState<StatusRow[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [timeline, setTimeline] = useState<Array<Record<string, unknown>>>([]);
  const [filters, setFilters] = useState({ status: "", university: "", deadline: "" });
  const [images, setImages] = useState<File[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState("");

  async function loadApplications(): Promise<void> {
    const params = new URLSearchParams();
    if (filters.status) params.set("status", filters.status);
    if (filters.university) params.set("university", filters.university);
    if (filters.deadline) params.set("deadline", filters.deadline);
    const result = await apiRequest<{ applications?: ApplicationRow[]; error?: string }>(
      `/api/applications${params.size > 0 ? `?${params.toString()}` : ""}`,
    );
    if (result.ok) setApplications(result.data.applications ?? []);
    setLoading(false);
  }

  async function loadDetail(id: number): Promise<void> {
    setSelectedId(id);
    const result = await apiRequest<{ timeline?: Array<Record<string, unknown>>; error?: string }>(
      `/api/applications/${id}`,
    );
    if (result.ok) setTimeline(result.data.timeline ?? []);
  }

  useEffect(() => {
    void (async () => {
      const [studentResult, statusResult] = await Promise.all([
        apiRequest<{ students?: Student[] }>("/api/students"),
        apiRequest<{ statuses?: StatusRow[] }>("/api/applications/statuses"),
      ]);
      if (studentResult.ok) setStudents(studentResult.data.students ?? []);
      if (statusResult.ok) setStatuses(statusResult.data.statuses ?? []);
      await loadApplications();
    })();
  }, []);

  async function createApplication(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setError("");
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const result = await apiRequest<{ error?: string }>("/api/applications", {
      method: "POST",
      body: JSON.stringify({
        studentId: Number(form.get("studentId")),
        university: String(form.get("university") ?? ""),
        program: String(form.get("program") ?? ""),
        fieldOfStudy: String(form.get("fieldOfStudy") ?? "") || undefined,
        status: String(form.get("status") ?? "Not Yet Applied"),
        fee: String(form.get("fee") ?? "") || undefined,
        remarks: String(form.get("remarks") ?? "") || undefined,
        deadline: String(form.get("deadline") ?? "") || undefined,
      }),
    });
    if (!result.ok) {
      setError(result.data.error ?? "Could not create application");
      return;
    }
    formElement.reset();
    setShowForm(false);
    notify("success", "Application added");
    await loadApplications();
  }

  async function addStatus(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (selectedId === null) return;
    setError("");
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const status = String(form.get("status") ?? "");
    const reason = String(form.get("reason") ?? "");
    const remarks = String(form.get("remarks") ?? "");
    if (images.length === 0) {
      const result = await apiRequest<{ error?: string }>(`/api/applications/${selectedId}/status-updates`, {
        method: "POST",
        body: JSON.stringify({ status, reason: reason || undefined, remarks: remarks || undefined }),
      });
      if (!result.ok) setError(result.data.error ?? "Could not add status update");
      else {
        formElement.reset();
        notify("success", "Status updated");
        await loadDetail(selectedId);
        await loadApplications();
      }
      return;
    }
    const multipart = new FormData();
    multipart.set("status", status);
    if (reason) multipart.set("reason", reason);
    if (remarks) multipart.set("remarks", remarks);
    for (const file of images) multipart.append("images", file, file.name);
    const response = await fetch(`/api/applications/${selectedId}/status-updates`, {
      method: "POST",
      body: multipart,
      credentials: "same-origin",
    });
    const data = await response.json().catch(() => ({})) as { error?: string };
    if (!response.ok) setError(data.error ?? "Could not add status update");
    else {
      setImages([]);
      formElement.reset();
      notify("success", "Status updated");
      await loadDetail(selectedId);
      await loadApplications();
    }
  }

  const selectedApplication = applications.find((application) => application.id === selectedId);

  return (
    <>
      <PageHeader
        title="University applications"
        description="Track every application and its status history."
        actions={(
          <button type="button" className={`btn ${showForm ? "btn-secondary" : "btn-primary"}`} onClick={() => setShowForm(!showForm)}>
            <Icon name={showForm ? "x" : "plus"} />{showForm ? "Close form" : "New application"}
          </button>
        )}
      />
      {error && <Alert tone="danger">{error}</Alert>}

      {showForm && (
        <form className="card" onSubmit={(event) => void createApplication(event)}>
          <div className="card-header"><div><h2 className="card-title">New application</h2><p className="card-sub">Link a university application to a student</p></div></div>
          <div className="card-body grid cols-4">
            <label className="field span-all">
              <span>Student<b className="req">*</b></span>
              <select name="studentId" required defaultValue="">
                <option value="" disabled>Select student</option>
                {students.map((student) => <option key={student.id} value={student.id}>{student.refNo} — {studentName(student)}</option>)}
              </select>
            </label>
            <label className="field"><span>University<b className="req">*</b></span><input name="university" required /></label>
            <label className="field"><span>Program<b className="req">*</b></span><input name="program" required /></label>
            <label className="field"><span>Field of study</span><input name="fieldOfStudy" /></label>
            <label className="field">
              <span>Status</span>
              <select name="status" defaultValue="Not Yet Applied">
                {statuses.map((status) => <option key={status.status} value={status.status}>{status.status}</option>)}
              </select>
            </label>
            <label className="field"><span>Application fee</span><input name="fee" /></label>
            <label className="field"><span>Deadline</span><input name="deadline" type="date" /></label>
            <label className="field span-all" style={{ gridColumn: "span 2" }}><span>Remarks</span><input name="remarks" /></label>
          </div>
          <div className="card-footer">
            <button type="button" className="btn btn-secondary" onClick={() => setShowForm(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary"><Icon name="check" />Add application</button>
          </div>
        </form>
      )}

      <div className={selectedId !== null ? "split" : undefined}>
        <section className="card">
          <form className="toolbar" onSubmit={(event) => { event.preventDefault(); void loadApplications(); }}>
            <label className="field">
              <span>Status</span>
              <select value={filters.status} onChange={(event) => setFilters({ ...filters, status: event.target.value })}>
                <option value="">All statuses</option>
                {statuses.map((status) => <option key={status.status} value={status.status}>{status.status}</option>)}
              </select>
            </label>
            <label className="field wide"><span>University</span><input value={filters.university} placeholder="Search university" onChange={(event) => setFilters({ ...filters, university: event.target.value })} /></label>
            <label className="field"><span>Deadline</span><input type="date" value={filters.deadline} onChange={(event) => setFilters({ ...filters, deadline: event.target.value })} /></label>
            <button type="submit" className="btn btn-secondary"><Icon name="search" />Filter</button>
          </form>
          {loading ? (
            <div className="card-body stack" style={{ gap: 12 }}>{[0, 1, 2, 3].map((n) => <Skeleton key={n} height={36} />)}</div>
          ) : applications.length === 0 ? (
            <EmptyState icon="applications" title="No applications found" hint="Add a new application or adjust the filters." />
          ) : (
            <div className="table-wrap scroll">
              <table className="data">
                <thead><tr><th>Student</th><th>University</th><th>Program</th><th>Status</th><th>Deadline</th></tr></thead>
                <tbody>
                  {applications.map((application) => (
                    <tr
                      key={application.id}
                      className={`clickable${application.id === selectedId ? " selected" : ""}`}
                      onClick={() => void loadDetail(application.id)}
                    >
                      <td className="cell-strong nowrap">{application.refNo}</td>
                      <td>{application.university}</td>
                      <td>{application.program}{application.field_of_study && <span className="cell-sub">{application.field_of_study}</span>}</td>
                      <td><Badge tone={statusTone(application.status)} dot>{application.status}</Badge></td>
                      <td className="nowrap">{formatDate(application.deadline)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {selectedId !== null && (
          <aside className="card sticky">
            <div className="card-header">
              <div>
                <h2 className="card-title">{selectedApplication?.university ?? "Application"}</h2>
                <p className="card-sub">{selectedApplication ? `${selectedApplication.refNo} · ${selectedApplication.program}` : "Status history"}</p>
              </div>
              <button type="button" className="btn btn-ghost btn-sm" aria-label="Close details" onClick={() => { setSelectedId(null); setTimeline([]); }}><Icon name="x" /></button>
            </div>
            <div className="card-body stack" style={{ gap: 20 }}>
              <form className="stack" style={{ gap: 14 }} onSubmit={(event) => void addStatus(event)}>
                <h3 className="card-title">Add status update</h3>
                <label className="field">
                  <span>New status</span>
                  <select name="status" required>
                    {statuses.map((status) => <option key={status.status} value={status.status}>{status.status}</option>)}
                  </select>
                </label>
                <label className="field"><span>Reason</span><input name="reason" placeholder="Required if rejected" /></label>
                <label className="field"><span>Remarks</span><textarea name="remarks" style={{ minHeight: 72 }} /></label>
                <ImagePicker files={images} onChange={setImages} />
                <button type="submit" className="btn btn-primary"><Icon name="plus" />Add update</button>
              </form>
              <hr className="divider" />
              <div>
                <h3 className="card-title" style={{ marginBottom: 14 }}>Timeline</h3>
                {timeline.length === 0 ? <p className="faint">No status updates yet.</p> : (
                  <div className="timeline">
                    {timeline.map((item) => (
                      <article className="t-item" key={String(item.id)}>
                        <Badge tone={statusTone(String(item.status))} dot>{String(item.status)}</Badge>
                        <span className="t-time">{formatDateTime(item.createdAt)}</span>
                        {item.reason ? <p><strong>Reason:</strong> {String(item.reason)}</p> : null}
                        {item.remarks ? <p>{String(item.remarks)}</p> : null}
                        {Array.isArray(item.images) && item.images.length > 0 && (
                          <div className="t-images">
                            {item.images.map((image) => (
                              <a
                                key={String(image.id)}
                                className="btn btn-secondary btn-sm"
                                href={`/api/status-update-images/${String(image.id)}/content`}
                                target="_blank"
                                rel="noreferrer"
                              >
                                <Icon name="image" />{String(image.originalName)}
                              </a>
                            ))}
                          </div>
                        )}
                      </article>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </aside>
        )}
      </div>
    </>
  );
}
