import Link from "next/link";
import { AdminEvents } from "@/components/admin-events";
export default function Page() {
  return <>
    <div className="section-heading"><div><p className="eyebrow">Eventos</p><h1>Tu cartelera, bajo control.</h1></div><Link className="button primary" href="/admin/eventos/nuevo">Crear evento</Link></div>
    <AdminEvents />
  </>;
}
