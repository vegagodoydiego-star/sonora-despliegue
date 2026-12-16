import Link from "next/link";
import { PurchaseFlow } from "@/components/purchase-flow";
export const metadata = { title: "Comprar entradas" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <div className="container section">
    <Link href={`/eventos/${encodeURIComponent(id)}`} className="back-link">Volver al evento</Link>
    <PurchaseFlow id={id} />
  </div>;
}
