"use client";
import { Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";
export function Theme() {
  const [dark, set] = useState(false);
  useEffect(() => {
    set(document.documentElement.dataset.theme === "dark");
  }, []);
  const label = dark ? "Usar modo claro" : "Usar modo oscuro";
  return (
    <button
      type="button"
      className="theme"
      aria-label={label}
      title={label}
      onClick={() => {
        const next = dark ? "light" : "dark";
        document.documentElement.dataset.theme = next;
        set(!dark);
        try {
          localStorage.setItem("sonora-theme", next);
        } catch {}
      }}
    >
      {dark ? <Sun /> : <Moon />}
    </button>
  );
}
