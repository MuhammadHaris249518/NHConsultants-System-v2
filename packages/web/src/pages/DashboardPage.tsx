import { useEffect, useState, type ReactElement } from "react";
import type { User } from "../lib/types.js";
import { apiRequest } from "../lib/api.js";
import { formatDate, levelLabel } from "../lib/format.js";
import { Alert, Badge, BarList, EmptyState, PageHeader, Skeleton } from "../components/ui.js";
import { Icon } from "../components/Icon.js";

interface DashboardData {
  studentsByLevel: Array<{ level: string; count: number }>;
  studentsByStatus: Array<{ status: string; count: number }>;
  incomplete: number;
  expiringDocuments: Array<{ id: number; type: string; studentId: number; validity: string }>;
  upcomingDeadlines: Array<{ refNo: string; university: string; deadline: string }>;
  totalStudents: number;
}

export function DashboardPage({ user }: { user: User }): ReactElement {
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    void (async () => {
      const result = await apiRequest<Partial<DashboardData>>("/api/dashboard");
      if (result.ok) {
        setDashboard({
          studentsByLevel: result.data.studentsByLevel ?? [],
          studentsByStatus: result.data.studentsByStatus ?? [],
          incomplete: result.data.incomplete ?? 0,
          expiringDocuments: result.data.expiringDocuments ?? [],
          upcomingDeadlines: result.data.upcomingDeadlines ?? [],
          totalStudents: result.data.totalStudents ?? 0,
        });
      } else {
        setError("Could not load the dashboard.");
      }
    })();
  }, []);

  const firstName = user.displayName.trim().split(/\s+/)[0] ?? user.displayName;

  return (
    <>
      <PageHeader title={`Welcome back, ${firstName}`} description="Here is what is happening across your students and applications." />
      {error && <Alert tone="danger">{error}</Alert>}
      {!dashboard && !error && (
        <div className="stats">
          {[0, 1, 2, 3].map((n) => <div className="card stat" key={n}><Skeleton height={44} /></div>)}
        </div>
      )}
      {dashboard && (
        <>
          <div className="stats">
            <div className="card stat">
              <div className="stat-icon"><Icon name="students" /></div>
              <div><div className="stat-value">{dashboard.totalStudents}</div><div className="stat-label">Total students</div></div>
            </div>
            <div className="card stat">
              <div className="stat-icon warning"><Icon name="alert" /></div>
              <div><div className="stat-value">{dashboard.incomplete}</div><div className="stat-label">Incomplete profiles</div></div>
            </div>
            <div className="card stat">
              <div className="stat-icon info"><Icon name="calendar" /></div>
              <div><div className="stat-value">{dashboard.upcomingDeadlines.length}</div><div className="stat-label">Upcoming deadlines</div></div>
            </div>
            <div className="card stat">
              <div className="stat-icon danger"><Icon name="clock" /></div>
              <div><div className="stat-value">{dashboard.expiringDocuments.length}</div><div className="stat-label">Expiring documents</div></div>
            </div>
          </div>

          <div className="grid cols-2 dash">
            <section className="card">
              <div className="card-header"><div><h2 className="card-title">Students by level</h2></div></div>
              <div className="card-body">
                <BarList rows={dashboard.studentsByLevel.map((row) => ({ key: row.level, count: row.count }))} format={levelLabel} />
              </div>
            </section>
            <section className="card">
              <div className="card-header"><div><h2 className="card-title">Students by status</h2></div></div>
              <div className="card-body">
                <BarList rows={dashboard.studentsByStatus.map((row) => ({ key: row.status, count: row.count }))} />
              </div>
            </section>
          </div>

          <div className="grid cols-2 dash">
            <section className="card">
              <div className="card-header"><div><h2 className="card-title">Upcoming deadlines</h2><p className="card-sub">Application deadlines coming up soon</p></div></div>
              {dashboard.upcomingDeadlines.length === 0
                ? <EmptyState icon="calendar" title="No upcoming deadlines" />
                : (
                  <div className="table-wrap">
                    <table className="data">
                      <thead><tr><th>Student</th><th>University</th><th>Deadline</th></tr></thead>
                      <tbody>
                        {dashboard.upcomingDeadlines.map((row) => (
                          <tr key={`${row.refNo}-${row.university}-${row.deadline}`}>
                            <td className="cell-strong nowrap">{row.refNo}</td>
                            <td>{row.university}</td>
                            <td><Badge tone="info">{formatDate(row.deadline)}</Badge></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
            </section>
            <section className="card">
              <div className="card-header"><div><h2 className="card-title">Expiring documents</h2><p className="card-sub">Documents that need renewal</p></div></div>
              {dashboard.expiringDocuments.length === 0
                ? <EmptyState icon="file" title="No documents expiring soon" />
                : (
                  <div className="table-wrap">
                    <table className="data">
                      <thead><tr><th>Document</th><th>Student ID</th><th>Validity</th></tr></thead>
                      <tbody>
                        {dashboard.expiringDocuments.map((row) => (
                          <tr key={row.id}>
                            <td className="cell-strong">{row.type}</td>
                            <td>#{row.studentId}</td>
                            <td><Badge tone="warning">{formatDate(row.validity)}</Badge></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
            </section>
          </div>
        </>
      )}
    </>
  );
}
