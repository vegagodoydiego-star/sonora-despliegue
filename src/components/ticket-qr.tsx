"use client";
import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import QRCode from "qrcode";
import type { Ticket } from "@/lib/tickets";

export function TicketQR({ ticket, index, total }: { ticket: Ticket; index: number; total: number }) {
  const [image, setImage] = useState("");
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    // El QR contiene únicamente el código de la entrada; el escáner lo envía tal cual a la API.
    QRCode.toDataURL(ticket.code, { errorCorrectionLevel: "M", margin: 2, width: 280 })
      .then((url) => { if (active) setImage(url); })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [ticket.code]);

  return <article className="qr-ticket">
    <p className="eyebrow">Entrada {index + 1} de {total}</p>
    <h3>{ticket.eventName}</h3>
    <p className="metadata">{ticket.ticketType} · {ticket.holder}</p>
    {failed ? <p className="error-text" role="alert">No se pudo generar el QR. Usa el código escrito.</p>
      : image ? <img className="qr-image" src={image} width={280} height={280} alt={`Código QR de la entrada ${ticket.code}`} />
        : <div className="qr-image qr-loading" role="status">Generando QR…</div>}
    <p className="qr-code">{ticket.code}</p>
    {image && <a className="button secondary" href={image} download={`entrada-${ticket.code}.png`}><Download size={17} aria-hidden="true" /> Descargar QR</a>}
  </article>;
}
