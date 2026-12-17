import { useState, type FormEvent, type ReactElement } from "react";
import { apiRequest } from "../lib/api.js";
import { Alert, Badge, PageHeader, useToast } from "../components/ui.js";
import { Icon } from "../components/Icon.js";

interface ImportRow {
  rowNumber: number;
  previewStatus: "valid" | "error" | "duplicate";
  data: Record<string, unknown>;
  errors: string[];
  duplicate_student_id: number | null;
  action: "new" | "update";
}

interface ImportPreview {
  batchId: number;
  fatalError: string | null;
  totalRows: number;
  validRows: number;
  duplicateRows: number;
  errorRows: number;
  rows: ImportRow[];
}

export function ImportPage(): ReactElement {
  const notify = useToast();
  const [level, setLevel] = useState<"bachelor_diploma" | "master_phd">("bachelor_diploma");
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function previewImport(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setBusy(true);
    setError("");
    const form = new FormData(event.currentTarget);
    const file = form.get("file");
    if (!(file instanceof File)) {
      setError("Select an Excel workbook");
      setBusy(false);
      return;
    }
    const upload = new FormData();
    upload.set("level", level);
    upload.set("file", file, file.name);
    const response = await fetch("/api/import/preview", {
      method: "POST",
      body: upload,
      credentials: "same-origin",
    });
    const data = await response.json().catch(() => ({})) as ImportPreview & { error?: string };
    if (!response.ok) {
      setError(data.error ?? data.fatalError ?? "Import preview failed");
      setPreview(null);
    } else {
      setPreview({
        batchId: data.batchId,
        fatalError: data.fatalError,
        totalRows: data.totalRows,
        validRows: data.validRows,
        duplicateRows: data.duplicateRows,
        errorRows: data.errorRows,
        rows: data.rows,
      });
    }
    setBusy(false);
  }

  async function commitImport(): Promise<void> {
    if (!preview) return;
    setBusy(true);
    setError("");
    const result = await apiRequest<{ ok?: boolean; error?: string }>(
      `/api/import/batches/${preview.batchId}/commit`,
      { method: "POST", body: "{}" },
    );
    if (!result.ok) {
      setError(result.data.error ?? "Commit failed");
    } else {
      setPreview(null);
      notify("success", "Import completed");
    }
    setBusy(false);
  }

  return (
    <>
      <PageHeader title="Excel import" description="Upload a workbook, review the preview, then confirm the import." />
      {error && <Alert tone="danger">{error}</Alert>}
      <form className="card" onSubmit={(event) => void previewImport(event)}>
        <div className="card-header"><div><h2 className="card-title">1. Choose a workbook</h2><p className="card-sub">.xlsx or .xls files are supported</p></div></div>
        <div className="card-body grid cols-3">
          <label className="field">
            <span>Profile level</span>
            <select value={level} onChange={(event) => setLevel(event.target.value as "bachelor_diploma" | "master_phd")}>
              <option value="bachelor_diploma">Bachelor / Diploma</option>
              <option value="master_phd">Master / PhD</option>
            </select>
          </label>
          <label className="field span-all" style={{ gridColumn: "span 2" }}><span>Excel file</span><input type="file" name="file" accept=".xlsx,.xls" required /></label>
        </div>
        <div className="card-footer" style={{ justifyContent: "space-between" }}>
          <a className="btn btn-secondary" href={`/api/import/template?level=${level}`} target="_blank" rel="noreferrer"><Icon name="download" />Download template</a>
          <button type="submit" className="btn btn-primary" disabled={busy}><Icon name="search" />{busy ? "Checking..." : "Preview import"}</button>
        </div>
      </form>

      {preview && (
        <section className="card">
          <div className="card-header">
            <div><h2 className="card-title">2. Review and confirm</h2><p className="card-sub">Fix any errors in the workbook and preview again if needed</p></div>
            <div className="row">
              {preview.errorRows > 0 && (
                <a className="btn btn-secondary btn-sm" href={`/api/import/batches/${preview.batchId}/errors`} target="_blank" rel="noreferrer"><Icon name="download" />Error report</a>
              )}
              <button type="button" className="btn btn-primary" disabled={busy || preview.errorRows > 0 || preview.fatalError !== null} onClick={() => void commitImport()}>
                <Icon name="check" />Confirm import
              </button>
            </div>
          </div>
          <div className="card-body">
            <div className="row" style={{ gap: 8 }}>
              <Badge>{preview.totalRows} rows</Badge>
              <Badge tone="success">{preview.validRows} valid</Badge>
              <Badge tone="warning">{preview.duplicateRows} duplicates</Badge>
              <Badge tone="danger">{preview.errorRows} errors</Badge>
            </div>
            {preview.fatalError && <div style={{ marginTop: 16 }}><Alert tone="danger">{preview.fatalError}</Alert></div>}
          </div>
          <div className="table-wrap scroll" style={{ borderTop: "1px solid var(--border)" }}>
            <table className="data">
              <thead><tr><th>Row</th><th>Action</th><th>Status</th><th>Errors</th></tr></thead>
              <tbody>
                {preview.rows.map((row) => (
                  <tr key={row.rowNumber}>
                    <td className="cell-strong">{row.rowNumber}</td>
                    <td><Badge tone={row.action === "new" ? "info" : "primary"}>{row.action === "new" ? "New" : "Update"}</Badge></td>
                    <td><Badge tone={row.previewStatus === "valid" ? "success" : row.previewStatus === "error" ? "danger" : "warning"} dot>{row.previewStatus}</Badge></td>
                    <td className="muted">{row.errors.join("; ") || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  );
}
