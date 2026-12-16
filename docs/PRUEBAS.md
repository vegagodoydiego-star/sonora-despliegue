# Registro de verificación del 15 de diciembre de 2026

## Resultados observados

| Prueba | Entorno | Resultado |
|---|---|---|
| Instalación y compilación | npm ci, npm run typecheck y npm run build en Node 24 | Correctas |
| Documentación y recursos públicos | GET /openapi.json, /api/features, /api/events, /api/events/1 y /api/promotions del servicio del docente | El servidor devolvió eventos, tipos de entrada, promociones y QR habilitado. El detalle aceptó el origen http://localhost:3000 |
| F1 a F3 | Chromium, API interceptada | Inicio, modo oscuro tras recarga, búsqueda por nombre y navegación al detalle |
| F4 y F5 | Chromium, cuenta y API simuladas | Se bloqueó la selección vacía. Dos entradas de $25.000 con 20 % dieron $40.000. Modificar y confirmar generó dos QR y una referencia |
| F6 a F10 | Sesión administrativa independiente, API simulada | Panel, lista, crear con precio y cupo, editar, cancelar eliminación y confirmar |
| F11 | API simulada | Se verificó el envío de validFrom, validTo y código. Alta, edición, cancelación y eliminación |
| Opción A | Cámara virtual y API simulada | Se leyó el QR obtenido por el cliente en otra sesión. Respuesta válida, segundo intento usado y código desconocido inválido. La cuenta mostró el cambio al actualizar |
| Ancho de pantalla | Chromium de escritorio con anchos de 320 y 390 píxeles | Sin desplazamiento horizontal de página en inicio, cartelera, detalle, acceso a compra y cuenta |

La prueba automatizada no crea cuentas ni modifica registros del servidor del curso. Los datos de cartelera que utiliza son una muestra pública adaptada con fechas de ensayo. Para repetirla, inicia el sitio en modo api en localhost:3000. En otra terminal de la misma carpeta, con Python y Playwright instalados, ejecuta los comandos siguientes.

```sh
python -m pip install playwright
python -m playwright install chromium
python tests/flujo.py
```

El último mensaje debe ser OK. Python solo se utiliza en esta prueba opcional. El sitio se ejecuta con Node.js.

## Verificación en la URL pública

Pendiente de registrar URL, fecha, rama, commit, navegador y responsable. No marcar como aprobado hasta realizar cada paso.

- [ ] Abrir la URL pública en PC y teléfono. Revisar carga, filtros, mensajes vacíos, navegación por teclado y ambos temas.
- [ ] Con la cuenta de administrador del curso, crear un evento futuro de prueba con cupos y crear una promoción vigente. Editarlos, recargar, volver a iniciar sesión y confirmar cambios. Cancelar una eliminación y luego borrar solo registros de prueba sin ventas.
- [ ] Con datos ficticios autorizados, registrar o usar una cuenta de cliente. Probar código inválido, luego uno vigente. Confirmar una compra simulada de un evento de prueba disponible. Comprobar referencia, total y QR en Mi cuenta después de iniciar sesión nuevamente.
- [ ] En otro equipo, ingresar como administrador. Probar permiso denegado, permitir cámara, escanear una entrada de prueba y repetir después de cuatro segundos. Comprobar que se rechace el segundo ingreso y el código desconocido. Revisar la actualización de la cuenta del cliente.
- [ ] Probar conexión interrumpida y reintento. Si se corta al confirmar una orden, consultar Mis entradas antes de repetir.
- [ ] Adjuntar evidencia con datos ficticios. Evitar exponer las credenciales o códigos de entradas que estén vigentes.

## Límites

La prueba local no certifica permisos del servidor, persistencia real ni cámaras físicas. La aplicación crea una categoría General al dar de alta un evento. Los tipos adicionales se muestran si el servidor los proporciona. La compra es simulada. El servicio del curso determina el importe final, la vigencia y el estado de los QR. La paleta corresponde al prototipo del equipo y la aprobación del cliente se documenta por separado.
