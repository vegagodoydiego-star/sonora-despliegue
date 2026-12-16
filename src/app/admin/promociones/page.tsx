import Link from "next/link";
import { AdminPromotions } from "@/components/admin-promotions";
export const metadata = { title: "Promociones" };
export default function Page() {
  return <>
    <div className="section-heading"><div><p className="eyebrow">Promociones</p><h1>Descuentos y preventas.</h1></div><Link className="button primary" href="/admin/promociones/nuevo">Crear promoción</Link></div>
    <AdminPromotions />
  </>;
}
