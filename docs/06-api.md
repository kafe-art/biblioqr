# 6. API

Base: `/api` (en producción, `https://biblioqr-u21x.onrender.com/api`). Todas las respuestas son JSON.

## Convenciones

- **Sesión:** cookie `session` (JWT, 12 h). La interfaz envía `credentials: 'include'`.
- **Cuerpos:** objetos JSON validados de forma estricta (campos desconocidos → 400). `{}` significa cuerpo vacío.
- **Ids:** cadenas decimales (BIGINT). Excepción: los ejemplares se identifican por su `codigo_inventario`.
- **Fechas:** milisegundos Unix (número).
- **Errores:** `{ "ok": false, "error": "mensaje en español" }`.

| Código | Significado |
|---|---|
| 400 | Datos inválidos, código incorrecto o caducado |
| 401 | Sin sesión, credenciales incorrectas o QR inválido |
| 403 | Sin permiso, cuenta bloqueada u origen no permitido |
| 404 | Ruta o registro inexistente, o solicitud ya no pendiente |
| 409 | Conflicto: sin ejemplares, límite de libros, deuda, mora, ticket ya canjeado… |
| 410 | Reserva vencida |
| 429 | Demasiados intentos o reenvíos |
| 503 | Envío de correos no configurado (producción sin Brevo) |

## Acceso y sesión

| Método y ruta | Acceso | Cuerpo | Respuesta |
|---|---|---|---|
| `GET /auth/config` | público | — | `{ studentDomain, passwordMin }` |
| `POST /auth/student/start` | público | `{ email }` (dominio estudiantil) | `{ next: 'password' }` si la cuenta ya tiene contraseña; si no, envía el código de activación: `{ next: 'code', expiresInMinutes, resendInSeconds }` |
| `POST /auth/code/check` | público | `{ email, otp, purpose: 'login'\|'password'\|'register' }` | `{ ok: true }`. Comprueba sin gastar el código (cuenta intentos). |
| `POST /auth/student/activate` | público | `{ email, otp, password }` | `{ user }` + cookie. Crea la cuenta de estudiante (o le pone contraseña). |
| `POST /auth/login` | público | `{ identifier, password }` (correo o código de usuario) | `{ user }` + cookie; o, si el personal no está aprobado, `{ status: 'pendiente'\|'rechazado', name, email, requestedAt }` sin cookie |
| `POST /auth/password/send-code` | público | `{ email }` | `{ ok, expiresInMinutes, resendInSeconds }` (igual exista o no la cuenta) |
| `POST /auth/password/reset` | público | `{ email, otp, password }` | `{ user }` + cookie, o el estado de la solicitud si aún no está aprobada |
| `POST /auth/staff/request/start` | público | `{ email, name, role: 'librarian'\|'admin' }` (correo no estudiantil) | `{ ok, expiresInMinutes, resendInSeconds }` |
| `POST /auth/staff/request` | público | `{ email, otp, name, role, password }` | Cuenta ya autorizada sin contraseña → `{ user }` + cookie. Nueva → `{ status: 'pendiente', … }` y correo a los administradores. |
| `POST /auth/logout` | sesión | `{}` | `{ ok: true }` |
| `GET /me` | sesión | — | `{ user }` |
| `GET /state` | sesión | — | Snapshot según el rol: `{ books, users, loans, reservations, fines, audit, incidencias, avisos }` |

Contraseña: 8 a 128 caracteres. Límites por IP: entre 10 y 40 solicitudes cada 15 minutos según la ruta.

## Catálogo

| Método y ruta | Permiso | Respuesta |
|---|---|---|
| `GET /books` | `catalog:read` | `{ books: Book[] }` |
| `GET /policy` | `catalog:read` | `{ policy }` (reglas `POLICY_*`) |

`Book = { id, isbn, title, author, editorial, year, genre, synopsis, coverUrl, faculties, pages, location: { pavilion, shelf, row, col }, demand, addedAt, copies: [{ id, inventoryId, status, condition }] }`

## Reservas

| Método y ruta | Permiso | Cuerpo | Respuesta |
|---|---|---|---|
| `POST /reservations` | `reservation:create` | `{ bookIds: string[] (1–3, sin repetir), pickupAt, method?: 'desk' }` | `201 { reservation, qrToken }` |
| `DELETE /reservations/:id` | `reservation:create` (propia) o `reservation:manage` | `{}` | `{ ok: true }` |
| `POST /reservations/:id/ready` | `reservation:manage` | `{}` | `{ ok: true }` y aviso «Reserva lista» al estudiante |

Al crear se valida: cuenta activa, sin multas ni préstamos vencidos, que no tenga ya una reserva activa del mismo título, ejemplares disponibles y el límite de **3 libros a la vez** (prestados + reservados + nuevos).

## Circulación

| Método y ruta | Permiso | Cuerpo | Respuesta |
|---|---|---|---|
| `POST /circulation/scan` | `circulation:write` | `{ qrToken }` | `Receipt` de la entrega (incluye `receipts[]` con cada libro) |
| `POST /circulation/checkout` | `circulation:write` | `{ userCode, copyId }` | `Receipt` del préstamo |
| `POST /circulation/checkin` | `circulation:write` | `{ copyId }` | `Receipt` de la devolución (con `fine` si hubo mora) |
| `POST /loans/:id/renew` | `loan:renew` (propio) | `{}` | `{ loan }` |

`Receipt = { kind: 'loan'|'return', loan, user, book, fine: Fine|null, at, receipts? }`

## Multas, incidencias y avisos

| Método y ruta | Permiso | Cuerpo | Respuesta |
|---|---|---|---|
| `POST /fines/:id/pay` | `circulation:write` | `{}` | `{ ok: true }` |
| `POST /fines/:id/waive` | `fine:waive` | `{}` | `{ ok: true }` |
| `POST /incidencias` | `circulation:write` | `{ loanId, tipo: 'dano'\|'perdida'\|'otro', descripcion }` | `{ ok: true }` |
| `POST /avisos/:id/leer` | sesión (propio) | `{}` | `{ ok: true }` |

## Administración

| Método y ruta | Permiso | Cuerpo | Respuesta |
|---|---|---|---|
| `GET /admin/users` | `user:manage` | — | `{ users }` |
| `POST /admin/requests/:id/approve` | `user:manage` | `{ role: 'librarian'\|'admin' }` | `{ user }` y correo de aprobación |
| `POST /admin/requests/:id/reject` | `user:manage` | `{}` | `{ user }` y correo de rechazo |
| `POST /admin/users/bulk` | `user:manage` | `{ ids, op }` con `op` = `{type:'activate'}`, `{type:'block'}`, `{type:'reset'}` o `{type:'role', role:'librarian'\|'admin'}` | `{ count }` |
| `GET /admin/audit` | `audit:read` | — | `{ audit }` (últimas 1000 entradas) |
| `GET /admin/reports/weekly?start=AAAA-MM-DD` | `analytics:read` | — | Reporte semanal (`shared/reports.ts`) |
| `POST /admin/books` | `catalog:write` | `BookInput` | `201 { book }` |
| `PUT /admin/books/:id` | `catalog:write` | `BookInput` | `{ book }` |
| `DELETE /admin/books/:id` | `catalog:write` | `{}` | `{ ok: true }` (409 si tiene historial) |
| `POST /admin/books/import` | `catalog:write` | `{ books: BookInput[] }` (máx. 1000) | `{ created, skipped }` |
| `POST /admin/books/:id/copies` | `catalog:write` | `{}` | `201 { copy }` |
| `PATCH /admin/copies/:codigo` | `catalog:write` | `{ condition }` | `{ ok: true }` (409 si está prestado o apartado) |

`BookInput = { isbn, title, author, editorial?, year, genre, faculties: Facultad[], synopsis, pages, pavilion: 'A'|'B'|'C', copies (1–1000), coverUrl? }`

Restricciones de `/admin/users/bulk`: no puedes bloquearte ni quitarte el rol de administrador a ti mismo; las solicitudes pendientes se resuelven con *approve*/*reject*; los estudiantes no reciben roles de personal.
