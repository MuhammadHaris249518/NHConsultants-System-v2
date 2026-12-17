import { useState, type FormEvent, type ReactElement, type ReactNode } from "react";
import { apiRequest } from "../lib/api.js";
import type { User } from "../lib/types.js";
import { Alert } from "../components/ui.js";
import { Icon } from "../components/Icon.js";

function AuthLayout({ children }: { children: ReactNode }): ReactElement {
  return (
    <div className="auth">
      <section className="auth-art">
        <div className="brand">
          <div className="brand-mark">NH</div>
          <div className="brand-text">
            <div className="brand-name">NH Educational Consultant</div>
            <div className="brand-sub">Islamabad</div>
          </div>
        </div>
        <div>
          <h2>Every student profile, document and application in one place.</h2>
          <p>A secure, offline-first workspace for your consultancy team.</p>
        </div>
        <div className="auth-points">
          <div><Icon name="shield" />Data stays on your office PC</div>
          <div><Icon name="students" />Student profiles with document checklists</div>
          <div><Icon name="applications" />University application tracking</div>
        </div>
      </section>
      <section className="auth-panel">{children}</section>
    </div>
  );
}

export function SetupPage({ onComplete }: { onComplete: (user: User) => void }): ReactElement {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setBusy(true);
    setError("");
    const form = new FormData(event.currentTarget);
    const result = await apiRequest<{ user?: User; error?: string }>("/api/setup", {
      method: "POST",
      body: JSON.stringify({
        username: String(form.get("username") ?? ""),
        displayName: String(form.get("displayName") ?? ""),
        password: String(form.get("password") ?? ""),
      }),
    });
    if (!result.ok || !result.data.user) {
      setError(result.data.error ?? "Setup failed");
    } else {
      onComplete(result.data.user);
    }
    setBusy(false);
  }

  return (
    <AuthLayout>
      <form className="auth-card" onSubmit={(event) => void submit(event)}>
        <div>
          <h1>First-run setup</h1>
          <p className="muted">Create the initial administrator account.</p>
        </div>
        <label className="field"><span>Username</span><input name="username" required minLength={3} autoComplete="username" /></label>
        <label className="field"><span>Display name</span><input name="displayName" required /></label>
        <label className="field"><span>Password</span><input name="password" type="password" required minLength={12} autoComplete="new-password" placeholder="At least 12 characters" /></label>
        {error && <Alert tone="danger">{error}</Alert>}
        <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? "Creating..." : "Create administrator"}</button>
      </form>
    </AuthLayout>
  );
}

export function LoginPage({ onLogin }: { onLogin: (user: User) => void }): ReactElement {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setError("");
    setBusy(true);
    const form = new FormData(event.currentTarget);
    const result = await apiRequest<{ user?: User; error?: string }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({
        username: String(form.get("username") ?? ""),
        password: String(form.get("password") ?? ""),
      }),
    });
    if (!result.ok || !result.data.user) {
      setError(result.data.error ?? "Login failed");
    } else {
      onLogin(result.data.user);
    }
    setBusy(false);
  }

  return (
    <AuthLayout>
      <form className="auth-card" onSubmit={(event) => void submit(event)}>
        <div>
          <div className="brand-mark">NH</div>
          <h1>Welcome back</h1>
          <p className="muted">Sign in to NHEC Student Profiles.</p>
        </div>
        <label className="field"><span>Username</span><input name="username" required autoComplete="username" autoFocus /></label>
        <label className="field"><span>Password</span><input name="password" type="password" required autoComplete="current-password" /></label>
        {error && <Alert tone="danger">{error}</Alert>}
        <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? "Signing in..." : "Sign in"}</button>
      </form>
    </AuthLayout>
  );
}

