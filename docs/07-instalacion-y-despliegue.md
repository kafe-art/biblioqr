# 7. Instalación y despliegue

## Requisitos

- Node.js 22 o superior.
- PostgreSQL 15 o superior (local o en la nube) para ejecutar el servidor y las pruebas.
- Una cuenta de [Brevo](https://www.brevo.com) para enviar los códigos por correo en producción.

## Entorno local

```bash
npm install
```

```bash
cp .env.example .env
```

Edita `.env` (ver variables abajo) y prepara la base:

```bash
npx prisma migrate deploy
```

```bash
npm run db:seed-catalog
```

Arranca la interfaz (puerto 5173) y la API (puerto 3000) juntas:

```bash
npm run dev
```

Sin `BREVO_API_KEY`, en desarrollo los códigos **no se envían**: aparecen en la consola del servidor como `[BiblioQR · correo simulado]`.

Otros comandos:

| Comando | Qué hace |
|---|---|
| `npm run build` | Genera Prisma, revisa tipos (interfaz y servidor) y compila la interfaz en `dist/` |
| `npm test` | Pruebas de integración (necesita `TEST_DATABASE_URL`) |
| `npm run db:seed-catalog` | Añade los títulos del catálogo inicial que falten |
| `npm run db:seed-history` | Genera datos de **demostración** (solo para desarrollo; nunca en producción) |
| `npm run db:purge-demo` | Elimina los datos de demostración |
| `npm run docs:pdf` | Genera `docs/BiblioQR-Documentacion.pdf` (necesita Python con PyMuPDF y Chrome o Edge) |

## Variables de entorno

| Variable | Obligatoria | Ejemplo / valor | Descripción |
|---|:-:|---|---|
| `DATABASE_URL` | ✔ | `postgresql://usuario:clave@host:5432/biblioqr` | Conexión a PostgreSQL |
| `TEST_DATABASE_URL` | pruebas | igual que arriba | Base para `npm test` (cada suite crea su propio esquema) |
| `PORT` | ✔ | `3000` (Render: `10000`) | Puerto de la API |
| `CORS_ORIGIN` | ✔* | `http://localhost:5173` | Origen permitido. En Render, si falta, se usa `RENDER_EXTERNAL_URL`. |
| `NODE_ENV` | | `development` / `production` | En producción: cookies `Secure` y correo obligatorio |
| `JWT_SECRET` | ✔ | 32+ caracteres | Firma de la sesión |
| `QR_HMAC_SECRET` | ✔ | 32+ caracteres, distinto del anterior | Firma de los tickets QR |
| `STUDENT_EMAIL_DOMAIN` | | `alumnos.unp.edu.pe` | Dominio de los correos de estudiante |
| `ADMIN_EMAIL` | recomendado | tu correo personal | Cuenta administradora principal; se crea o reactiva al arrancar |
| `BREVO_API_KEY` | producción | clave de Brevo | Envío de correos |
| `MAIL_FROM_EMAIL` | producción | correo verificado en Brevo | Remitente |
| `MAIL_FROM_NAME` | | `BiblioQR · Biblioteca UNP` | Nombre del remitente |
| `POLICY_LOAN_DAYS` … `POLICY_WARN_DAYS` | ✔ | ver [reglas](03-reglas-de-negocio.md) | Reglas de préstamo |
| `SEED_DEMO_PASSWORD` | solo demo | — | Contraseña de los usuarios de `db:seed-history`. No se usa en producción. |

## Producción en Render

El archivo `render.yaml` (Blueprint) define:
- **biblioqr**: servicio web Node (plan gratuito, región Oregón).
- **biblioqr-db**: PostgreSQL gratuito. `DATABASE_URL` se conecta automáticamente.

Flujo:
1. `buildCommand`: `npm ci --include=dev && npm run build`.
2. `startCommand`: `npm run start:render`, que ejecuta en orden:
   1. `scripts/render-migrate.ts` → `prisma migrate deploy` (y reinicia solo un esquema antiguo incompatible).
   2. `scripts/seed-catalog.ts` → añade los títulos iniciales que falten.
   3. `scripts/seed-admin.ts` → crea o reactiva la cuenta de `ADMIN_EMAIL`.
   4. `server/index.ts` → servidor.
3. Cada `git push` a `main` del repositorio `kafe-art/biblioqr` despliega automáticamente.

<!-- diagrama: arranque-render -->

Variables que debes completar a mano en Render (**Environment**): `ADMIN_EMAIL`, `BREVO_API_KEY`, `MAIL_FROM_EMAIL`. `JWT_SECRET` y `QR_HMAC_SECRET` se generan solas.

### Limitaciones del plan gratuito
- El servicio se duerme tras 15 minutos sin uso; la siguiente visita tarda unos 50 s.
- La base de datos gratuita de Render caduca a los 30 días de creada: antes de esa fecha hay que pasar a un plan de pago o migrar los datos.
- No hay acceso directo a la base ni consola: las tareas de datos se hacen con scripts en el arranque.

## Brevo (correo)

1. Crea una cuenta gratuita (300 correos al día).
2. **Senders:** añade y verifica tu correo remitente.
3. **SMTP & API → API Keys:** crea una clave con permiso **restringido** solo al envío de correos transaccionales.
4. **Security → Authorized IPs:** si el bloqueo de IP desconocidas está activo, desactívalo o añade las IP de salida de Render (servicio → *Connect → Outbound*).
5. Copia la clave en `BREVO_API_KEY` y el remitente en `MAIL_FROM_EMAIL`.

Si el correo no llega, los registros de Render muestran la respuesta de Brevo (`Brevo rechazó el envío: …`).

## Primer administrador

1. Define `ADMIN_EMAIL` en Render y despliega.
2. En la aplicación: **Personal → Crear mi cuenta** con ese correo → código → contraseña. Entra directamente como administrador.
3. Desde **Usuarios → Solicitudes** aprueba al resto del personal.
