"use client";
import { useCallback, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { CustomerLogin, useCustomer } from "./customer";
import { past } from "@/lib/model";
import { listPromotions, promotionStatus } from "@/lib/promotions";
import { getEvent, isDemo } from "@/lib/events";
import { eventDate, money, type SonoraEvent } from "@/lib/model";
import { issueTickets, ticketsAreLocal, type Ticket } from "@/lib/tickets";
import { useResource } from "@/lib/use-resource";
import { ResourceMessage } from "./ui";
import { TicketQR } from "./ticket-qr";

const MAX_PER_ORDER = 6;
type TicketOption = {
  id: number | string;
  name: string;
  price: number;
  available: number | null;
};

function optionsFor(event: SonoraEvent): TicketOption[] {
  if (event.ticketTypes?.length)
    return event.ticketTypes.map(({ id, name, price, available }) => ({
      id,
      name,
      price,
      available,
    }));
  // Sin tipos de entrada en los datos, se usa el precio base del evento (modo demostración).
  return event.price === null
    ? []
    : [
        {
          id: "general",
          name: "Entrada general",
          price: event.price,
          available: null,
        },
      ];
}

export function PurchaseFlow({ id }: { id: string }) {
  const { session } = useCustomer();
  const load = useCallback((signal: AbortSignal) => getEvent(id, signal), [id]);
  const { result, reload } = useResource(load);
  if (result.status === "loading")
    return <ResourceMessage title="Cargando evento…" />;
  if (result.status === "error")
    return (
      <ResourceMessage
        title="No pudimos cargar el evento"
        error
        onRetry={reload}
      >
        {result.message}
      </ResourceMessage>
    );
  const event = result.data;
  if (!event || event.status === "borrador")
    return <ResourceMessage title="Este evento no está disponible." />;
  if (
    past(event) ||
    event.status !== "activo" ||
    event.availability === "agotado"
  ) {
    return (
      <ResourceMessage title="No hay entradas a la venta para este evento." />
    );
  }
  if (!isDemo && !session) return <CustomerLogin />;
  return <Steps event={event} key={event.id} />;
}

function Steps({ event }: { event: SonoraEvent }) {
  const { session } = useCustomer();
  const offers = useResource(listPromotions);
  const [promo, setPromo] = useState("");
  const [discount, setDiscount] = useState(0);
  const [reference, setReference] = useState("");
  const [total, setTotal] = useState<number | null>(null);
  const options = useMemo(() => optionsFor(event), [event]);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [typeId, setTypeId] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [holder, setHolder] = useState(session?.user.name ?? "");
  const [email, setEmail] = useState(session?.user.email ?? "");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  const [tickets, setTickets] = useState<Ticket[]>([]);

  const selected = options.find((option) => String(option.id) === typeId);
  const limit = Math.min(MAX_PER_ORDER, selected?.available ?? MAX_PER_ORDER);
  const subtotal = selected ? selected.price * quantity : 0;

  if (!options.length)
    return (
      <ResourceMessage title="Este evento aún no tiene entradas disponibles." />
    );

  async function toSummary(e: FormEvent) {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (!selected) next.type = "Elige un tipo de entrada.";
    else if (selected.available !== null && selected.available <= 0)
      next.type = "Este tipo de entrada está agotado.";
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > limit)
      next.quantity = `Elige entre 1 y ${limit} entradas.`;
    if (isDemo && holder.trim().length < 3)
      next.holder = "Ingresa el nombre completo del asistente.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))
      next.email = "Ingresa un correo válido.";
    setErrors(next);
    if (Object.keys(next).length || busy) return;
    setFailure("");
    setDiscount(0);
    if (promo.trim()) {
      setBusy(true);
      try {
        const list = await listPromotions(new AbortController().signal);
        const match = list.find(
          (p) =>
            p.code.toUpperCase() === promo.trim().toUpperCase() &&
            promotionStatus(p) === "vigente",
        );
        if (!match?.discount)
          throw Error("El código no existe o no está vigente.");
        setDiscount(Math.round((subtotal * match.discount) / 100));
      } catch (e) {
        setErrors({
          promo:
            e instanceof Error ? e.message : "No se pudo revisar el código.",
        });
        return;
      } finally {
        setBusy(false);
      }
    }
    setStep(2);
  }

  async function confirm() {
    if (busy || !selected) return;
    setBusy(true);
    setFailure("");
    try {
      if (past(event)) throw Error("La venta ya cerró.");
      const result = await issueTickets(
        {
          event,
          ticketType: selected,
          quantity,
          holder: holder.trim(),
          email: email.trim(),
        },
        session?.token,
        promo.trim().toUpperCase(),
      );
      setTickets(result.tickets);
      setReference(result.reference);
      setTotal(result.total ?? subtotal - discount);
      if (!isDemo) setDiscount(result.discount);
      setStep(3);
    } catch (error) {
      setFailure(
        (error instanceof Error
          ? error.message
          : "No se pudo completar la compra simulada.") +
          (isDemo ? "" : " Revisa Mis entradas antes de reintentar."),
      );
    } finally {
      setBusy(false);
    }
  }

  const header = (
    <div className="section-heading">
      <div>
        <p className="eyebrow">Compra simulada</p>
        <h1>{event.name}</h1>
        <p className="metadata">
          {eventDate(event)} ·{" "}
          {[event.venue, event.city].filter(Boolean).join(" · ")}
        </p>
      </div>
    </div>
  );

  if (step === 3)
    return (
      <>
        {header}
        <section className="panel" role="status">
          <h2>Compra simulada completada</h2>
          <p>
            {quantity === 1
              ? "Se generó 1 entrada"
              : `Se generaron ${quantity} entradas`}{" "}
            de «{selected?.name}» por {money.format(total ?? subtotal)}. No se
            realizó ningún cobro real.
          </p>
          {reference && (
            <p>
              Referencia <strong>{reference}</strong> ·{" "}
              <Link href="/cuenta">Mis entradas</Link>
            </p>
          )}
          {discount > 0 && <p>Descuento aplicado {money.format(discount)}</p>}
          {ticketsAreLocal && (
            <p className="form-note">
              Estas entradas son de demostración y existen solo en este
              navegador: la API de Sonora no las reconoce.
            </p>
          )}
        </section>
        <div className="qr-grid">
          {tickets.map((ticket, index) => (
            <TicketQR
              key={ticket.code}
              ticket={ticket}
              index={index}
              total={tickets.length}
            />
          ))}
        </div>
        <div className="actions form-actions">
          <Link className="button secondary" href="/eventos">
            Seguir viendo eventos
          </Link>
          <Link className="button primary" href="/">
            Ir al inicio
          </Link>
        </div>
      </>
    );

  if (step === 2)
    return (
      <>
        {header}
        <section className="panel">
          <h2>Resumen</h2>
          <ul className="summary-list">
            <li>
              <span>Tipo de entrada</span>
              <strong>{selected?.name}</strong>
            </li>
            <li>
              <span>Cantidad</span>
              <strong>
                {quantity} × {money.format(selected?.price ?? 0)}
              </strong>
            </li>
            <li>
              <span>Asistente</span>
              <strong>{holder.trim()}</strong>
            </li>
            <li>
              <span>Correo</span>
              <strong>{email.trim()}</strong>
            </li>
            {discount > 0 && (
              <li>
                <span>Descuento · {promo}</span>
                <strong>−{money.format(discount)}</strong>
              </li>
            )}
            <li>
              <span>{discount && !isDemo ? "Total estimado" : "Total"}</span>
              <strong>{money.format(subtotal - discount)}</strong>
            </li>
          </ul>
          {failure && (
            <p className="error-text" role="alert">
              {failure}
            </p>
          )}
          <div className="actions form-actions">
            <button
              className="button secondary"
              onClick={() => setStep(1)}
              disabled={busy}
            >
              Modificar
            </button>
            <button
              className="button primary"
              onClick={confirm}
              disabled={busy}
            >
              {busy ? "Procesando…" : "Confirmar compra simulada"}
            </button>
          </div>
        </section>
      </>
    );

  return (
    <>
      {header}
      <form className="panel event-form" onSubmit={toSummary} noValidate>
        <h2>Elige tus entradas</h2>
        <fieldset disabled={busy}>
          <label>
            Tipo de entrada
            <select
              value={typeId}
              aria-invalid={Boolean(errors.type)}
              onChange={(e) => {
                setTypeId(e.target.value);
                setQuantity(1);
              }}
            >
              <option value="">Selecciona una opción</option>
              {options.map((option) => (
                <option
                  key={option.id}
                  value={String(option.id)}
                  disabled={option.available === 0}
                >
                  {option.name} · {money.format(option.price)}
                  {option.available !== null
                    ? ` · ${option.available} disponibles`
                    : ""}
                </option>
              ))}
            </select>
            {errors.type && (
              <span className="error-text" role="alert">
                {errors.type}
              </span>
            )}
          </label>
          <label>
            Cantidad (máximo {limit})
            <input
              type="number"
              min={1}
              max={limit}
              value={quantity}
              aria-invalid={Boolean(errors.quantity)}
              onChange={(e) => setQuantity(Number(e.target.value))}
            />
            {errors.quantity && (
              <span className="error-text" role="alert">
                {errors.quantity}
              </span>
            )}
          </label>
          <div className="form-grid">
            <label>
              Nombre del asistente
              <input
                readOnly={!isDemo}
                value={holder}
                autoComplete="name"
                aria-invalid={Boolean(errors.holder)}
                onChange={(e) => setHolder(e.target.value)}
              />
              {errors.holder && (
                <span className="error-text" role="alert">
                  {errors.holder}
                </span>
              )}
            </label>
            <label>
              Correo electrónico
              <input
                readOnly={!isDemo}
                type="email"
                value={email}
                autoComplete="email"
                aria-invalid={Boolean(errors.email)}
                onChange={(e) => setEmail(e.target.value)}
              />
              {errors.email && (
                <span className="error-text" role="alert">
                  {errors.email}
                </span>
              )}
            </label>
          </div>
          {offers.result.status === "ready" &&
            offers.result.data
              .filter((p) => promotionStatus(p) === "vigente")
              .map((p) => (
                <button
                  type="button"
                  key={p.id}
                  className="text-button"
                  title={p.description}
                  onClick={() => setPromo(p.code)}
                >
                  Aplicar {p.code} ({p.discount}% de descuento)
                </button>
              ))}
          <label>
            Código promocional (opcional)
            <input
              value={promo}
              maxLength={30}
              onChange={(e) => setPromo(e.target.value.toUpperCase())}
            />
            {errors.promo && (
              <span className="error-text" role="alert">
                {errors.promo}
              </span>
            )}
          </label>
          {selected && (
            <p>
              <strong>Subtotal: {money.format(subtotal)}</strong>
            </p>
          )}
        </fieldset>
        <div className="actions form-actions">
          <button className="button primary" disabled={busy}>
            Revisar resumen
          </button>
        </div>
      </form>
    </>
  );
}
