import { useEffect, useState, type ReactElement } from "react";
import { apiRequest } from "../lib/api.js";
import { initials, levelLabel, statusTone, studentName } from "../lib/format.js";
import { Badge, EmptyState, PageHeader, Skeleton } from "../components/ui.js";
import { Icon } from "../components/Icon.js";

export function SearchPage(): ReactElement {
  const [q, setQ] = useState("");
  const [level, setLevel] = useState("");
  const [status, setStatus] = useState("");
  const [incomplete, setIncomplete] = useState("");
  const [loading, setLoading] = useState(true);
  const [students, setStudents] = useState<Array<{ id: number; refNo: string; level: string; status: string; data: Record<string, unknown> }>>([]);

  async function search(): Promise<void> {
    setLoading(true);
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (level) params.set("level", level);
    if (status) params.set("status", status);
    if (incomplete) params.set("incomplete", incomplete);
    const result = await apiRequest<{ students?: typeof students }>(`/api/search?${params.toString()}`);
    if (result.ok) setStudents(result.data.students ?? []);
    setLoading(false);
  }

  useEffect(() => {
    void search();
  }, []);

  return (
    <>
      <PageHeader title="Search students" description="Find students by name, phone, CNIC, passport or university." />
      <section className="card">
        <form className="toolbar" onSubmit={(event) => { event.preventDefault(); void search(); }}>
          <label className="field wide"><span>Keywords</span><input value={q} placeholder="Name, phone, CNIC, passport, university" onChange={(event) => setQ(event.target.value)} /></label>
          <label className="field">
            <span>Level</span>
            <select value={level} onChange={(event) => setLevel(event.target.value)}>
              <option value="">All levels</option>
              <option value="bachelor_diploma">Bachelor / Diploma</option>
              <option value="master_phd">Master / PhD</option>
            </select>
          </label>
          <label className="field"><span>Status</span><input value={status} placeholder="e.g. New" onChange={(event) => setStatus(event.target.value)} /></label>
          <label className="field">
            <span>Completeness</span>
            <select value={incomplete} onChange={(event) => setIncomplete(event.target.value)}>
              <option value="">Any</option>
              <option value="true">Incomplete only</option>
            </select>
          </label>
          <button type="submit" className="btn btn-primary"><Icon name="search" />Search</button>
        </form>
        {loading ? (
          <div className="card-body stack" style={{ gap: 12 }}>{[0, 1, 2].map((n) => <Skeleton key={n} height={36} />)}</div>
        ) : students.length === 0 ? (
          <EmptyState icon="search" title="No students found" hint="Try different keywords or clear the filters." />
        ) : (
          <>
            <div className="table-wrap scroll">
              <table className="data">
                <thead><tr><th>Student</th><th>Reference</th><th>Level</th><th>Status</th></tr></thead>
                <tbody>
                  {students.map((student) => (
                    <tr key={student.id}>
                      <td><div className="row" style={{ gap: 10, flexWrap: "nowrap" }}><div className="avatar" style={{ background: "var(--neutral-bg)", color: "var(--text-2)" }}>{initials(studentName(student))}</div><span className="cell-strong">{studentName(student)}</span></div></td>
                      <td>{student.refNo}</td>
                      <td>{levelLabel(student.level)}</td>
                      <td><Badge tone={statusTone(student.status)} dot>{student.status}</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="card-footer" style={{ justifyContent: "flex-start", color: "var(--text-3)", fontSize: 12.5 }}>{students.length} {students.length === 1 ? "result" : "results"}</div>
          </>
        )}
      </section>
    </>
  );
}
