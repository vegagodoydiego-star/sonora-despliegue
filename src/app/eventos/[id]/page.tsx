import Link from "next/link";
import { EventDetail } from "@/components/public-events";
export const metadata = { title: "Detalle del evento" };

export default async function EventPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <div className="container section">
    <Link href="/eventos" className="back-link">Volver a la cartelera</Link>
    <EventDetail id={id} />
  </div>;
}
