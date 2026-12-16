import type { SonoraEvent } from "./model";

export const demoEvents: SonoraEvent[] = [
  {
    id: "noche-electrica", name: "Noche eléctrica",
    description: "Una noche y todas las frecuencias. DJs de la escena chilena toman la cabina con house, techno melódico y electrónica local.",
    date: "2027-01-22", time: "21:00", venue: "Blondie", city: "Santiago",
    category: "Electrónica", image: "/eventos/noche.webp", price: 25000,
    status: "activo", availability: "disponible", featured: true,
  },
  {
    id: "orbita-primavera", name: "Órbita · primavera",
    description: "Una fecha de música independiente y nuevos sonidos frente al puerto.",
    date: "2027-01-30", time: "22:00", venue: "El Huevo", city: "Valparaíso",
    category: "Indie", image: "/eventos/orbita.webp", price: 20000,
    status: "agotado", availability: "agotado", featured: false,
  },
  {
    id: "pulso-chileno", name: "Pulso chileno",
    description: "Guitarras y bandas de la escena local en una noche de rock chileno.",
    date: "2027-02-05", time: "20:30", venue: "La Batuta", city: "Santiago",
    category: "Rock", image: "/eventos/pulso.webp", price: 22000,
    status: "activo", availability: "ultimas", featured: true,
  },
  {
    id: "eclipse-noche-chilena", name: "Eclipse: noche chilena",
    description: "Una puesta en escena de luz y sonido para bailar en Concepción.",
    date: "2027-02-12", time: "23:00", venue: "SurActivo", city: "Concepción",
    category: "Electrónica", image: "/eventos/eclipse.webp", price: 30000,
    status: "activo", availability: "disponible", featured: true,
  },
  {
    id: "ensayo-abierto", name: "Ensayo abierto",
    description: "Un encuentro acústico con voces emergentes.",
    date: "2027-02-19", time: "19:00", venue: "Sala SCD", city: "Santiago",
    category: "Acústico", image: "", price: null, status: "borrador", availability: null, featured: false,
  },
];
