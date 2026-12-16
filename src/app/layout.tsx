import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { AudioLines } from "lucide-react";
import { isDemo } from "@/lib/events";
import "@fontsource-variable/inter/index.css";
import { Theme } from "@/components/theme";
import { CustomerProvider } from "@/components/customer";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Sonora Producciones",
    template: "%s | Sonora Producciones",
  },
  description: "Cartelera de música en vivo de Sonora Producciones.",
};

function Brand() {
  return (
    <Link href="/" className="brand" aria-label="Sonora Producciones, inicio">
      <span className="brand-icon">
        <AudioLines size={24} aria-hidden="true" />
      </span>
      <span>
        SONORA<small>PRODUCCIONES</small>
      </span>
    </Link>
  );
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es-CL" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{if(localStorage.getItem('sonora-theme')==='dark')document.documentElement.dataset.theme='dark'}catch{}",
          }}
        />
      </head>
      <body>
        <a href="#contenido" className="skip-link">
          Saltar al contenido
        </a>
        <header className="header">
          <div className="container header-inner">
            <Brand />
            <nav aria-label="Navegación principal">
              <Link href="/">Inicio</Link>
              <Link href="/eventos">Eventos</Link>
              <Link href="/#nosotros">Nosotros</Link>
            </nav>
            <div className="actions tools">
              {!isDemo && (
                <Link className="button primary" href="/cuenta">
                  Mi cuenta
                </Link>
              )}
              <Theme />
            </div>
          </div>
        </header>
        {isDemo && (
          <div className="demo-label">
            Modo demostración · Cartelera de ejemplo
          </div>
        )}
        <CustomerProvider>
          <main id="contenido">{children}</main>
        </CustomerProvider>
        <footer className="footer">
          <div className="container footer-inner">
            <Brand />
            <p>La música se vive.</p>
            <nav aria-label="Enlaces del pie de página">
              <Link href="/eventos">Cartelera</Link>
              <Link href="/admin">Administración</Link>
            </nav>
          </div>
        </footer>
      </body>
    </html>
  );
}
