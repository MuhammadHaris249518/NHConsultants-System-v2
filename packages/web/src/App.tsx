import { useEffect, useState, type ReactElement } from "react";
import { apiRequest } from "./lib/api.js";
import type { User } from "./lib/types.js";
import { Alert, ToastProvider } from "./components/ui.js";
import { Shell } from "./components/layout/AppShell.js";
import { LoginPage, SetupPage } from "./pages/AuthPages.js";

export function App(): ReactElement {
  return (
    <ToastProvider>
      <Root />
    </ToastProvider>
  );
}
function Root(): ReactElement {
  const [loading, setLoading] = useState(true);
  const [bootError, setBootError] = useState("");
  const [setupRequired, setSetupRequired] = useState(false);
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        const setup = await apiRequest<{ setupRequired: boolean }>("/api/setup/status");
        setSetupRequired(setup.data.setupRequired);
        if (!setup.data.setupRequired) {
          const me = await apiRequest<{ user?: User; error?: string }>("/api/auth/me");
          if (me.ok && me.data.user) {
            setUser(me.data.user);
          }
        }
      } catch {
        setBootError("Cannot reach the NHEC service. Please check that it is running and refresh this page.");
      }
      setLoading(false);
    })();
  }, []);

  if (loading) {
    return <div className="boot" role="status" aria-label="Loading"><div className="spinner lg" /></div>;
  }
  if (bootError) {
    return <div className="boot"><div style={{ maxWidth: 440, padding: 24 }}><Alert tone="danger">{bootError}</Alert></div></div>;
  }
  if (setupRequired) {
    return <SetupPage onComplete={(created) => { setSetupRequired(false); setUser(created); }} />;
  }
  if (!user) {
    return <LoginPage onLogin={setUser} />;
  }
  return (
    <Shell
      key={user.id}
      user={user}
      onLogout={() => {
        void apiRequest("/api/auth/logout", { method: "POST" }).then(() => setUser(null));
      }}
    />
  );
}
