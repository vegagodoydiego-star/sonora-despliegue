import Link from "next/link";
import { PromotionForm } from "@/components/admin-promotions";
export const metadata = { title: "Crear promoción" };
export default function Page() {
  return <><Link className="back-link" href="/admin/promociones">Volver a promociones</Link><p className="eyebrow">Promociones</p><h1>Crear promoción</h1><PromotionForm /></>;
}
