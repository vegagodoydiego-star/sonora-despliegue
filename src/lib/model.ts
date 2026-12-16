export const statuses = ["activo", "borrador", "agotado", "cancelado"] as const;
export type EventStatus = (typeof statuses)[number];
export const availabilityOptions = [
  "disponible",
  "ultimas",
  "agotado",
] as const;
export type Availability = (typeof availabilityOptions)[number];

export interface SonoraEvent {
  id: string;
  name: string;
  description: string;
  date: string;
  time: string;
  venue: string;
  city: string;
  category: string;
  image: string;
  price: number | null;
  status: EventStatus;
  availability: Availability | null;
  featured: boolean;
  ticketTypes?: {
    id: number;
    name: string;
    price: number;
    available: number;
  }[];
}

export type EventInput = Omit<SonoraEvent, "id" | "ticketTypes"> & {
  capacity?: number;
};
export const labels = {
  activo: "Activo",
  borrador: "Borrador",
  cancelado: "Cancelado",
  disponible: "Entradas disponibles",
  ultimas: "Últimas entradas",
  agotado: "Agotado",
};

export const money = new Intl.NumberFormat("es-CL", {
  style: "currency",
  currency: "CLP",
  maximumFractionDigits: 0,
});

export function eventDate(event: SonoraEvent) {
  const date = event.date
    ? new Intl.DateTimeFormat("es-CL", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      }).format(new Date(event.date + "T12:00:00Z"))
    : "Fecha por informar";
  return event.time ? `${date} · ${event.time}` : date;
}

export function isDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith("0000"))
    return false;
  const candidate = new Date(value + "T12:00:00Z");
  return (
    Number.isFinite(candidate.getTime()) &&
    candidate.toISOString().slice(0, 10) === value
  );
}

export function safeImage(value: string) {
  // Las imágenes locales son recursos propios; para remotas se admiten únicamente URLs HTTPS.
  if (/^\/eventos\/[\w.-]+$/.test(value)) return true;
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

export function normalize(value: string) {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
}

export function sortEvents(events: SonoraEvent[]) {
  return [...events].sort(
    (a, b) =>
      (a.date || "9999-12-31").localeCompare(b.date || "9999-12-31") ||
      a.time.localeCompare(b.time) ||
      a.name.localeCompare(b.name, "es"),
  );
}

export function chileDate(now = new Date()) {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "America/Santiago",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}
export function past(event: SonoraEvent, now = new Date()) {
  const day = chileDate(now);
  const clock = new Intl.DateTimeFormat("es-CL", {
    timeZone: "America/Santiago",
    hourCycle: "h23",
    hour: "2-digit",
    minute: "2-digit",
  }).format(now);
  return Boolean(
    event.date &&
    (event.date < day ||
      (event.date === day && event.time && event.time <= clock)),
  );
}
