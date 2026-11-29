# Registro de cambios

Formato: fecha · cambio · commit. Lo más reciente arriba.

## 2026-11-29
- **Documentación en PDF** (`docs/BiblioQR-Documentacion.pdf`): portada, índice con páginas, resumen visual, 8 diagramas y marcadores. Se regenera con `npm run docs:pdf` (`scripts/docs-pdf.py`).
- **Reservas ordenadas, las más recientes primero.** Selector *Más recientes / Más antiguas / Hora de recojo* en *Mi casillero* y en *Reservas* del bibliotecario; la elección se recuerda en el dispositivo. (`385133d`)
- **Documentación completa** en `docs/` (este registro incluido).
- El diálogo de cancelar reserva ya no promete un aviso que el sistema no envía.

## 2026-11-28
- **Solo recojo en el mostrador principal**: se retira la opción «Casillero inteligente», que no estaba conectada a casilleros reales. (`8434f26`)
- **Carrito de reserva**: la ficha del libro muestra la descripción y «Agregar a mi reserva»; el botón flotante *Mi reserva* reúne los libros y se confirman juntos. Límite de 3 libros por reserva y 3 a la vez (prestados + reservados), validado también en el servidor. (`4720a80`)
- **Solo libros físicos**: se eliminan los préstamos de e-book, el formato digital y sus filtros. Migración `202611280002_solo_libros_fisicos`. (`cc4f44f`)
- **«Crear mi cuenta»** para el personal: una cuenta ya autorizada (como `ADMIN_EMAIL`) se activa directamente, sin pasar por «olvidé mi contraseña». (`5d46ba9`)
- **Accesos y paneles** (`b94352f`):
  - Estudiantes: código por correo solo la primera vez; después correo y contraseña. Recuperación de contraseña para todos.
  - Personal: solicitud de acceso con correo verificado que queda en revisión hasta que un administrador la aprueba y asigna el rol; avisos por correo. Migración `202611280001_acceso_personal`.
  - Administrador: *Usuarios y accesos* con pestañas Solicitudes / Personal / Estudiantes y acciones con confirmación; solo se asignan roles de personal.
  - Bibliotecario: nueva sección *Libros* con portadas; *Inicio*, *Prestar y devolver*, *Reservas* y *Ubicación* con instrucciones paso a paso y portadas.

## 2026-11-22 · BiblioQR v4
- Migración a PostgreSQL con el modelo relacional v4 (reservas con detalle, incidencias, sanciones, notificaciones y auditoría con trigger). Rediseño del área del bibliotecario «Mostrador profesional». Mejoras en el escaneo de tickets. (`0a992af`, `5e0f8f1`, `09dd35a`, `d681440`)

## 2026-11-21
- Se eliminan los usuarios e historial de demostración en producción. (`071cc5a`)
- Nuevo inicio de sesión con código por correo (Brevo) para estudiantes y acceso del personal; pantalla de acceso rediseñada. (`c3ea0b3`)
- La aplicación se puede abrir desde enlaces externos. (`698f8a9`)

## 2026-11-18
- Primer despliegue en Render (servicio web + PostgreSQL). (`5559314`)
