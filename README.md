# Sonora Producciones · Entrega 3

Aplicación web de cartelera, compra simulada y control de acceso. El frontend usa Next.js 16, React 19, TypeScript, Inter, Lucide, qrcode y jsQR. El servidor del curso administra cuentas, compras, eventos y entradas. La aplicación no procesa pagos.

## Inicio rápido para Windows

1. Extrae el ZIP. Abre la carpeta sonora-mvp que contiene package.json.
2. En la barra de dirección del Explorador escribe cmd y pulsa Enter.
3. Con Node.js 22 o 24 instalado, ejecuta por separado los siguientes comandos.

```sh
npm ci
npm run dev
```

Abre http://localhost:3000 y usa Ctrl+C en la consola para detener el servidor. Si ya tenías una versión anterior, revisa tu archivo oculto .env.local. Cambia NEXT_PUBLIC_DATA_MODE=demo a NEXT_PUBLIC_DATA_MODE=api y reinicia. Si utilizas una carpeta nueva no necesitas crear ese archivo.

## Conexión

- Base predeterminada https://sonora-producciones-backend-1.onrender.com
- Documentación https://sonora-producciones-backend-1.onrender.com/docs
- NEXT_PUBLIC_API_BASE_URL corresponde al dominio sin /api. src/lib/events.ts agrega el prefijo y maneja la sesión, los errores y la espera de hasta 65 segundos.
- NEXT_PUBLIC_DATA_MODE admite api (valor por defecto) o demo. Para ensayar sin servicio copia .env.example como .env.local, selecciona demo y reinicia. Los cambios de demo y sus códigos solo existen en el navegador local. El modo demo no acredita integración con el servidor.
- No incluyas contraseñas, tokens ni datos personales en variables públicas, commits o capturas. Cliente y administrador inician sesión por separado. Al recargar hay que volver a ingresar porque los tokens viven en memoria.
- La API aporta los datos iniciales. No hay una base de datos del grupo que poblar. En demo las semillas están en src/lib/demo.ts y src/lib/promotions.ts. La prueba aislada utiliza tests/cartelera.json y dos identidades ficticias.

## Recorridos y archivos

| Función | Ruta | Código |
|---|---|---|
| F1 Inicio y destacados | / | src/app/page.tsx |
| F2 Búsqueda, ciudad y disponibilidad | /eventos | src/components/public-events.tsx |
| F3 Lugar, fecha y entradas | /eventos/[id] | src/components/public-events.tsx |
| F4 Cantidad, descuento y revisión | /eventos/[id]/comprar | src/components/purchase-flow.tsx |
| F5 Confirmación y descarga de QR | Confirmación y /cuenta | src/components/customer.tsx y ticket-qr.tsx |
| F6 Resumen por estado | /admin | src/components/admin-session.tsx y admin-events.tsx |
| F7 Listado de eventos | /admin/eventos | src/components/admin-events.tsx |
| F8 Alta con entrada general y cupos | /admin/eventos/nuevo | src/lib/events.ts |
| F9 Edición del evento | /admin/eventos/[id]/editar | src/lib/events.ts |
| F10 Eliminación confirmada | /admin/eventos | src/components/admin-events.tsx |
| F11 Consulta, alta, edición y eliminación de promociones | /admin/promociones | src/components/admin-promotions.tsx y src/lib/promotions.ts |
| Opción A, lector de QR | /admin/escaner | src/components/qr-scanner.tsx y src/lib/tickets.ts |

El selector de tema guarda la preferencia en el navegador. El modo claro inicial y el oscuro usan la misma navegación. Los colores, foco, estados y reglas móviles están en src/app/globals.css. Las imágenes de respaldo pertenecen al material visual del proyecto y son referenciales. Los horarios de venta se evalúan en America/Santiago. Se cierra la venta al iniciar el evento si existe hora, o al terminar el día si solo existe fecha. El límite de seis entradas por orden proviene de la versión del grupo y se reduce si hay menos cupos.

## Comprobar la versión de producción

Detén el servidor de desarrollo antes de compilar. Ejecuta npm run typecheck, luego npm run build y por último npm start. Abre el mismo enlace. Para publicar y conservar el historial consulta [Entrega y GitHub](docs/ENTREGA.md).

- [Pruebas realizadas y pendientes](docs/PRUEBAS.md)
- [Especificación del escáner](docs/QR.md)
- [Guion para el video](docs/VIDEO.md)
