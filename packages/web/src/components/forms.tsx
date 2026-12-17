import { useMemo, type FormEvent, type ReactElement } from "react";
import { getFieldRegistry, getGroupRegistry, normalizePhone, type StudentLevel } from "@nhec/shared";
import { Badge } from "./ui.js";
import { Icon } from "./Icon.js";

export interface DynamicFormProps {
  level: StudentLevel;
  value: Record<string, unknown>;
  onChange: (value: Record<string, unknown>) => void;
  onSubmit?: (value: Record<string, unknown>) => void;
  submitLabel?: string;
}

function stringValue(value: unknown): string {
  return typeof value === "string" ? value : "";
}

export function DynamicForm({ level, value, onChange, onSubmit, submitLabel = "Save" }: DynamicFormProps): ReactElement {
  const fields = useMemo(() => getFieldRegistry(level), [level]);
  const groups = useMemo(() => getGroupRegistry(level), [level]);

  function setField(key: string, fieldValue: string): void {
    onChange({ ...value, [key]: fieldValue });
  }

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (!onSubmit) return;
    const normalized = { ...value };
    if (typeof normalized.phone === "string") {
      normalized.phone = normalizePhone(normalized.phone);
    }
    if (typeof normalized.whatsapp === "string") {
      normalized.whatsapp = normalizePhone(normalized.whatsapp);
    }
    onSubmit(normalized);
  }

  return (
    <form className="dynamic-form" onSubmit={submit}>
      {groups.map((group) => {
        const groupFields = fields.filter((field) => field.group === group.key);
        if (groupFields.length === 0) return null;
        const internal = group.key === "internal";
        return (
          <fieldset key={group.key} className={`form-section${internal ? " internal" : ""}`}>
            <legend className="sr-only">{group.label.en}</legend>
            <div className="section-title">
              <span>{group.label.en}</span>
              {internal && <Badge tone="warning">Internal only</Badge>}
            </div>
            <div className="section-body grid cols-2">
              {groupFields.map((field) => (
                <label key={field.key} className={`field${field.type === "textarea" ? " span-all" : ""}`}>
                  <span>{field.label.en}{field.required && <b className="req">*</b>}</span>
                  {field.type === "textarea" ? (
                    <textarea
                      value={stringValue(value[field.key])}
                      required={field.required}
                      onChange={(event) => setField(field.key, event.target.value)}
                    />
                  ) : field.type === "select" ? (
                    <select
                      value={stringValue(value[field.key])}
                      required={field.required}
                      onChange={(event) => setField(field.key, event.target.value)}
                    >
                      <option value="">Select</option>
                      {field.options?.map((option) => (
                        <option key={option.value} value={option.value}>{option.label.en}</option>
                      ))}
                    </select>
                  ) : field.type === "video" ? (
                    <input
                      type="file"
                      accept="video/*"
                      onChange={(event) => setField(field.key, event.target.files?.[0]?.name ?? "")}
                    />
                  ) : (
                    <input
                      type={field.type === "date" ? "date" : field.type === "number" ? "number" : field.type === "email" ? "email" : "text"}
                      value={typeof value[field.key] === "string" || typeof value[field.key] === "number" ? String(value[field.key]) : ""}
                      required={field.required}
                      onChange={(event) => setField(field.key, event.target.value)}
                    />
                  )}
                </label>
              ))}
            </div>
          </fieldset>
        );
      })}
      {onSubmit && (
        <div className="form-actions">
          <button type="submit" className="btn btn-primary"><Icon name="check" />{submitLabel}</button>
        </div>
      )}
    </form>
  );
}


