"use client";
import { useState, type ReactNode } from "react";
import { CalendarDays, MapPin } from "lucide-react";
import Link from "next/link";
import { past, eventDate, labels, money, type SonoraEvent } from "@/lib/model";

export function ResourceMessage({
  title,
  children,
  onRetry,
  error = false,
}: {
  title: string;
  children?: ReactNode;
  onRetry?: () => void;
  error?: boolean;
}) {
  return (
    <section className="message" role={error ? "alert" : "status"}>
      <strong>{title}</strong>
      {children && <p>{children}</p>}
      {onRetry && (
        <button className="button secondary" onClick={onRetry}>
          Reintentar
        </button>
      )}
    </section>
  );
}

export function EventImage({
  event,
  className = "",
}: {
  event: SonoraEvent;
  className?: string;
}) {
  const [failedSource, setFailedSource] = useState("");
  const illustration =
    ["noche", "orbita", "pulso", "eclipse"][Number(event.id) % 4] || "noche";
  const original = event.image && failedSource !== event.image;
  return (
    <img
      className={`event-image ${className}`}
      src={original ? event.image : `/eventos/${illustration}.webp`}
      alt=""
      title={original ? undefined : "Imagen referencial"}
      onError={() => setFailedSource(event.image)}
    />
  );
}

export function EventCard({ event }: { event: SonoraEvent }) {
  return (
    <article className="event-card">
      <div className="card-media">
        <EventImage event={event} />
        {event.category && <span className="category">{event.category}</span>}
      </div>
      <div className="card-body">
        <p className="metadata">
          <CalendarDays size={16} aria-hidden="true" />
          {eventDate(event)}
        </p>
        <h3>
          <Link href={`/eventos/${encodeURIComponent(event.id)}`}>
            {event.name}
          </Link>
        </h3>
        <p className="metadata">
          <MapPin size={16} aria-hidden="true" />
          {[event.venue, event.city].filter(Boolean).join(" · ") ||
            "Lugar por informar"}
        </p>
        <div className="card-footer">
          {event.status === "cancelado" ? (
            <span className="badge cancelado">Cancelado</span>
          ) : past(event) ? (
            <span className="badge">Venta cerrada</span>
          ) : (
            event.availability && (
              <span className={`badge ${event.availability}`}>
                {labels[event.availability]}
              </span>
            )
          )}
          {event.price !== null && (
            <strong>Desde {money.format(event.price)}</strong>
          )}
        </div>
      </div>
    </article>
  );
}
