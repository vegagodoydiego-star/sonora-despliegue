import Link from "next/link";
import { FeaturedEvents } from "@/components/public-events";

export default function Home() {
  return <>
    <section className="hero">
      <div className="container hero-inner">
        <div className="hero-content">
          <p className="eyebrow">Música en vivo</p>
          <h1>No es solo<br />música.<br /><span>Es estar ahí.</span></h1>
          <p className="hero-description">Conciertos, noches y encuentros que se quedan contigo. Descubre lo próximo de Sonora Producciones.</p>
          <div className="actions"><Link className="button primary" href="/eventos">Explorar eventos</Link><Link className="button secondary" href="#nosotros">Conoce Sonora</Link></div>
        </div>
      </div>
    </section>
    <section className="container section">
      <div className="section-heading"><div><p className="eyebrow">En el radar</p><h2>Tu próxima gran noche.</h2></div><Link href="/eventos" className="button secondary">Toda la cartelera</Link></div>
      <FeaturedEvents />
    </section>
    <section className="about" id="nosotros">
      <div className="container section">
        <p className="eyebrow">Detrás de cada escenario</p>
        <h2>Conectamos artistas.<br />Encendemos ciudades.</h2>
        <p>Sonora Producciones reúne a artistas y público en experiencias de música en vivo en Chile.</p>
      </div>
    </section>
  </>;
}
