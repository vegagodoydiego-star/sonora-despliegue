"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  Camera,
  CameraOff,
  Check,
  CircleHelp,
  TriangleAlert,
  X,
} from "lucide-react";
import jsQR from "jsqr";
import { isDemo } from "@/lib/events";
import {
  MAX_CODE_LENGTH,
  validateTicket,
  type ValidationResult,
  type ValidationState,
} from "@/lib/tickets";
import { useAdminToken } from "./admin-session";

const SCAN_INTERVAL_MS = 150; // frecuencia de lectura de fotogramas
const SCAN_MAX_WIDTH = 640; // se reduce el fotograma antes de decodificar (rendimiento en móviles)
const SAME_CODE_COOLDOWN_MS = 4000; // evita reenviar el mismo QR por una única lectura
const NO_QR_HINT_MS = 12000; // tiempo sin detectar nada antes de sugerir ayuda

const icons: Record<ValidationState, typeof Check> = {
  ok: Check,
  bad: X,
  used: TriangleAlert,
  warn: CircleHelp,
};

function cameraHelp(error: unknown) {
  const name = error instanceof DOMException ? error.name : "";
  if (name === "NotAllowedError" || name === "SecurityError")
    return "Permiso de cámara denegado. Toca el candado junto a la dirección, permite el acceso a la cámara y vuelve a intentarlo.";
  if (name === "NotFoundError" || name === "OverconstrainedError")
    return "No se encontró una cámara en este dispositivo. Prueba desde otro equipo o ingresa el código manualmente.";
  if (name === "NotReadableError" || name === "AbortError")
    return "La cámara está siendo usada por otra aplicación. Ciérrala e inténtalo de nuevo.";
  return "No se pudo iniciar la cámara. Revisa los permisos del navegador.";
}

export function QrScanner() {
  const token = useAdminToken();
  const tokenRef = useRef(token);
  tokenRef.current = token;

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const controllerRef = useRef<AbortController | null>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const runRef = useRef(0); // identifica la sesión de escaneo vigente
  const scanningRef = useRef(false);
  const processingRef = useRef(false); // hay una validación en curso
  const pausedRef = useRef(false); // hay un resultado en pantalla esperando al operador
  const lastRef = useRef({ code: "", time: 0 });
  const activityRef = useRef({ time: 0, hinted: false });

  const [scanning, setScanning] = useState(false);
  const [starting, setStarting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("Escáner detenido.");
  const [help, setHelp] = useState("");
  const [result, setResult] = useState<
    (ValidationResult & { read: string }) | null
  >(null);
  const [manual, setManual] = useState("");

  function stopCamera() {
    scanningRef.current = false;
    runRef.current++; // invalida el bucle y cualquier validación en curso
    clearTimeout(timerRef.current);
    controllerRef.current?.abort();
    controllerRef.current = null;
    processingRef.current = false;
    pausedRef.current = false;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setScanning(false);
    setBusy(false);
    setStarting(false);
  }

  function stop() {
    stopCamera();
    setResult(null);
    setStatus("Escáner detenido.");
  }

  // Limpieza al salir de la página o al pasar la app a segundo plano.
  useEffect(() => {
    const onHidden = () => {
      if (document.hidden) {
        stopCamera();
        setStatus("Escáner detenido al salir de la pantalla.");
      }
    };
    document.addEventListener("visibilitychange", onHidden);
    return () => {
      document.removeEventListener("visibilitychange", onHidden);
      stopCamera();
    };
  }, []);

  async function start() {
    if (scanningRef.current || starting) return;
    setHelp("");
    setResult(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setHelp(
        "No se puede usar la cámara en este contexto. Abre la página mediante https:// o localhost, con un navegador actualizado. Mientras tanto puedes ingresar el código manualmente.",
      );
      setStatus("Cámara no disponible.");
      return;
    }
    setStarting(true);
    setStatus("Solicitando permiso de cámara…");
    const attempt = ++runRef.current;
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: "environment" },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });
    } catch (error) {
      if (attempt !== runRef.current) return;
      setHelp(
        cameraHelp(error) + " También puedes ingresar el código manualmente.",
      );
      setStatus("Cámara no disponible.");
      setStarting(false);
      return;
    }
    const video = videoRef.current;
    if (!video || attempt !== runRef.current) {
      stream.getTracks().forEach((track) => track.stop());
      return;
    }
    streamRef.current = stream;
    video.srcObject = stream;
    try {
      await video.play();
    } catch {
      if (attempt === runRef.current) {
        stopCamera();
        setHelp(
          "No se pudo reproducir la cámara. Prueba con el código manual.",
        );
      }
      return;
    }
    if (attempt !== runRef.current) return;
    scanningRef.current = true;
    pausedRef.current = false;
    processingRef.current = false;
    activityRef.current = { time: Date.now(), hinted: false };
    const run = ++runRef.current;
    setStarting(false);
    setScanning(true);
    setStatus("Escaneando… apunta al código QR de la entrada.");
    loop(run);
  }

  function readFrame(): string | null {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return null;
    const scale = Math.min(1, SCAN_MAX_WIDTH / video.videoWidth);
    const width = Math.round(video.videoWidth * scale),
      height = Math.round(video.videoHeight * scale);
    const canvas = (canvasRef.current ??= document.createElement("canvas"));
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) return null;
    context.drawImage(video, 0, 0, width, height);
    const code = jsQR(
      context.getImageData(0, 0, width, height).data,
      width,
      height,
      { inversionAttempts: "attemptBoth" },
    );
    return code ? code.data : null;
  }

  async function loop(run: number) {
    if (!scanningRef.current || run !== runRef.current) return;
    const video = videoRef.current;
    if (
      !pausedRef.current &&
      !processingRef.current &&
      video &&
      video.readyState >= 2
    ) {
      let code: string | null = null;
      try {
        code = readFrame();
      } catch {
        /* un fotograma ilegible no detiene el escáner */
      }
      if (code) {
        activityRef.current = { time: Date.now(), hinted: false };
        await handleCode(code, run);
      } else if (
        !activityRef.current.hinted &&
        Date.now() - activityRef.current.time > NO_QR_HINT_MS
      ) {
        activityRef.current.hinted = true;
        setStatus(
          "No se detecta ningún QR. Acerca la cámara, mejora la iluminación y evita reflejos.",
        );
      }
    }
    if (scanningRef.current && run === runRef.current)
      timerRef.current = setTimeout(() => loop(run), SCAN_INTERVAL_MS);
  }

  function show(value: ValidationResult, read: string) {
    pausedRef.current = true;
    processingRef.current = false;
    setBusy(false);
    setResult({ ...value, read });
    setStatus(
      "Escaneo en pausa. Presiona «Escanear siguiente entrada» para continuar.",
    );
    if (navigator.vibrate)
      navigator.vibrate(value.state === "ok" ? 60 : [80, 60, 80]);
    setTimeout(() => nextRef.current?.focus({ preventScroll: true }), 0);
  }

  /** Punto único de entrada, para QR leídos con la cámara y para códigos ingresados a mano. */
  async function handleCode(raw: string, run: number) {
    // eslint-disable-next-line no-control-regex
    const code = raw.replace(/[\u0000-\u001f\u007f]/g, "").trim();
    const now = Date.now();
    if (processingRef.current || pausedRef.current) return; // bloqueo mientras se valida o se muestra un resultado
    if (
      code &&
      code === lastRef.current.code &&
      now - lastRef.current.time < SAME_CODE_COOLDOWN_MS
    )
      return; // misma lectura repetida
    processingRef.current = true;
    pausedRef.current = true;

    if (!code || code.length > MAX_CODE_LENGTH) {
      // Ilegible o demasiado largo para ser una entrada: no se consulta la API.
      return show(
        {
          state: "warn",
          title: "Código ilegible",
          message:
            "El QR no contiene un código de entrada utilizable. Intenta de nuevo o ingrésalo manualmente.",
          info: {},
        },
        "",
      );
    }
    lastRef.current = { code, time: now };
    setBusy(true);
    setStatus(`QR leído: ${code.slice(0, 40)} · validando…`);
    const controller = new AbortController();
    controllerRef.current = controller;
    try {
      const outcome = await validateTicket(
        code,
        tokenRef.current,
        controller.signal,
      );
      if (run !== runRef.current) return; // el escáner se detuvo durante la validación
      if (outcome.retry) lastRef.current = { code: "", time: 0 };
      show(outcome, code);
    } catch (error) {
      if (run !== runRef.current) return;
      lastRef.current = { code: "", time: 0 }; // permite reintentar de inmediato
      const reason =
        error instanceof Error
          ? error.message
          : "No se pudo contactar al servidor.";
      show(
        {
          state: "warn",
          title: "No se pudo validar",
          message: `${reason} Si el servicio alcanzó a responder, la entrada pudo quedar registrada: si al reintentar aparece «ya utilizada», confirma con el coordinador antes de negar el ingreso.`,
          info: {},
        },
        code,
      );
    } finally {
      if (controllerRef.current === controller) controllerRef.current = null;
    }
  }

  function next() {
    setResult(null);
    pausedRef.current = false;
    processingRef.current = false;
    activityRef.current = { time: Date.now(), hinted: false };
    setStatus(
      scanningRef.current
        ? "Escaneando… apunta al código QR de la entrada."
        : "Escáner detenido.",
    );
  }

  function submitManual(event: FormEvent) {
    event.preventDefault();
    if (!manual.trim()) {
      setStatus("Escribe el código de la entrada.");
      return;
    }
    handleCode(manual, runRef.current);
    setManual("");
  }

  const Icon = result ? icons[result.state] : null;
  const rows = result
    ? Object.entries({
        ...result.info,
        ...(result.read && !result.info["Código"]
          ? { "QR leído": result.read }
          : {}),
      })
    : [];

  return (
    <div className="scanner">
      {isDemo && (
        <p className="success-message">
          Modo demostración: se validan las entradas generadas en este
          navegador.
        </p>
      )}
      <div className="scanner-viewport">
        <video
          ref={videoRef}
          playsInline
          muted
          className={scanning ? "" : "hidden"}
        />
        {!scanning && (
          <div className="scanner-placeholder">
            <CameraOff size={34} aria-hidden="true" />
            <p>
              Presiona «Iniciar escáner» para activar la cámara y apunta al
              código QR de la entrada.
            </p>
          </div>
        )}
        {scanning && (
          <div
            className={`scanner-frame ${busy ? "busy" : ""}`}
            aria-hidden="true"
          />
        )}
      </div>
      <div className="actions scanner-bar">
        <button
          type="button"
          className="button primary"
          onClick={start}
          disabled={scanning || starting || busy}
        >
          <Camera size={18} aria-hidden="true" />
          &nbsp;{starting ? "Iniciando…" : "Iniciar escáner"}
        </button>
        <button
          type="button"
          className="button secondary"
          onClick={stop}
          disabled={!scanning && !starting}
        >
          Detener
        </button>
      </div>
      <p className="form-note" role="status" aria-live="polite">
        {status}
      </p>
      {help && (
        <p className="error-text" role="alert">
          {help}
        </p>
      )}

      {result && Icon && (
        <section
          className={`scan-result ${result.state}`}
          aria-live="assertive"
        >
          <div className="scan-result-top">
            <span className="scan-badge" aria-hidden="true">
              <Icon size={28} />
            </span>
            <div>
              <h2>{result.title}</h2>
              <p>{result.message}</p>
            </div>
          </div>
          {rows.length > 0 && (
            <dl>
              {rows.map(([key, value]) => (
                <div key={key}>
                  <dt>{key}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          )}
          <button
            ref={nextRef}
            type="button"
            className="button primary"
            onClick={next}
          >
            Escanear siguiente entrada
          </button>
        </section>
      )}

      <details className="panel manual-entry">
        <summary>¿El QR no se lee? Ingresar código manualmente</summary>
        <form onSubmit={submitManual} className="manual-row">
          <label className="sr-only" htmlFor="manual-code">
            Código de la entrada
          </label>
          <input
            id="manual-code"
            value={manual}
            onChange={(e) => setManual(e.target.value)}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            placeholder="SNR-XXXX-XXXX-XXXX"
          />
          <button
            className="button secondary"
            disabled={busy || starting || !!result}
          >
            Validar
          </button>
        </form>
      </details>
    </div>
  );
}
