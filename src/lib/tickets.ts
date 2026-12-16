import { ApiError, isDemo, request } from "./events";
import type { SonoraEvent } from "./model";

const validatePath = "/tickets/validate";
const storageKey = "sonora.mvp.tickets.v1";
export const MAX_CODE_LENGTH = 200;
/** Indica si las entradas emitidas existen solo en este navegador. */
export const ticketsAreLocal = isDemo;

export interface Ticket {
  code: string;
  eventId: string;
  eventName: string;
  ticketType: string;
  holder: string;
  issuedAt: string;
  used: boolean;
  usedAt?: string;
}

export type ValidationState = "ok" | "bad" | "used" | "warn";
export interface ValidationResult {
  state: ValidationState;
  title: string;
  message: string;
  info: Record<string, string>;
  /** Si es true, el escáner permite releer el mismo código de inmediato. */
  retry?: boolean;
}

/* ============ Emisión (se llama al confirmar la compra simulada) ============ */

function newCode() {
  // Sin caracteres ambiguos (0/O, 1/I) para poder digitarlo a mano si el QR no se lee.
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  const body = Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
  return `SNR-${body.slice(0, 4)}-${body.slice(4, 8)}-${body.slice(8)}`;
}

function readStore(): Ticket[] {
  try {
    const parsed: unknown = JSON.parse(
      localStorage.getItem(storageKey) ?? "[]",
    );
    return Array.isArray(parsed) ? (parsed as Ticket[]) : [];
  } catch {
    return [];
  }
}
const writeStore = (tickets: Ticket[]) =>
  localStorage.setItem(storageKey, JSON.stringify(tickets));

export interface IssueInput {
  event: SonoraEvent;
  ticketType: { id: number | string; name: string };
  quantity: number;
  holder: string;
  email: string;
}

export async function issueTickets(
  input: IssueInput,
  token?: string,
  promoCode = "",
) {
  const { event, ticketType, quantity, holder } = input;
  if (!isDemo) {
    if (!token) throw Error("Inicia sesión para comprar.");
    type Order = {
      reference: string;
      total: number;
      discount: number;
      tickets: { code: string; ticketType: string }[];
    };
    const res = await request<Order>("/orders", {
      token,
      method: "POST",
      body: JSON.stringify({
        eventId: Number(event.id),
        items: [{ ticketTypeId: Number(ticketType.id), quantity }],
        ...(promoCode ? { promoCode } : {}),
      }),
    });
    const order = res?.data;
    if (
      !order?.reference ||
      !Number.isSafeInteger(order.total) ||
      !Array.isArray(order.tickets) ||
      order.tickets.length !== quantity ||
      order.tickets.some((t) => !t.code) ||
      new Set(order.tickets.map((t) => t.code)).size !== quantity
    )
      throw Error(
        "Respuesta incompleta. Revisa Mis entradas antes de volver a comprar.",
      );
    return {
      reference: order.reference,
      total: order.total,
      discount: order.discount,
      tickets: order.tickets.map((row) => ({
        code: row.code,
        eventId: event.id,
        eventName: event.name,
        ticketType: row.ticketType,
        holder,
        issuedAt: new Date().toISOString(),
        used: false,
      })),
    };
  }
  const issued: Ticket[] = Array.from({ length: quantity }, () => ({
    code: newCode(),
    eventId: event.id,
    eventName: event.name,
    ticketType: ticketType.name,
    holder,
    issuedAt: new Date().toISOString(),
    used: false,
  }));
  writeStore([...readStore(), ...issued]);
  return { tickets: issued, reference: "", total: null, discount: 0 };
}

/* ============ Validación (la usa el escáner) ============ */

type Raw = Record<string, unknown>;
function record(x: unknown): Raw {
  return x && typeof x === "object" ? (x as Raw) : {};
}
export function interpretResponse(
  status: number,
  payload: unknown,
): ValidationResult {
  const root = record(payload),
    err = record(root.error);
  const data = record(root.data ?? err.details),
    event = record(data.event),
    ticket = record(data.ticket);
  const info: Record<string, string> = {};
  for (const [key, value] of Object.entries({
    Evento: event.name,
    "Tipo de entrada": ticket.ticketType,
    Asistente: ticket.holderName,
    Código: ticket.code,
  })) {
    if (typeof value === "string") info[key] = value;
  }
  if (status === 200 && data.result === "valid")
    return {
      state: "ok",
      title: "Entrada válida",
      message: "Puede ingresar. La entrada quedó marcada como utilizada.",
      info: { ...info, Estado: "Utilizada" },
    };
  if (status === 409)
    return {
      state: "used",
      title: "Entrada ya utilizada",
      message: "No permitir un segundo ingreso.",
      info,
    };
  if (status === 422)
    return {
      state: "bad",
      title: "Evento cancelado",
      message: "La entrada no permite el ingreso.",
      info,
    };
  if (status === 400 || status === 404)
    return {
      state: "bad",
      title: "Entrada inválida",
      message: "Comprueba el código de la entrada.",
      info,
    };
  const message =
    status === 401 || status === 403
      ? "Vuelve a iniciar sesión como administrador."
      : status === 429
        ? "Espera unos segundos antes de volver a intentar."
        : "Respuesta inesperada. Comprueba el estado de la entrada antes de reintentar.";
  return {
    state: "warn",
    title: "No se pudo validar",
    message,
    info: {},
    retry: true,
  };
}

function validateLocal(code: string): ValidationResult {
  const tickets = readStore();
  const index = tickets.findIndex((ticket) => ticket.code === code);
  if (index < 0)
    return {
      state: "bad",
      title: "Entrada inválida",
      message:
        "El código no corresponde a una entrada emitida en este navegador.",
      info: {},
    };
  const ticket = tickets[index];
  const info = {
    Evento: ticket.eventName,
    "Tipo de entrada": ticket.ticketType,
    Asistente: ticket.holder,
    Código: ticket.code,
  };
  if (ticket.used) {
    const when = ticket.usedAt
      ? new Date(ticket.usedAt).toLocaleString("es-CL")
      : "antes";
    return {
      state: "used",
      title: "Entrada ya utilizada",
      message: `Ya fue escaneada (${when}). No permitir el ingreso.`,
      info: { ...info, Estado: "Usada" },
    };
  }
  tickets[index] = { ...ticket, used: true, usedAt: new Date().toISOString() };
  writeStore(tickets);
  return {
    state: "ok",
    title: "Entrada válida",
    message: "Puede ingresar. La entrada quedó marcada como utilizada.",
    info: { ...info, Estado: "Válida" },
  };
}

export async function validateTicket(
  code: string,
  token?: string,
  signal?: AbortSignal,
): Promise<ValidationResult> {
  if (isDemo) return validateLocal(code);
  if (!token) throw Error("Inicia sesión como administrador.");
  try {
    const result = await request(validatePath, {
      token,
      signal,
      method: "POST",
      body: JSON.stringify({ code }),
    });
    return interpretResponse(200, result);
  } catch (error) {
    if (error instanceof ApiError)
      return interpretResponse(error.status, error.body);
    throw error;
  }
}
