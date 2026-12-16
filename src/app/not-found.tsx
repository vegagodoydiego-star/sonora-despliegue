import Link from "next/link";
export default function NotFound() {
  return <div className="container section"><h1>Página no encontrada</h1><Link className="button primary" href="/">Volver a inicio</Link></div>;
}
