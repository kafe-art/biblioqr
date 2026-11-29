# 4. Arquitectura

## Tecnologías

| Capa | Tecnología |
|---|---|
| Interfaz | React 19, TypeScript, Vite, Tailwind CSS 4, Motion (animaciones), Radix Dialog, Lucide (iconos), Sonner (avisos), Recharts (gráficos), jsQR y qrcode.react |
| Servidor | Node.js 22, Express 5, Zod (validación), Prisma 6 (ORM), bcryptjs (contraseñas), jsonwebtoken (sesión), Helmet, express-rate-limit |
| Base de datos | PostgreSQL (Render) con migraciones de Prisma |
| Correo | Brevo (API HTTP; Render gratuito bloquea SMTP) |
| Alojamiento | Render: un servicio web (API + interfaz) y una base PostgreSQL |

Un único servicio sirve la API en `/api/*` y la aplicación compilada (`dist/`) en el resto de rutas.

<!-- diagrama: arquitectura -->

## Estructura de carpetas

```text
BIBLIOQR/
├─ server/                 API Express
│  ├─ index.ts             arranque, seguridad (Helmet, CORS, origen), estáticos, barrido de reservas vencidas
│  ├─ env.ts               lectura y validación de variables de entorno (Zod)
│  ├─ auth.ts              contraseñas, JWT, middlewares requireAuth / requirePermission
│  ├─ mail.ts              correos (códigos y avisos de acceso) vía Brevo
│  ├─ domain.ts            reglas compartidas: elegibilidad, auditoría, snapshot de estado, cierre de reservas
│  ├─ dto.ts               conversión de filas de la base a objetos de la API
│  ├─ qr.ts                firma y verificación HMAC de los tickets
│  ├─ http.ts              errores, validación de ids y manejador de errores
│  └─ routes/              auth, catalog, reservations, circulation, fines, reports, admin
├─ shared/                 código usado por servidor e interfaz (permisos, límites, tipos de reporte)
├─ src/                    interfaz React
│  ├─ store/library.tsx    estado global, sesión, carrito y acciones que llaman a la API
│  ├─ lib/                 tipos, reglas, permisos y navegación, formato, ordenamiento, API
│  ├─ components/          piezas comunes (portadas, diálogos, escáner QR, layout)
│  └─ features/
│     ├─ auth/             pantalla de acceso (estudiante y personal)
│     ├─ student/          catálogo, ficha, carrito de reserva, ticket, Mi casillero
│     ├─ librarian/        Inicio, Prestar y devolver, Reservas, Ubicación
│     └─ admin/            Analítica, Usuarios, Libros (también lo usa el bibliotecario), Auditoría
├─ prisma/                 schema.prisma y migrations/
├─ scripts/                migración en Render, catálogo inicial, cuenta admin, utilidades
├─ tests/                  pruebas de integración (node:test)
├─ docs/                   esta documentación
└─ render.yaml             Blueprint de Render
```

## Control de acceso (RBAC)

Los permisos están en `shared/access.ts` y se aplican dos veces: la interfaz solo muestra las secciones permitidas y el servidor comprueba el permiso en **cada** solicitud.

| Permiso | Estudiante | Bibliotecario | Administrador |
|---|:-:|:-:|:-:|
| `catalog:read` ver catálogo | ✔ | ✔ | ✔ |
| `reservation:create` reservar | ✔ | | |
| `loan:renew` renovar | ✔ | | |
| `circulation:write` prestar, devolver, entregar, cobrar, incidencias | | ✔ | |
| `reservation:manage` preparar y cancelar reservas | | ✔ | |
| `inventory:locate` mapa de ubicación | | ✔ | |
| `catalog:write` libros y ejemplares | | ✔ | ✔ |
| `analytics:read` reportes | | | ✔ |
| `user:manage` usuarios y solicitudes | | | ✔ |
| `fine:waive` perdonar multas | | | ✔ |
| `audit:read` auditoría | | | ✔ |

## Seguridad

- **Contraseñas** con bcrypt (12 rondas). Los datos de usuario enviados a la interfaz nunca incluyen el hash.
- **Sesión**: JWT HS256 de 12 horas en la cookie `session` (`HttpOnly`, `SameSite=Strict`, `Secure` en producción). En cada solicitud se vuelve a leer el usuario: si se bloquea o deja de estar aprobado, pierde el acceso al instante.
- **Códigos por correo**: 6 dígitos, guardados como HMAC-SHA256 (nunca en claro), válidos 10 minutos, un solo uso, 5 intentos, reenvío cada 60 s y máximo 6 por hora. La comprobación previa (`/auth/code/check`) no gasta el código.
- **Sin enumeración de cuentas** en recuperación de contraseña: la respuesta es igual exista o no el correo.
- **Límites de intentos** por IP en todas las rutas de acceso (`express-rate-limit`).
- **Tickets QR** firmados con HMAC (`QR_HMAC_SECRET`), con id de reserva, ejemplares, usuario, vencimiento y un `nonce` de un solo uso.
- **Protección de origen**: las rutas `/api` rechazan escrituras desde otros orígenes y peticiones `cross-site`; CORS limitado a `CORS_ORIGIN`.
- **Cabeceras** con Helmet y una Content Security Policy sin scripts en línea.
- **Auditoría inmutable**: un trigger de PostgreSQL impide modificar o borrar la tabla `auditoria`.
- **Validación estricta** de cada cuerpo de petición con Zod (se rechazan campos desconocidos).

## Flujo de datos de la interfaz

1. Al abrir la aplicación, `restore()` consulta `/api/me`; si hay sesión, carga el estado con `/api/state` y `/api/policy`.
2. `/api/state` devuelve un *snapshot* según el rol: el estudiante solo ve sus propios préstamos, reservas y multas; el personal ve los de todos.
3. El estado se refresca cada 20 segundos y después de cada acción (`mutate`).
4. El carrito de reserva y el orden elegido para las listas se guardan en `localStorage` del dispositivo.

## Procesos automáticos del servidor

- Cada 20 s se cierran las reservas vencidas (`sweepExpired`) y se liberan sus ejemplares.
- Al arrancar en Render: migraciones (`scripts/render-migrate.ts`), catálogo inicial si faltan títulos (`seed-catalog.ts`) y cuenta de `ADMIN_EMAIL` (`seed-admin.ts`).
