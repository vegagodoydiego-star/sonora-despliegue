import Link from "next/link";
import { Dashboard } from "@/components/admin-events";
export default function Page() {
  return <>
    <div className="section-heading"><div><p className="eyebrow">Resumen</p><h1>Todo empieza detrás del escenario.</h1></div><Link className="button primary" href="/admin/eventos/nuevo">Crear evento</Link></div>
    <Dashboard />
  </>;
}
