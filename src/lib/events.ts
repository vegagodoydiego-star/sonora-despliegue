import { demoEvents } from "./demo";
import {
  isDate,
  safeImage,
  type EventInput,
  type EventStatus,
  type SonoraEvent,
} from "./model";

export const isDemo = process.env.NEXT_PUBLIC_DATA_MODE === "demo";
const apiBase =
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  "https://sonora-producciones-backend-1.onrender.com";
const storageKey = "sonora.mvp.events.v3";

const apiStatus = {
  activo: "published",
  borrador: "draft",
  agotado: "soldout",
  cancelado: "cancelled",
} as const;
const displayStatus: Record<string, EventStatus> = {
  published: "activo",
  draft: "borrador",
  soldout: "agotado",
  cancelled: "cancelado",
};

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly body?: unknown,
  ) {
    super(message);
  }
}

interface Envelope<T> {
  data: T;
  meta?: { totalPages: number };
}

export async function request<T>(
  path: string,
  { token, ...init }: RequestInit & { token?: string } = {},
) {
  const timeout = AbortSignal.timeout(65000);
  const signal = init.signal
    ? AbortSignal.any([init.signal, timeout])
    : timeout;
  let response: Response;
  try {
    response = await fetch(apiBase.replace(/\/+$/, "") + "/api" + path, {
      ...init,
      signal,
      cache: "no-store",
      headers: {
        Accept: "application/json",
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });
  } catch (error) {
    if (init.signal?.aborted) throw error;
    if (timeout.aborted)
      throw new Error(
        "El servicio está tardando en responder. Intenta de nuevo.",
      );
    throw new Error("No se pudo conectar con la API de Sonora.");
  }
  if (!response.ok) {
    if (response.status === 401)
      throw new ApiError(401, "Credenciales inválidas o sesión vencida.");
    if (response.status === 403)
      throw new ApiError(
        403,
        "La cuenta no tiene permiso para esta operación.",
      );
    const body = await response.json().catch(() => null);
    const detail =
      typeof body?.error?.message === "string" ? ` ${body.error.message}` : "";
    throw new ApiError(
      response.status,
      `La API rechazó la operación (HTTP ${response.status}).${detail}`,
      body,
    );
  }
  if (response.status === 204) return undefined;
  const result = (await response.json()) as Envelope<T>;
  if (!result || typeof result !== "object" || !("data" in result))
    throw new Error("El servicio devolvió un formato inesperado.");
  return result;
}

function fromApi(value: unknown): SonoraEvent {
  if (!value || typeof value !== "object")
    throw new Error("El servicio devolvió un evento inválido.");
  const row = value as Record<string, unknown>;
  const status =
    typeof row.status === "string" && Object.hasOwn(displayStatus, row.status)
      ? displayStatus[row.status]
      : undefined;
  if (
    !Number.isSafeInteger(row.id) ||
    typeof row.name !== "string" ||
    !status
  ) {
    throw new Error(
      "El servicio devolvió un evento con campos obligatorios inválidos.",
    );
  }
  const string = (input: unknown) => (typeof input === "string" ? input : "");
  const image = string(row.imageUrl);
  const available = (row.availability as { available?: number } | null)
    ?.available;
  const tickets = Array.isArray(row.ticketTypes)
    ? row.ticketTypes.filter(
        (type) =>
          type &&
          Number.isSafeInteger(type.id) &&
          typeof type.name === "string" &&
          Number.isSafeInteger(type.price) &&
          Number.isSafeInteger(type.available),
      )
    : [];
  return {
    id: String(row.id),
    name: row.name,
    status,
    description: string(row.description),
    date: isDate(string(row.date)) ? string(row.date) : "",
    time: /^([01]\d|2[0-3]):[0-5]\d$/.test(string(row.startTime))
      ? string(row.startTime)
      : "",
    venue: string(row.venue),
    city: string(row.city),
    category: "",
    image: safeImage(image) ? image : "",
    featured: row.featured === true,
    price:
      typeof row.minPrice === "number" &&
      Number.isSafeInteger(row.minPrice) &&
      row.minPrice >= 0
        ? row.minPrice
        : null,
    availability:
      status === "agotado"
        ? "agotado"
        : status === "activo" &&
            typeof available === "number" &&
            tickets.length > 0
          ? available <= 0
            ? "agotado"
            : "disponible"
          : null,
    ticketTypes: tickets.map(({ id, name, price, available }) => ({
      id,
      name,
      price,
      available,
    })),
  };
}

function storedEvents(): SonoraEvent[] {
  const current = localStorage.getItem(storageKey);
  if (current === null) return demoEvents;
  const events: unknown = JSON.parse(current);
  if (!Array.isArray(events))
    throw new Error("Los datos locales de demostración son inválidos.");
  return events;
}

export async function listEvents(
  signal?: AbortSignal,
  token?: string,
  featured = false,
) {
  if (isDemo) return storedEvents();
  const events = new Map<string, SonoraEvent>();
  let totalPages = 1;
  for (let page = 1; page <= totalPages; page++) {
    const query = new URLSearchParams({ page: String(page), limit: "100" });
    if (featured) query.set("featured", "true");
    const result = await request<unknown[]>(`/events?${query}`, {
      signal,
      token,
    });
    if (!Array.isArray(result?.data))
      throw new Error("El servicio no devolvió un listado de eventos.");
    for (const item of result.data) {
      const event = fromApi(item);
      events.set(event.id, event);
    }
    const pages = result.meta?.totalPages;
    if (typeof pages === "number" && Number.isSafeInteger(pages))
      totalPages = pages;
  }
  return [...events.values()];
}

export const listFeatured = (signal: AbortSignal) =>
  listEvents(signal, undefined, true);

export async function getEvent(
  id: string,
  signal?: AbortSignal,
  token?: string,
) {
  if (isDemo) return storedEvents().find((event) => event.id === id) ?? null;
  if (!/^\d+$/.test(id)) return null;
  try {
    const result = await request<unknown>(`/events/${id}`, { signal, token });
    return fromApi(result?.data);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}

export async function signIn(username: string, password: string) {
  const result = await request<{ token: string; user?: { username: string } }>(
    "/auth/login",
    {
      method: "POST",
      body: JSON.stringify({ username, password }),
    },
  );
  const token = result?.data?.token;
  if (typeof token !== "string" || !token)
    throw new Error("La API no devolvió una sesión.");
  return { token, username: result.data.user?.username || username };
}

export async function saveEvent(
  input: EventInput,
  id?: string,
  token?: string,
) {
  if (isDemo) {
    const events = storedEvents();
    if (id && !events.some((event) => event.id === id))
      throw new Error("El evento ya no está disponible.");
    const event = {
      ...input,
      id: id ?? crypto.randomUUID(),
      availability: input.status === "agotado" ? "agotado" : input.availability,
    };
    localStorage.setItem(
      storageKey,
      JSON.stringify(
        id
          ? events.map((current) => (current.id === id ? event : current))
          : [...events, event],
      ),
    );
    return;
  }
  if (!token) throw new Error("Inicia sesión antes de guardar.");
  const payload = {
    name: input.name,
    description: input.description,
    date: input.date,
    ...(input.time ? { startTime: input.time } : {}),
    venue: input.venue,
    city: input.city,
    imageUrl: input.image || null,
    ...(!id && input.capacity && input.price !== null
      ? {
          ticketTypes: [
            { name: "General", capacity: input.capacity, price: input.price },
          ],
        }
      : {}),
    status: apiStatus[input.status],
    featured: input.featured,
  };
  await request(id ? `/events/${encodeURIComponent(id)}` : "/events", {
    token,
    method: id ? "PATCH" : "POST",
    body: JSON.stringify(payload),
  });
}

export async function deleteEvent(id: string, token?: string) {
  if (isDemo) {
    const events = storedEvents();
    if (!events.some((event) => event.id === id))
      throw new Error("El evento ya no está disponible.");
    localStorage.setItem(
      storageKey,
      JSON.stringify(events.filter((event) => event.id !== id)),
    );
    return;
  }
  if (!token) throw new Error("Inicia sesión antes de eliminar.");
  await request(`/events/${encodeURIComponent(id)}`, {
    token,
    method: "DELETE",
  });
}

export async function getDashboard(signal: AbortSignal, token?: string) {
  if (isDemo) {
    const events = storedEvents();
    return {
      total: events.length,
      byStatus: Object.fromEntries(
        Object.keys(apiStatus).map((status) => [
          status,
          events.filter((event) => event.status === status).length,
        ]),
      ),
      featured: events.filter(
        (event) => event.status === "activo" && event.featured,
      ),
    };
  }
  const result = await request<{
    totals: { events: number };
    eventsByStatus: Record<string, number>;
    upcomingEvents: unknown[];
  }>("/dashboard", { signal, token });
  if (
    !result?.data.totals ||
    !result.data.eventsByStatus ||
    !Array.isArray(result.data.upcomingEvents)
  ) {
    throw new Error("El resumen de la API está incompleto.");
  }
  return {
    total: result.data.totals.events,
    byStatus: Object.fromEntries(
      Object.entries(apiStatus).map(([local, remote]) => [
        local,
        result.data.eventsByStatus[remote] ?? 0,
      ]),
    ),
    featured: result.data.upcomingEvents.map(fromApi),
  };
}
