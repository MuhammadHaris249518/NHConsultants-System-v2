import { useEffect, useState, type ReactElement } from "react";
import type { Student } from "../lib/types.js";
import { apiRequest } from "../lib/api.js";
import { studentName } from "../lib/format.js";
import { Alert, Badge, EmptyState, PageHeader, useToast } from "../components/ui.js";
import { Icon } from "../components/Icon.js";

export function MessagesPage(): ReactElement {
  const notify = useToast();
  const [students, setStudents] = useState<Student[]>([]);
  const [studentId, setStudentId] = useState("");
  const [language, setLanguage] = useState<"en" | "ur">("en");
  const [preview, setPreview] = useState<{ text: string; score: number; whatChangedSinceLastMessage: number } | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void (async () => {
      const result = await apiRequest<{ students?: Student[] }>("/api/students");
      if (result.ok) setStudents(result.data.students ?? []);
    })();
  }, []);

  async function loadPreview(): Promise<void> {
    if (!studentId) return;
    setError("");
    setBusy(true);
    const result = await apiRequest<{ text?: string; score?: number; whatChangedSinceLastMessage?: number; error?: string }>(
      `/api/students/${studentId}/message-preview?language=${language}`,
    );
    if (!result.ok) setError(result.data.error ?? "Could not prepare message");
    else setPreview({
      text: result.data.text ?? "",
      score: result.data.score ?? 0,
      whatChangedSinceLastMessage: result.data.whatChangedSinceLastMessage ?? 0,
    });
    setBusy(false);
  }

  async function copyAndLog(): Promise<void> {
    if (!preview || !studentId) return;
    let copied = false;
    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(preview.text);
        copied = true;
      } catch {
        copied = false;
      }
    }
    if (!copied) {
      const area = document.createElement("textarea");
      area.value = preview.text;
      document.body.appendChild(area);
      area.select();
      copied = document.execCommand("copy");
      area.remove();
    }
    await apiRequest(`/api/students/${studentId}/messages`, {
      method: "POST",
      body: JSON.stringify({ kind: "missing_info", language, text: preview.text }),
    });
    notify(copied ? "success" : "info", copied ? "Message copied and logged" : "Message logged (copy manually)");
  }

  return (
    <>
      <PageHeader title="Missing-information message" description="Prepare a message asking a student for the details that are still missing." />
      {error && <Alert tone="danger">{error}</Alert>}
      <div className="split" style={{ gridTemplateColumns: "340px minmax(0, 1fr)" }}>
        <section className="card">
          <div className="card-header"><h2 className="card-title">Message settings</h2></div>
          <div className="card-body stack" style={{ gap: 16 }}>
            <label className="field">
              <span>Student</span>
              <select value={studentId} onChange={(event) => setStudentId(event.target.value)}>
                <option value="">Select student</option>
                {students.map((student) => <option key={student.id} value={student.id}>{student.refNo} — {studentName(student)}</option>)}
              </select>
            </label>
            <label className="field">
              <span>Language</span>
              <select value={language} onChange={(event) => setLanguage(event.target.value as "en" | "ur")}>
                <option value="en">English</option>
                <option value="ur">Urdu</option>
              </select>
            </label>
            <button type="button" className="btn btn-primary" disabled={!studentId || busy} onClick={() => void loadPreview()}>
              <Icon name="messages" />{busy ? "Preparing..." : "Prepare message"}
            </button>
          </div>
        </section>
        <section className="card">
          <div className="card-header">
            <div><h2 className="card-title">Preview</h2><p className="card-sub">Review the text, then copy it to send</p></div>
            {preview && <button type="button" className="btn btn-primary btn-sm" onClick={() => void copyAndLog()}><Icon name="copy" />Copy and log</button>}
          </div>
          {preview ? (
            <div className="card-body stack" style={{ gap: 16 }}>
              <div className="row" style={{ gap: 8 }}>
                <Badge tone={preview.score >= 80 ? "success" : preview.score >= 50 ? "warning" : "danger"} dot>{preview.score}% complete</Badge>
                <Badge tone="info">{preview.whatChangedSinceLastMessage} changes since last message</Badge>
              </div>
              <textarea className="message-box" value={preview.text} readOnly dir="auto" aria-label="Message text" />
            </div>
          ) : (
            <EmptyState icon="messages" title="No message prepared" hint="Select a student and click “Prepare message”." />
          )}
        </section>
      </div>
    </>
  );
}
