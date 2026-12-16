import Link from "next/link";
import { EditPromotion } from "@/components/admin-promotions";
export const metadata = { title: "Editar promoción" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <><Link className="back-link" href="/admin/promociones">Volver a promociones</Link><h1>Editar promoción</h1><EditPromotion id={id} /></>;
}
