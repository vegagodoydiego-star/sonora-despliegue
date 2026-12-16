"use client";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAdminToken } from "./admin-session";
import { ResourceMessage } from "./ui";
import {
  deleteEvent,
  getDashboard,
  getEvent,
  isDemo,
  listEvents,
  saveEvent,
} from "@/lib/events";
import {
  availabilityOptions,
  eventDate,
  isDate,
  labels,
  normalize,
  safeImage,
  sortEvents,
  statuses,
  type EventInput,
  type SonoraEvent,
} from "@/lib/model";
import { useResource } from "@/lib/use-resource";

export function Dashboard() {
  const token = useAdminToken();
  const load = useCallback(
    (signal: AbortSignal) => getDashboard(signal, token),
    [token],
  );
  const { result, reload } = useResource(load);
  if (result.status === "loading")
    return <ResourceMessage title="Cargando resumen…" />;
  if (result.status === "error")
    return (
      <ResourceMessage
        title="No pudimos cargar el resumen"
        error
        onRetry={reload}
      >
        {result.message}
      </ResourceMessage>
    );
  const { total, byStatus, featured } = result.data;
  if (!total)
    return (
      <ResourceMessage title="Aún no hay eventos.">
        <Link href="/admin/eventos/nuevo">Crea tu primer evento</Link>
      </ResourceMessage>
    );
  const stats = [
    ["Eventos", total],
    ...statuses.map((status) => [labels[status], byStatus[status]]),
  ];
  return (
    <>
      <div className="metrics">
        {stats.map(([name, value]) => (
          <div className="panel metric" key={name}>
            <span>{name}</span>
            <strong>{value}</strong>
          </div>
        ))}
      </div>
      <div className="detail-columns">
        <section className="panel">
          <h2>Lo próximo en escena</h2>
          {featured.length ? (
            <ul className="summary-list">
              {sortEvents(featured)
                .slice(0, 5)
                .map((event) => (
                  <li key={event.id}>
                    <strong>{event.name}</strong>
                    <span>{eventDate(event)}</span>
                  </li>
                ))}
            </ul>
          ) : (
            <p>No hay fechas destacadas.</p>
          )}
        </section>
        <section className="panel">
          <h2>Accesos rápidos</h2>
          <div className="actions">
            <Link href="/admin/eventos/nuevo" className="button primary">
              Crear evento
            </Link>
            <Link href="/admin/eventos" className="button secondary">
              Ver eventos
            </Link>
            <Link href="/admin/promociones" className="button secondary">
              Ver promociones
            </Link>
          </div>
        </section>
      </div>
    </>
  );
}

export function AdminEvents() {
  const token = useAdminToken();
  const load = useCallback(
    (signal: AbortSignal) => listEvents(signal, token),
    [token],
  );
  const { result, reload } = useResource(load);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [selected, setSelected] = useState<SonoraEvent | null>(null);
  const [notice, setNotice] = useState("");
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("resultado") === "creado") setNotice("Evento creado.");
    if (params.get("resultado") === "editado") setNotice("Cambios guardados.");
    if (params.has("resultado"))
      window.history.replaceState(window.history.state, "", "/admin/eventos");
  }, []);
  if (result.status === "loading")
    return <ResourceMessage title="Cargando eventos…" />;
  if (result.status === "error")
    return (
      <ResourceMessage
        title="No pudimos cargar los eventos"
        error
        onRetry={reload}
      >
        {result.message}
      </ResourceMessage>
    );
  const events = sortEvents(result.data).filter(
    (event) =>
      (!status || event.status === status) &&
      normalize(`${event.name} ${event.venue} ${event.city}`).includes(
        normalize(query.trim()),
      ),
  );

  return (
    <>
      {notice && (
        <p className="success-message" role="status">
          {notice}
        </p>
      )}
      {result.data.length ? (
        <>
          <div className="filters admin-filters">
            <label>
              Buscar eventos{" "}
              <input
                type="search"
                placeholder="Nombre, recinto o ciudad"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </label>
            <label>
              Estado{" "}
              <select
                value={status}
                onChange={(event) => setStatus(event.target.value)}
              >
                <option value="">Todos los estados</option>
                {statuses.map((value) => (
                  <option key={value} value={value}>
                    {labels[value]}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {events.length ? (
            <table className="events-table">
              <caption className="sr-only">Eventos administrados</caption>
              <thead>
                <tr>
                  {["Evento", "Fecha", "Recinto", "Estado", "Acciones"].map(
                    (column) => (
                      <th key={column} scope="col">
                        {column}
                      </th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody>
                {events.map((event) => (
                  <tr key={event.id}>
                    <td data-label="Evento">
                      <strong>{event.name}</strong>
                    </td>
                    <td data-label="Fecha">{eventDate(event)}</td>
                    <td data-label="Recinto">
                      {[event.venue, event.city].filter(Boolean).join(" · ") ||
                        "Por informar"}
                    </td>
                    <td data-label="Estado">
                      <span className={`badge ${event.status}`}>
                        {labels[event.status]}
                      </span>
                    </td>
                    <td data-label="Acciones">
                      <div className="row-actions">
                        <Link
                          className="text-button"
                          aria-label={`Editar ${event.name}`}
                          href={`/admin/eventos/${encodeURIComponent(event.id)}/editar`}
                        >
                          Editar
                        </Link>
                        <button
                          className="text-button danger-text"
                          aria-label={`Eliminar ${event.name}`}
                          onClick={() => {
                            setNotice("");
                            setSelected(event);
                          }}
                        >
                          Eliminar
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <ResourceMessage title="No encontramos coincidencias.">
              Prueba con otro nombre o estado.
            </ResourceMessage>
          )}
        </>
      ) : (
        <ResourceMessage title="Aún no hay eventos.">
          Usa «Crear evento» para comenzar.
        </ResourceMessage>
      )}
      {selected && (
        <DeleteDialog
          event={selected}
          close={() => setSelected(null)}
          onDeleted={() => {
            setSelected(null);
            setNotice("Evento eliminado.");
            reload();
          }}
        />
      )}
    </>
  );
}

function DeleteDialog({
  event,
  close,
  onDeleted,
}: {
  event: SonoraEvent;
  close: () => void;
  onDeleted: () => void;
}) {
  const token = useAdminToken();
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  async function confirm() {
    if (busy) return;
    setError("");
    setBusy(true);
    try {
      await deleteEvent(event.id, token);
      onDeleted();
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "No se pudo eliminar el evento.",
      );
      setBusy(false);
    }
  }
  return (
    <dialog
      ref={dialog}
      aria-labelledby="delete-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
    >
      <h2 id="delete-title">¿Eliminar este evento?</h2>
      <p>
        Se solicitará eliminar <strong>{event.name}</strong> de la cartelera.
      </p>
      {error && (
        <p className="error-text" role="alert">
          {error}
        </p>
      )}
      <div className="actions">
        <button
          className="button secondary"
          onClick={close}
          disabled={busy}
          autoFocus
        >
          Cancelar
        </button>
        <button className="button danger" onClick={confirm} disabled={busy}>
          {busy ? "Eliminando…" : "Sí, eliminar evento"}
        </button>
      </div>
    </dialog>
  );
}

export function EditEvent({ id }: { id: string }) {
  const token = useAdminToken();
  const load = useCallback(
    (signal: AbortSignal) => getEvent(id, signal, token),
    [id, token],
  );
  const { result, reload } = useResource(load);
  if (result.status === "loading")
    return <ResourceMessage title="Cargando evento…" />;
  if (result.status === "error")
    return (
      <ResourceMessage
        title="No pudimos abrir el evento"
        error
        onRetry={reload}
      >
        {result.message}
      </ResourceMessage>
    );
  if (!result.data)
    return <ResourceMessage title="El evento ya no está disponible." />;
  return <EventForm key={id} event={result.data} />;
}

export function EventForm({ event }: { event?: SonoraEvent }) {
  const router = useRouter();
  const token = useAdminToken();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  async function submit(submission: FormEvent<HTMLFormElement>) {
    submission.preventDefault();
    if (busy) return;
    const form = submission.currentTarget;
    const values = new FormData(form);
    const value = (key: string) => String(values.get(key) ?? "").trim();
    const price = value("price");
    const input: EventInput = {
      name: value("name"),
      description: value("description"),
      date: value("date"),
      time: value("time"),
      venue: value("venue"),
      city: value("city"),
      category: value("category"),
      image: value("image"),
      status: value("status") as EventInput["status"],
      featured: values.has("featured"),
      capacity: Number(value("capacity")),
      price: price ? Number(price) : null,
      availability:
        availabilityOptions.find(
          (option) => option === value("availability"),
        ) ?? null,
    };
    const invalid: Record<string, string> = {};
    if (!input.name) invalid.name = "Escribe el nombre del evento.";
    if (!isDate(input.date)) invalid.date = "Ingresa una fecha válida.";
    if (input.time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(input.time))
      invalid.time = "Ingresa una hora válida.";
    if (event?.time && !input.time && !isDemo)
      invalid.time = "Ingresa una hora para reemplazar la actual.";
    if (!input.venue) invalid.venue = "Escribe el recinto.";
    if (!input.city) invalid.city = "Escribe la ciudad.";
    if (
      input.image &&
      (!safeImage(input.image) ||
        (!isDemo && !/^https:\/\//i.test(input.image)))
    )
      invalid.image = "Ingresa una URL HTTPS válida.";
    if (!isDemo && !event) {
      if (!price) invalid.price = "Indica el precio en pesos.";
      if (!Number.isSafeInteger(input.capacity) || Number(input.capacity) < 1)
        invalid.capacity = "Indica al menos un cupo.";
    }
    if (price && (!/^\d+$/.test(price) || !Number.isSafeInteger(input.price)))
      invalid.price = "Ingresa un monto entero no negativo.";
    if (!statuses.includes(input.status))
      invalid.status = "Selecciona un estado.";
    setErrors(invalid);
    if (Object.keys(invalid).length) {
      const first = form.elements.namedItem(Object.keys(invalid)[0]);
      if (first instanceof HTMLElement) first.focus();
      return;
    }
    setBusy(true);
    try {
      await saveEvent(input, event?.id, token);
      router.push(`/admin/eventos?resultado=${event ? "editado" : "creado"}`);
    } catch (error) {
      setErrors({
        form:
          error instanceof Error
            ? error.message
            : "No se pudo guardar el evento.",
      });
      setBusy(false);
    }
  }

  function field(
    name: string,
    label: string,
    defaultValue: string | number | undefined,
    options: {
      type?: string;
      required?: boolean;
      maxLength?: number;
      min?: number;
    } = {},
  ) {
    return (
      <label>
        {label}
        {options.required && " *"}
        <input
          name={name}
          defaultValue={defaultValue}
          aria-invalid={Boolean(errors[name])}
          aria-describedby={errors[name] ? `error-${name}` : undefined}
          {...options}
        />
        {errors[name] && (
          <span id={`error-${name}`} role="alert" className="error-text">
            {errors[name]}
          </span>
        )}
      </label>
    );
  }

  return (
    <form className="panel event-form" onSubmit={submit} noValidate>
      <p className="form-note">Los campos con * son obligatorios.</p>
      <fieldset disabled={busy}>
        {field("name", "Nombre del evento", event?.name, {
          required: true,
          maxLength: 200,
        })}
        <div className="form-grid">
          {field("date", "Fecha", event?.date, {
            required: true,
            type: "date",
          })}
          {field("time", "Hora de inicio", event?.time, { type: "time" })}
        </div>
        <div className="form-grid">
          {field("venue", "Recinto", event?.venue, {
            required: true,
            maxLength: 200,
          })}
          {field("city", "Ciudad", event?.city, {
            required: true,
            maxLength: 100,
          })}
        </div>
        <label>
          Descripción{" "}
          <textarea
            name="description"
            rows={4}
            maxLength={5000}
            defaultValue={event?.description}
          />
        </label>
        {field("image", "URL de imagen", event?.image)}
        <div className="form-grid">
          <label>
            Estado{" "}
            <select
              name="status"
              defaultValue={event?.status ?? "borrador"}
              aria-invalid={Boolean(errors.status)}
            >
              {statuses.map((status) => (
                <option key={status} value={status}>
                  {labels[status]}
                </option>
              ))}
            </select>
            {errors.status && (
              <span role="alert" className="error-text">
                {errors.status}
              </span>
            )}
          </label>
          <label className="checkbox">
            <input
              name="featured"
              type="checkbox"
              defaultChecked={event?.featured}
            />{" "}
            Destacar en inicio
          </label>
        </div>
        {!isDemo && !event && (
          <div className="form-grid">
            {field("price", "Entrada general (CLP)", undefined, {
              type: "number",
              required: true,
              min: 0,
            })}
            {field("capacity", "Cupos", undefined, {
              type: "number",
              required: true,
              min: 1,
            })}
          </div>
        )}
        {isDemo && (
          <div className="form-grid">
            {field("category", "Género", event?.category)}
            {field("price", "Precio desde (CLP)", event?.price ?? undefined, {
              type: "number",
            })}
            <label>
              Disponibilidad{" "}
              <select
                name="availability"
                defaultValue={event?.availability ?? ""}
              >
                <option value="">Por informar</option>
                {availabilityOptions.map((option) => (
                  <option key={option} value={option}>
                    {labels[option]}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}
      </fieldset>
      {errors.form && (
        <p className="error-text" role="alert">
          {errors.form}
        </p>
      )}
      <div className="actions form-actions">
        {!busy && (
          <Link className="button secondary" href="/admin/eventos">
            Cancelar
          </Link>
        )}
        <button className="button primary" disabled={busy}>
          {busy ? "Guardando…" : event ? "Guardar cambios" : "Crear evento"}
        </button>
      </div>
    </form>
  );
}
