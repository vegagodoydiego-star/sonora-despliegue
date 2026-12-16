"use client";
import { createContext, useContext, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, LayoutDashboard, LogOut, Plus, QrCode, Tag } from "lucide-react";
import { isDemo, signIn } from "@/lib/events";

const TokenContext = createContext<string | undefined>(undefined);
export const useAdminToken = () => useContext(TokenContext);

export function AdminSession({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<{ token: string; username: string } | null>(null);
  const pathname = usePathname();
  if (!isDemo && !session) return <Login onLogin={setSession} />;

  return <TokenContext.Provider value={session?.token}>
    <div className="admin-shell container">
      <aside className="admin-sidebar">
        <strong>Administración</strong>
        <nav aria-label="Administración">
          <Link href="/admin" aria-current={pathname === "/admin" ? "page" : undefined}><LayoutDashboard size={18} aria-hidden="true" /> Resumen</Link>
          <Link href="/admin/eventos" aria-current={pathname === "/admin/eventos" ? "page" : undefined}><CalendarDays size={18} aria-hidden="true" /> Eventos</Link>
          <Link href="/admin/eventos/nuevo" aria-current={pathname === "/admin/eventos/nuevo" ? "page" : undefined}><Plus size={18} aria-hidden="true" /> Crear evento</Link>
          <Link href="/admin/promociones" aria-current={pathname.startsWith("/admin/promociones") ? "page" : undefined}><Tag size={18} aria-hidden="true" /> Promociones</Link>
          <Link href="/admin/escaner" aria-current={pathname === "/admin/escaner" ? "page" : undefined}><QrCode size={18} aria-hidden="true" /> Escáner QR</Link>
        </nav>
        {session && <button className="text-button sign-out" onClick={() => setSession(null)}><LogOut size={17} aria-hidden="true" /> Cerrar sesión</button>}
      </aside>
      <div className="admin-content">{children}</div>
    </div>
  </TokenContext.Provider>;
}

function Login({ onLogin }: { onLogin: (session: { token: string; username: string }) => void }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const values = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      onLogin(await signIn(String(values.get("username")).trim(), String(values.get("password"))));
    } catch (error) {
      setError(error instanceof Error ? error.message : "No se pudo iniciar sesión.");
    } finally { setBusy(false); }
  }

  return <div className="container section">
    <form className="panel login-form" onSubmit={submit}>
      <p className="eyebrow">Sonora Producciones</p>
      <h1>Acceso administrativo</h1>
      <p>Ingresa con la cuenta entregada por el profesor.</p>
      <label>Usuario <input name="username" autoComplete="username" required /></label>
      <label>Contraseña <input name="password" type="password" autoComplete="current-password" required /></label>
      {error && <p className="error-text" role="alert">{error}</p>}
      <button className="button primary" disabled={busy}>{busy ? "Ingresando…" : "Ingresar"}</button>
    </form>
  </div>;
}
