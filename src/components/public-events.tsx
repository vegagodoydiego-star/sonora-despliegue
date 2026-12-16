"use client";
import { useCallback, useState } from "react";
import { past } from "@/lib/model";
import { CalendarDays, MapPin, Search } from "lucide-react";
import Link from "next/link";
import { EventCard, EventImage, ResourceMessage } from "./ui";
import { getEvent, isDemo, listEvents, listFeatured } from "@/lib/events";
import { eventDate, labels, money, normalize, sortEvents } from "@/lib/model";
import { useResource } from "@/lib/use-resource";

export function FeaturedEvents() {
  const { result, reload } = useResource(listFeatured);
  if (result.status === "loading")
    return <ResourceMessage title="Cargando eventos…" />;
  if (result.status === "error")
    return (
      <ResourceMessage
        title="No pudimos cargar la cartelera"
        error
        onRetry={reload}
      >
        {result.message}
      </ResourceMessage>
    );
  const events = sortEvents(
    result.data.filter(
      (event) => event.featured && !past(event) && event.status === "activo",
    ),
  ).slice(0, 3);
  if (!events.length)
    return <ResourceMessage title="Pronto habrá nuevas fechas." />;
  return (
    <div className="event-grid featured">
      {events.map((event) => (
        <EventCard key={event.id} event={event} />
      ))}
    </div>
  );
}

export function Catalog() {
  const { result, reload } = useResource(listEvents);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [city, setCity] = useState("");
  const [available, setAvailable] = useState(false);

  if (result.status === "loading")
    return <ResourceMessage title="Cargando eventos…" />;
  if (result.status === "error")
    return (
      <ResourceMessage
        title="No pudimos cargar la cartelera"
        error
        onRetry={reload}
      >
        {result.message}
      </ResourceMessage>
    );

  const published = sortEvents(
    result.data.filter((event) => event.status !== "borrador"),
  );
  if (!published.length)
    return <ResourceMessage title="Aún no hay eventos publicados." />;
  const categories = [
    ...new Set(published.map((event) => event.category).filter(Boolean)),
  ].sort((a, b) => a.localeCompare(b, "es"));
  const cities = [
    ...new Set(published.map((event) => event.city).filter(Boolean)),
  ].sort((a, b) => a.localeCompare(b, "es"));
  const term = normalize(query.trim());
  const filtered = published.filter(
    (event) =>
      normalize(`${event.name} ${event.venue} ${event.city}`).includes(term) &&
      (!category || event.category === category) &&
      (!city || event.city === city) &&
      (!available ||
        (!past(event) &&
          event.status === "activo" &&
          (event.availability === "disponible" ||
            event.availability === "ultimas"))),
  );

  function clear() {
    setQuery("");
    setCategory("");
    setCity("");
    setAvailable(false);
  }

  return (
    <>
      <div className="filters">
        <label>
          Buscar eventos{" "}
          <span className="search-input">
            <Search size={18} aria-hidden="true" />
            <input
              type="search"
              placeholder="Nombre, recinto o ciudad"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </span>
        </label>
        {isDemo && (
          <label>
            Género{" "}
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              <option value="">Todos los géneros</option>
              {categories.map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </label>
        )}
        <label>
          Ciudad{" "}
          <select value={city} onChange={(e) => setCity(e.target.value)}>
            <option value="">Todas las ciudades</option>
            {cities.map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </label>
        <label className="checkbox">
          <input
            type="checkbox"
            checked={available}
            onChange={(e) => setAvailable(e.target.checked)}
          />{" "}
          Solo con entradas
        </label>
      </div>
      <div className="results-line">
        <span role="status">
          {filtered.length}{" "}
          {filtered.length === 1 ? "evento encontrado" : "eventos encontrados"}
        </span>
        {(query || category || city || available) && (
          <button className="text-button" onClick={clear}>
            Limpiar filtros
          </button>
        )}
      </div>
      {filtered.length ? (
        <div className="event-grid">
          {filtered.map((event) => (
            <EventCard key={event.id} event={event} />
          ))}
        </div>
      ) : (
        <ResourceMessage title="No encontramos coincidencias.">
          Prueba con otro nombre o ajusta los filtros.
        </ResourceMessage>
      )}
    </>
  );
}

export function EventDetail({ id }: { id: string }) {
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
  return (
    <article>
      <div className="detail-hero">
        <EventImage event={event} />
        <div className="detail-title">
          {event.category && <p className="eyebrow">{event.category}</p>}
          <h1>{event.name}</h1>
        </div>
      </div>
      <div className="detail-columns">
        <section className="panel">
          <h2>Sobre el evento</h2>
          <p>{event.description || "Descripción por informar."}</p>
          <p className="metadata">
            <CalendarDays size={19} aria-hidden="true" />
            {eventDate(event)}
          </p>
          <p className="metadata">
            <MapPin size={19} aria-hidden="true" />
            {[event.venue, event.city].filter(Boolean).join(" · ") ||
              "Lugar por informar"}
          </p>
        </section>
        <section className="panel ticket-panel">
          {past(event) && event.status === "activo" && <p>Venta cerrada</p>}
          {event.status === "cancelado" ? (
            <span className="badge cancelado">Cancelado</span>
          ) : (
            !past(event) &&
            event.availability && (
              <span className={`badge ${event.availability}`}>
                {labels[event.availability]}
              </span>
            )
          )}
          <h2>Entradas</h2>
          <p>
            {event.price === null
              ? "Precios por informar."
              : `Desde ${money.format(event.price)}`}
          </p>
          {Boolean(event.ticketTypes?.length) && (
            <ul className="ticket-types">
              {event.ticketTypes?.map((type) => (
                <li key={type.id}>
                  <span>
                    {type.name}
                    {event.status === "activo" && (
                      <small>{type.available} disponibles</small>
                    )}
                  </span>
                  <strong>{money.format(type.price)}</strong>
                </li>
              ))}
            </ul>
          )}
          {!past(event) &&
            event.status === "activo" &&
            event.availability !== "agotado" && (
              <Link
                className="button primary"
                href={`/eventos/${encodeURIComponent(event.id)}/comprar`}
              >
                Comprar entradas
              </Link>
            )}
        </section>
      </div>
    </article>
  );
}
