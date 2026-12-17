import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactElement, type ReactNode } from "react";
import { Icon, type IconName } from "./Icon.js";
import type { Tone } from "../lib/types.js";

type ToastKind = "success" | "error" | "info";
interface ToastItem { id: number; kind: ToastKind; message: string }

const ToastContext = createContext<(kind: ToastKind, message: string) => void>(() => undefined);

export function useToast(): (kind: ToastKind, message: string) => void {
  return useContext(ToastContext);
}

export function ToastProvider({ children }: { children: ReactNode }): ReactElement {
  const [items, setItems] = useState<ToastItem[]>([]);
  const counter = useRef(0);

  const notify = useCallback((kind: ToastKind, message: string) => {
    counter.current += 1;
    const id = counter.current;
    setItems((current) => [...current, { id, kind, message }]);
    window.setTimeout(() => setItems((current) => current.filter((item) => item.id !== id)), 4200);
  }, []);

  return (
    <ToastContext.Provider value={notify}>
      {children}
      <div className="toasts" aria-live="polite">
        {items.map((item) => (
          <div key={item.id} className={`toast ${item.kind}`} role="status">
            <Icon name={item.kind === "error" ? "alert" : item.kind === "success" ? "checkCircle" : "info"} />
            <span>{item.message}</span>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function Badge({ tone = "neutral", dot = false, children }: { tone?: Tone; dot?: boolean; children: ReactNode }): ReactElement {
  return <span className={`badge ${tone}${dot ? " dot" : ""}`}>{children}</span>;
}

export function Alert({ tone = "info", action, children }: { tone?: "danger" | "warning" | "success" | "info"; action?: ReactNode; children: ReactNode }): ReactElement {
  const icon: IconName = tone === "danger" || tone === "warning" ? "alert" : tone === "success" ? "checkCircle" : "info";
  return (
    <div className={`alert ${tone}`} role={tone === "danger" ? "alert" : "status"}>
      <Icon name={icon} />
      <div className="alert-body">{children}</div>
      {action}
    </div>
  );
}

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }): ReactElement {
  return (
    <div className="page-header">
      <div>
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {actions && <div className="row">{actions}</div>}
    </div>
  );
}

export function EmptyState({ icon = "inbox", title, hint }: { icon?: IconName; title: string; hint?: string }): ReactElement {
  return (
    <div className="empty">
      <div className="empty-icon"><Icon name={icon} size={22} /></div>
      <strong>{title}</strong>
      {hint && <span>{hint}</span>}
    </div>
  );
}

export function Skeleton({ height = 16, width = "100%" }: { height?: number; width?: string }): ReactElement {
  return <div className="skeleton" style={{ height, width }} />;
}

export function Modal({ title, onClose, children, footer, size = "md" }: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  size?: "md" | "lg";
}): ReactElement {
  useEffect(() => {
    function onKey(event: KeyboardEvent): void {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div className={`modal${size === "lg" ? " lg" : ""}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head">
          <h3>{title}</h3>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose} aria-label="Close"><Icon name="x" /></button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  );
}

export function ConfirmDialog({ title, message, confirmLabel, busy = false, onConfirm, onCancel }: {
  title: string;
  message: string;
  confirmLabel: string;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}): ReactElement {
  return (
    <Modal
      title={title}
      onClose={onCancel}
      footer={(
        <>
          <button type="button" className="btn btn-secondary" onClick={onCancel} disabled={busy}>Cancel</button>
          <button type="button" className="btn btn-danger" onClick={onConfirm} disabled={busy}>{busy ? "Please wait..." : confirmLabel}</button>
        </>
      )}
    >
      <p className="muted">{message}</p>
    </Modal>
  );
}

export function BarList({ rows, format }: { rows: Array<{ key: string; count: number }>; format?: (key: string) => string }): ReactElement {
  const max = Math.max(1, ...rows.map((row) => row.count));
  if (rows.length === 0) return <EmptyState icon="info" title="No data yet" />;
  return (
    <div className="bars">
      {rows.map((row) => (
        <div className="bar-row" key={row.key}>
          <span className="bar-label" title={row.key}>{format ? format(row.key) : row.key}</span>
          <div className="bar-track"><div className="bar-fill" style={{ width: `${(row.count / max) * 100}%` }} /></div>
          <span className="bar-count">{row.count}</span>
        </div>
      ))}
    </div>
  );
}

