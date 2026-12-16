import { Catalog } from "@/components/public-events";
export const metadata = { title: "Cartelera" };

export default function EventsPage() {
  return <div className="container section">
    <p className="eyebrow">Cartelera</p>
    <h1 className="page-title">Encuentra tu frecuencia.</h1>
    <p className="intro">Explora los eventos de Sonora y encuentra tu próxima fecha.</p>
    <Catalog />
  </div>;
}
