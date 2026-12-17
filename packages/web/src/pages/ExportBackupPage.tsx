import { useEffect, useState, type ReactElement } from "react";
import { apiRequest } from "../lib/api.js";
import { Badge, PageHeader, Skeleton, useToast } from "../components/ui.js";
import { Icon } from "../components/Icon.js";

export function ExportBackupPage(): ReactElement {
  const notify = useToast();
  const [includeInternal, setIncludeInternal] = useState(false);
  const [status, setStatus] = useState<Record<string, unknown> | null>(null);
  const [busy, setBusy] = useState("");

  async function loadStatus(): Promise<void> {
    const result = await apiRequest<Record<string, unknown>>("/api/backup/status");
    if (result.ok) setStatus(result.data);
  }

  useEffect(() => {
    void loadStatus();
  }, []);

  async function backupNow(): Promise<void> {
    setBusy("backup");
    const result = await apiRequest<{ error?: string }>("/api/backup/now", {
      method: "POST",
      body: "{}",
    });
    if (!result.ok) notify("error", result.data.error ?? "Backup failed");
    else notify("success", "Backup completed");
    await loadStatus();
    setBusy("");
  }

  async function exportZip(): Promise<void> {
    setBusy("export");
    const response = await fetch("/api/export/zip", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ scope: "all", includeInternal }),
    });
    if (!response.ok) {
      notify("error", "Export failed");
      setBusy("");
      return;
    }
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "NHEC-export.zip";
    link.click();
    URL.revokeObjectURL(url);
    notify("success", "Export downloaded");
    setBusy("");
  }

  const latest = status?.latest as { status?: string } | null | undefined;
  const backups = status && Array.isArray(status.availableBackups) ? status.availableBackups as Array<{ name: string }> : [];

  return (
    <>
      <PageHeader title="Export & backup" description="Take your data out of the system or keep a safe copy." />
      <div className="grid cols-2">
        <section className="card">
          <div className="card-header"><div><h2 className="card-title">Export data</h2><p className="card-sub">Download student data and documents</p></div></div>
          <div className="card-body stack" style={{ gap: 16 }}>
            <label className="check-row">
              <input type="checkbox" checked={includeInternal} onChange={(event) => setIncludeInternal(event.target.checked)} />
              Include internal documents and Bank Statement
            </label>
            <div className="row">
              <button type="button" className="btn btn-primary" disabled={busy === "export"} onClick={() => void exportZip()}>
                <Icon name="download" />{busy === "export" ? "Preparing..." : "Export all as ZIP"}
              </button>
              <a className="btn btn-secondary" href="/api/export/applications.xlsx" target="_blank" rel="noreferrer"><Icon name="download" />Applications Excel</a>
            </div>
          </div>
        </section>
        <section className="card">
          <div className="card-header">
            <div><h2 className="card-title">Backups</h2><p className="card-sub">Local copies of the database and files</p></div>
            <button type="button" className="btn btn-primary btn-sm" disabled={busy === "backup"} onClick={() => void backupNow()}>
              <Icon name="database" />{busy === "backup" ? "Backing up..." : "Backup now"}
            </button>
          </div>
          <div className="card-body stack" style={{ gap: 16 }}>
            {!status ? <Skeleton height={60} /> : (
              <>
                <div className="grid cols-2">
                  <div><span className="label">Latest backup</span><div style={{ marginTop: 4 }}><Badge tone={latest?.status === "success" || latest?.status === "ok" ? "success" : latest?.status ? "warning" : "neutral"} dot>{latest?.status ?? "No backup yet"}</Badge></div></div>
                  <div><span className="label">Backup folder</span><div style={{ marginTop: 4, overflowWrap: "anywhere" }}><code>{String(status.backupDir ?? "—")}</code></div></div>
                </div>
                <hr className="divider" />
                <div>
                  <span className="label">Available backups</span>
                  {backups.length === 0
                    ? <p className="faint" style={{ marginTop: 6 }}>No backups found.</p>
                    : <ul style={{ marginTop: 8 }}>{backups.map((entry) => (
                      <li key={entry.name} className="doc-row"><div className="doc-icon"><Icon name="database" /></div><span className="cell-strong" style={{ overflowWrap: "anywhere" }}>{entry.name}</span></li>
                    ))}</ul>}
                </div>
              </>
            )}
          </div>
        </section>
      </div>
    </>
  );
}
