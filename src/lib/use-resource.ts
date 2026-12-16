"use client";
import { useEffect, useState } from "react";

type Result<T> =
  | { status: "loading" }
  | { status: "ready"; data: T }
  | { status: "error"; message: string };

export function useResource<T>(load: (signal: AbortSignal) => Promise<T>) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<Result<T>>({ status: "loading" });

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal).then(
      (data) => { if (!controller.signal.aborted) setResult({ status: "ready", data }); },
      (error: unknown) => {
        if (!controller.signal.aborted) {
          setResult({ status: "error", message: error instanceof Error ? error.message : "Ocurrió un error al cargar los datos." });
        }
      },
    );
    return () => controller.abort();
  }, [attempt, load]);

  function reload() {
    setResult({ status: "loading" });
    setAttempt((value) => value + 1);
  }
  return { result, reload };
}
