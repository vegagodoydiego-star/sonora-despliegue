import Link from "next/link";
import { EditEvent } from "@/components/admin-events";
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <><Link className="back-link" href="/admin/eventos">Volver a eventos</Link><h1>Editar evento</h1><EditEvent id={id} /></>;
}
