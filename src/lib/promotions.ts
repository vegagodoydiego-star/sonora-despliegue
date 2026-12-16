import { ApiError, isDemo, request } from "./events";
import { chileDate, isDate } from "./model";

/* Ruta de promociones en la API del docente, relativa a `${NEXT_PUBLIC_API_BASE_URL}/api`.
   Fechas según PromotionInput de OpenAPI. */
const path = process.env.NEXT_PUBLIC_PROMOTIONS_PATH || "/promotions";
const storageKey = "sonora.mvp.promotions.v1";

export interface Promotion {
  id: string;
  name: string;
  description: string;
  code: string;
  discount: number | null; // porcentaje de descuento
  startDate: string; // AAAA-MM-DD
  endDate: string; // AAAA-MM-DD
  active: boolean;
}
export type PromotionInput = Omit<Promotion, "id">;
export type PromotionStatus = "vigente" | "programada" | "vencida" | "inactiva";

export const promotionLabels: Record<PromotionStatus, string> = {
  vigente: "Vigente",
  programada: "Programada",
  vencida: "Vencida",
  inactiva: "Inactiva",
};

/** Estado calculado a partir de las fechas de vigencia y del interruptor «activa». */
export function promotionStatus(
  promo: Promotion,
  today = chileDate(),
): PromotionStatus {
  if (!promo.active) return "inactiva";
  if (promo.startDate && today < promo.startDate) return "programada";
  if (promo.endDate && today > promo.endDate) return "vencida";
  return "vigente";
}

const demoPromotions: Promotion[] = [
  {
    id: "preventa-verano",
    name: "Preventa de verano",
    description:
      "Descuento para las primeras entradas de los eventos de enero.",
    code: "VERANO26",
    discount: 20,
    startDate: "2026-12-01",
    endDate: "2026-12-31",
    active: true,
  },
  {
    id: "estudiantes",
    name: "Tarifa estudiante",
    description: "Descuento presentando credencial universitaria en el acceso.",
    code: "ESTUDIANTE",
    discount: 15,
    startDate: "2026-11-01",
    endDate: "2027-03-31",
    active: true,
  },
  {
    id: "black-friday",
    name: "Black Friday",
    description: "Promoción de un fin de semana.",
    code: "BF2026",
    discount: 30,
    startDate: "2026-11-27",
    endDate: "2026-11-30",
    active: true,
  },
];

/* La API puede usar distintos nombres de campo: se aceptan los más comunes. */
function fromApi(value: unknown): Promotion {
  if (!value || typeof value !== "object")
    throw new Error("El servicio devolvió una promoción inválida.");
  const row = value as Record<string, unknown>;
  const pick = (...keys: string[]) =>
    keys
      .map((key) => row[key])
      .find((item) => item !== undefined && item !== null);
  const text = (...keys: string[]) => {
    const item = pick(...keys);
    return typeof item === "string" ? item : "";
  };
  const day = (...keys: string[]) => {
    const item = text(...keys).slice(0, 10);
    return isDate(item) ? item : "";
  };
  const id = pick("id", "_id");
  const name = text("name", "title", "nombre");
  if ((typeof id !== "number" && typeof id !== "string") || !name)
    throw new Error("El servicio devolvió una promoción sin id o nombre.");
  const rawDiscount = pick(
    "discountPercent",
    "discount_percent",
    "discountPercentage",
    "percentage",
    "discount",
    "descuento",
  );
  const status = text("status", "estado").toLowerCase();
  const activeFlag = pick("active", "isActive", "is_active", "activa");
  return {
    id: String(id),
    name,
    description: text("description", "descripcion"),
    code: text("code", "promoCode", "codigo"),
    discount:
      typeof rawDiscount === "number" && Number.isFinite(rawDiscount)
        ? rawDiscount
        : null,
    startDate: day(
      "startDate",
      "start_date",
      "validFrom",
      "startsAt",
      "fechaInicio",
    ),
    endDate: day(
      "endDate",
      "end_date",
      "validTo",
      "validUntil",
      "endsAt",
      "fechaFin",
    ),
    active:
      typeof activeFlag === "boolean"
        ? activeFlag
        : !["inactive", "inactiva", "disabled", "archived"].includes(status),
  };
}

function stored(): Promotion[] {
  const current = localStorage.getItem(storageKey);
  if (current === null) return demoPromotions;
  const items: unknown = JSON.parse(current);
  if (!Array.isArray(items))
    throw new Error("Los datos locales de promociones son inválidos.");
  return items as Promotion[];
}

/** Convierte «ruta no existe / método no permitido» en un mensaje claro, sin simular la operación. */
function unsupported(error: unknown, action: string): never {
  if (error instanceof ApiError && [404, 405, 501].includes(error.status)) {
    throw new Error(`La API del docente no permite ${action} promociones.`);
  }
  throw error;
}

export async function listPromotions(signal: AbortSignal, token?: string) {
  if (isDemo) return stored();
  try {
    const result = await request<unknown[]>(path, { signal, token });
    if (!Array.isArray(result?.data))
      throw new Error("El servicio no devolvió un listado de promociones.");
    return result.data.map(fromApi);
  } catch (error) {
    return unsupported(error, "consultar");
  }
}

export async function getPromotion(
  id: string,
  signal: AbortSignal,
  token?: string,
) {
  const all = await listPromotions(signal, token);
  return all.find((promo) => promo.id === id) ?? null;
}

export async function savePromotion(
  input: PromotionInput,
  id?: string,
  token?: string,
) {
  if (isDemo) {
    const items = stored();
    if (id && !items.some((promo) => promo.id === id))
      throw new Error("La promoción ya no está disponible.");
    const promo = { ...input, id: id ?? crypto.randomUUID() };
    localStorage.setItem(
      storageKey,
      JSON.stringify(
        id
          ? items.map((item) => (item.id === id ? promo : item))
          : [...items, promo],
      ),
    );
    return;
  }
  if (!token) throw new Error("Inicia sesión antes de guardar.");
  const payload = {
    name: input.name,
    description: input.description,
    code: input.code,
    discountPercent: input.discount,
    validFrom: input.startDate,
    validTo: input.endDate,
    active: input.active,
  };
  try {
    await request(id ? `${path}/${encodeURIComponent(id)}` : path, {
      token,
      method: id ? "PATCH" : "POST",
      body: JSON.stringify(payload),
    });
  } catch (error) {
    unsupported(error, id ? "editar" : "crear");
  }
}

export async function deletePromotion(id: string, token?: string) {
  if (isDemo) {
    const items = stored();
    if (!items.some((promo) => promo.id === id))
      throw new Error("La promoción ya no está disponible.");
    localStorage.setItem(
      storageKey,
      JSON.stringify(items.filter((promo) => promo.id !== id)),
    );
    return;
  }
  if (!token) throw new Error("Inicia sesión antes de eliminar.");
  try {
    await request(`${path}/${encodeURIComponent(id)}`, {
      token,
      method: "DELETE",
    });
  } catch (error) {
    unsupported(error, "eliminar");
  }
}
