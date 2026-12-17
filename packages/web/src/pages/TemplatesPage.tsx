import { useEffect, useState, type ReactElement } from "react";
import { apiRequest } from "../lib/api.js";
import { Badge, EmptyState, PageHeader, Skeleton, useToast } from "../components/ui.js";
import { Icon } from "../components/Icon.js";

export function TemplatesPage(): ReactElement {
  const notify = useToast();
  const [templates, setTemplates] = useState<Array<{ id: number; kind: string; language: string; name: string; body: string; active: number }>>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [body, setBody] = useState("");
  const [name, setName] = useState("");

  async function load(): Promise<void> {
    const result = await apiRequest<{ templates?: typeof templates }>("/api/templates");
    if (result.ok) setTemplates(result.data.templates ?? []);
    setLoading(false);
  }

  useEffect(() => {
    void load();
  }, []);

  async function save(): Promise<void> {
    if (selectedId === null) return;
    const result = await apiRequest(`/api/templates/${selectedId}`, {
      method: "PUT",
      body: JSON.stringify({ name, body, active: true }),
    });
    if (result.ok) notify("success", "Template saved");
    else notify("error", "Could not save template");
    await load();
  }

  return (
    <>
      <PageHeader title="Message templates" description="Edit the wording used for student messages." />
      <div className={selectedId !== null ? "split" : undefined} style={selectedId !== null ? { gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1.1fr)" } : undefined}>
        <section className="card">
          {loading ? (
            <div className="card-body stack" style={{ gap: 12 }}>{[0, 1, 2].map((n) => <Skeleton key={n} height={36} />)}</div>
          ) : templates.length === 0 ? (
            <EmptyState icon="templates" title="No templates yet" />
          ) : (
            <div className="table-wrap">
              <table className="data">
                <thead><tr><th>Name</th><th>Kind</th><th>Language</th><th /></tr></thead>
                <tbody>
                  {templates.map((template) => (
                    <tr key={template.id} className={template.id === selectedId ? "selected" : undefined}>
                      <td className="cell-strong">{template.name}</td>
                      <td>{template.kind}</td>
                      <td><Badge tone="info">{template.language.toUpperCase()}</Badge></td>
                      <td className="actions">
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => {
                          setSelectedId(template.id);
                          setName(template.name);
                          setBody(template.body);
                        }}><Icon name="edit" />Edit</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
        {selectedId !== null && (
          <section className="card">
            <div className="card-header"><h2 className="card-title">Edit template</h2>
              <button type="button" className="btn btn-ghost btn-sm" aria-label="Close editor" onClick={() => setSelectedId(null)}><Icon name="x" /></button>
            </div>
            <div className="card-body stack" style={{ gap: 16 }}>
              <label className="field"><span>Name</span><input value={name} onChange={(event) => setName(event.target.value)} /></label>
              <label className="field"><span>Body</span><textarea style={{ minHeight: 220 }} value={body} onChange={(event) => setBody(event.target.value)} dir="auto" /></label>
            </div>
            <div className="card-footer">
              <button type="button" className="btn btn-secondary" onClick={() => setSelectedId(null)}>Cancel</button>
              <button type="button" className="btn btn-primary" onClick={() => void save()}><Icon name="check" />Save template</button>
            </div>
          </section>
        )}
      </div>
    </>
  );
}
