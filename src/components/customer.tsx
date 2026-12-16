"use client";
import {
  createContext,
  useContext,
  useState,
  useEffect,
  type ReactNode,
  type FormEvent,
} from "react";
import { isDemo, request } from "@/lib/events";
import { TicketQR } from "./ticket-qr";
import type { Ticket } from "@/lib/tickets";

type Session = { token: string; user: { name: string; email: string } };
const Customer = createContext<{
  session: Session | null;
  change: (s: Session | null) => void;
}>({ session: null, change: () => {} });
export const useCustomer = () => useContext(Customer);
export function CustomerProvider({ children }: { children: ReactNode }) {
  const [session, change] = useState<Session | null>(null);
  return (
    <Customer.Provider value={{ session, change }}>
      {children}
    </Customer.Provider>
  );
}
export function CustomerLogin() {
  const { change } = useCustomer();
  const [signup, setSignup] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email")).trim(),
      password = String(f.get("password")),
      name = String(f.get("name")).trim();
    setBusy(true);
    setError("");
    try {
      if (signup) {
        if (!name) throw Error("Ingresa tu nombre.");
        await request("/auth/register", {
          method: "POST",
          body: JSON.stringify({ name, email, password }),
        });
        setSignup(false);
      }
      const result = await request<Session>("/auth/signin", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      if (!result?.data?.token || !result.data.user?.email)
        throw Error("El servidor no entregó una sesión válida.");
      change(result.data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo iniciar sesión.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="panel event-form account" onSubmit={submit}>
      <p className="eyebrow">Cuenta de cliente</p>
      <h2>{signup ? "Crea tu cuenta" : "Inicia sesión"}</h2>
      <p>
        Usa tu cuenta para comprar y recuperar tus entradas desde otro
        dispositivo.
      </p>
      {signup && (
        <label>
          Nombre completo
          <input name="name" autoComplete="name" required maxLength={150} />
        </label>
      )}
      <label>
        Correo electrónico
        <input type="email" name="email" autoComplete="email" required />
      </label>
      <label>
        Contraseña
        <input
          type="password"
          name="password"
          required
          minLength={signup ? 8 : 1}
          maxLength={200}
          autoComplete={signup ? "new-password" : "current-password"}
        />
      </label>
      {signup && (
        <small>
          Usa al menos 8 caracteres. Para el curso, usa datos ficticios y una
          contraseña exclusiva.
        </small>
      )}
      {error && (
        <p role="alert" className="error-text">
          {error}
        </p>
      )}
      <button className="button primary" disabled={busy}>
        {busy ? "Conectando…" : signup ? "Crear cuenta" : "Ingresar"}
      </button>
      <button
        className="text-button"
        disabled={busy}
        type="button"
        onClick={() => {
          setError("");
          setSignup(!signup);
        }}
      >
        {signup ? "Ya tengo cuenta" : "Crear una cuenta"}
      </button>
    </form>
  );
}
type Row = {
  code: string;
  ticketType: string;
  holderName: string;
  status: string;
  orderReference: string;
  event: { id: number; name: string };
};
export function Wallet() {
  const { session, change } = useCustomer();
  const [rows, setRows] = useState<Row[]>([]),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(true),
    [reload, refresh] = useState(0);
  const [notice, setNotice] = useState("");
  useEffect(() => {
    if (!session) {
      setRows([]);
      return;
    }
    const controller = new AbortController();
    const { token } = session;
    setError("");
    setBusy(true);
    async function read() {
      const all: Row[] = [];
      for (let page = 1; ; page++) {
        const res = await request<Row[]>("/me/tickets?limit=100&page=" + page, {
          token,
          signal: controller.signal,
        });
        if (!Array.isArray(res?.data))
          throw Error("Respuesta de entradas inválida.");
        all.push(...res.data);
        if (page >= (res.meta?.totalPages ?? 1)) break;
      }
      if (!controller.signal.aborted) setRows(all);
    }
    read()
      .catch((e) => {
        if (!controller.signal.aborted) setError(e.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setBusy(false);
      });
    return () => controller.abort();
  }, [session, reload]);
  if (isDemo)
    return <p>En modo demo, descarga tus entradas al confirmar la compra.</p>;
  if (!session)
    return (
      <>
        {notice && <p role="status">{notice}</p>}
        <CustomerLogin />
      </>
    );
  return (
    <>
      <div className="section-heading">
        <div>
          <p className="eyebrow">{session.user.name}</p>
          <h1>Mis entradas</h1>
        </div>
        <div className="actions">
          <button
            className="button secondary"
            onClick={() => refresh(reload + 1)}
          >
            Actualizar
          </button>
          <button
            className="text-button"
            onClick={async () => {
              change(null);
              try {
                await request("/auth/signout", {
                  method: "POST",
                  token: session.token,
                });
              } catch {
                setNotice(
                  "Sesión cerrada en este dispositivo. El servidor no confirmó el cierre.",
                );
              }
            }}
          >
            Cerrar sesión
          </button>
        </div>
      </div>
      {busy ? (
        <p role="status">Buscando entradas…</p>
      ) : error ? (
        <p role="alert" className="error-text">
          {error}
        </p>
      ) : !rows.length ? (
        <p>Todavía no tienes entradas.</p>
      ) : (
        <div className="qr-grid">
          {rows.map((r, i) => {
            const ticket: Ticket = {
              code: r.code,
              eventId: String(r.event.id),
              eventName: r.event.name,
              ticketType: r.ticketType,
              holder: r.holderName,
              used: r.status === "used",
              issuedAt: "",
            };
            return (
              <div key={r.code}>
                <p className="metadata">
                  {r.orderReference} · {ticket.used ? "Utilizada" : "Emitida"}
                </p>
                <TicketQR ticket={ticket} index={i} total={rows.length} />
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
