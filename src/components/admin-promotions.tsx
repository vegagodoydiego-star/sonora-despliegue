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
import { isDate, normalize } from "@/lib/model";
import {
  deletePromotion,
  getPromotion,
  listPromotions,
  promotionLabels,
  promotionStatus,
  savePromotion,
  type Promotion,
  type PromotionInput,
  type PromotionStatus,
} from "@/lib/promotions";
import { useResource } from "@/lib/use-resource";

const dayFormat = new Intl.DateTimeFormat("es-CL", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});
const day = (value: string) =>
  value ? dayFormat.format(new Date(value + "T12:00:00Z")) : "Sin fecha";
const validity = (promo: Promotion) =>
  promo.startDate || promo.endDate
    ? `${day(promo.startDate)} – ${day(promo.endDate)}`
    : "Sin vigencia definida";
const statusClass: Record<PromotionStatus, string> = {
  vigente: "",
  programada: "ultimas",
  vencida: "borrador",
  inactiva: "cancelado",
};

export function AdminPromotions() {
  const token = useAdminToken();
  const load = useCallback(
    (signal: AbortSignal) => listPromotions(signal, token),
    [token],
  );
  const { result, reload } = useResource(load);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [selected, setSelected] = useState<Promotion | null>(null);
  const [notice, setNotice] = useState("");
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("resultado") === "creada") setNotice("Promoción creada.");
    if (params.get("resultado") === "editada") setNotice("Cambios guardados.");
    if (params.has("resultado"))
      window.history.replaceState(
        window.history.state,
        "",
        "/admin/promociones",
      );
  }, []);

  if (result.status === "loading")
    return <ResourceMessage title="Cargando promociones…" />;
  if (result.status === "error")
    return (
      <ResourceMessage
        title="No pudimos cargar las promociones"
        error
        onRetry={reload}
      >
        {result.message}
      </ResourceMessage>
    );

  const promos = result.data.filter(
    (promo) =>
      (!status || promotionStatus(promo) === status) &&
      normalize(`${promo.name} ${promo.code} ${promo.description}`).includes(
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
              Buscar promociones{" "}
              <input
                type="search"
                placeholder="Nombre o código"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
            <label>
              Estado{" "}
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                <option value="">Todos los estados</option>
                {(Object.keys(promotionLabels) as PromotionStatus[]).map(
                  (value) => (
                    <option key={value} value={value}>
                      {promotionLabels[value]}
                    </option>
                  ),
                )}
              </select>
            </label>
          </div>
          {promos.length ? (
            <table className="events-table">
              <caption className="sr-only">Promociones</caption>
              <thead>
                <tr>
                  {[
                    "Promoción",
                    "Código",
                    "Descuento",
                    "Vigencia",
                    "Estado",
                    "Acciones",
                  ].map((column) => (
                    <th key={column} scope="col">
                      {column}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {promos.map((promo) => {
                  const current = promotionStatus(promo);
                  return (
                    <tr key={promo.id}>
                      <td data-label="Promoción">
                        <strong>{promo.name}</strong>
                        {promo.description && (
                          <>
                            <br />
                            <small>{promo.description}</small>
                          </>
                        )}
                      </td>
                      <td data-label="Código">{promo.code || "—"}</td>
                      <td data-label="Descuento">
                        {promo.discount === null ? "—" : `${promo.discount}%`}
                      </td>
                      <td data-label="Vigencia">{validity(promo)}</td>
                      <td data-label="Estado">
                        <span className={`badge ${statusClass[current]}`}>
                          {promotionLabels[current]}
                        </span>
                      </td>
                      <td data-label="Acciones">
                        <div className="row-actions">
                          <Link
                            className="text-button"
                            aria-label={`Editar ${promo.name}`}
                            href={`/admin/promociones/${encodeURIComponent(promo.id)}/editar`}
                          >
                            Editar
                          </Link>
                          <button
                            className="text-button danger-text"
                            aria-label={`Eliminar ${promo.name}`}
                            onClick={() => {
                              setNotice("");
                              setSelected(promo);
                            }}
                          >
                            Eliminar
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : (
            <ResourceMessage title="No encontramos coincidencias.">
              Prueba con otro nombre o estado.
            </ResourceMessage>
          )}
        </>
      ) : (
        <ResourceMessage title="Aún no hay promociones.">
          Usa «Crear promoción» para agregar la primera.
        </ResourceMessage>
      )}
      {selected && (
        <DeleteDialog
          promo={selected}
          close={() => setSelected(null)}
          onDeleted={() => {
            setSelected(null);
            setNotice("Promoción eliminada.");
            reload();
          }}
        />
      )}
    </>
  );
}

function DeleteDialog({
  promo,
  close,
  onDeleted,
}: {
  promo: Promotion;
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
      await deletePromotion(promo.id, token);
      onDeleted();
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "No se pudo eliminar la promoción.",
      );
      setBusy(false);
    }
  }
  return (
    <dialog
      ref={dialog}
      aria-labelledby="delete-promo-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
    >
      <h2 id="delete-promo-title">¿Eliminar esta promoción?</h2>
      <p>
        Se solicitará eliminar <strong>{promo.name}</strong>.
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
          {busy ? "Eliminando…" : "Sí, eliminar"}
        </button>
      </div>
    </dialog>
  );
}

export function EditPromotion({ id }: { id: string }) {
  const token = useAdminToken();
  const load = useCallback(
    (signal: AbortSignal) => getPromotion(id, signal, token),
    [id, token],
  );
  const { result, reload } = useResource(load);
  if (result.status === "loading")
    return <ResourceMessage title="Cargando promoción…" />;
  if (result.status === "error")
    return (
      <ResourceMessage
        title="No pudimos abrir la promoción"
        error
        onRetry={reload}
      >
        {result.message}
      </ResourceMessage>
    );
  if (!result.data)
    return <ResourceMessage title="La promoción ya no está disponible." />;
  return <PromotionForm key={id} promo={result.data} />;
}

export function PromotionForm({ promo }: { promo?: Promotion }) {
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
    const discount = value("discount");
    const input: PromotionInput = {
      name: value("name"),
      description: value("description"),
      code: value("code").toUpperCase(),
      discount: discount ? Number(discount) : null,
      startDate: value("startDate"),
      endDate: value("endDate"),
      active: values.has("active"),
    };
    const invalid: Record<string, string> = {};
    if (!input.name) invalid.name = "Escribe el nombre de la promoción.";
    if (!/^[A-Z0-9_-]{3,30}$/.test(input.code))
      invalid.code = "Usa de 3 a 30 letras, números o guiones.";
    if (!discount) invalid.discount = "Ingresa el porcentaje de descuento.";
    else if (
      !/^\d+$/.test(discount) ||
      Number(discount) < 1 ||
      Number(discount) > 100
    )
      invalid.discount = "Ingresa un número entero entre 1 y 100.";
    if (!isDate(input.startDate))
      invalid.startDate = "Ingresa una fecha de inicio válida.";
    if (!isDate(input.endDate))
      invalid.endDate = "Ingresa una fecha de término válida.";
    else if (isDate(input.startDate) && input.endDate < input.startDate)
      invalid.endDate = "El término debe ser igual o posterior al inicio.";
    setErrors(invalid);
    if (Object.keys(invalid).length) {
      const first = form.elements.namedItem(Object.keys(invalid)[0]);
      if (first instanceof HTMLElement) first.focus();
      return;
    }
    setBusy(true);
    try {
      await savePromotion(input, promo?.id, token);
      router.push(
        `/admin/promociones?resultado=${promo ? "editada" : "creada"}`,
      );
    } catch (error) {
      setErrors({
        form:
          error instanceof Error
            ? error.message
            : "No se pudo guardar la promoción.",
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
      max?: number;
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
        {field("name", "Nombre de la promoción", promo?.name, {
          required: true,
          maxLength: 150,
        })}
        <label>
          Descripción{" "}
          <textarea
            name="description"
            rows={3}
            maxLength={2000}
            defaultValue={promo?.description}
          />
        </label>
        <div className="form-grid">
          {field("code", "Código", promo?.code, {
            maxLength: 30,
            required: true,
          })}
          {field("discount", "Descuento (%)", promo?.discount ?? undefined, {
            type: "number",
            required: true,
            min: 1,
            max: 100,
          })}
        </div>
        <div className="form-grid">
          {field("startDate", "Inicio de vigencia", promo?.startDate, {
            type: "date",
            required: true,
          })}
          {field("endDate", "Término de vigencia", promo?.endDate, {
            type: "date",
            required: true,
          })}
        </div>
        <label className="checkbox">
          <input
            name="active"
            type="checkbox"
            defaultChecked={promo?.active ?? true}
          />{" "}
          Promoción activa
        </label>
      </fieldset>
      {errors.form && (
        <p className="error-text" role="alert">
          {errors.form}
        </p>
      )}
      <div className="actions form-actions">
        {!busy && (
          <Link className="button secondary" href="/admin/promociones">
            Cancelar
          </Link>
        )}
        <button className="button primary" disabled={busy}>
          {busy ? "Guardando…" : promo ? "Guardar cambios" : "Crear promoción"}
        </button>
      </div>
    </form>
  );
}
