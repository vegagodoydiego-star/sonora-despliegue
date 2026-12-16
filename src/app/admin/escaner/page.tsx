import { QrScanner } from "@/components/qr-scanner";
export const metadata = { title: "Escáner de entradas" };

export default function Page() {
  return <>
    <div className="section-heading"><div><p className="eyebrow">Control de acceso</p><h1>Escáner de entradas</h1></div></div>
    <QrScanner />
  </>;
}
