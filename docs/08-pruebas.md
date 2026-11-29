# 8. Pruebas

Las pruebas son de **integración**: arrancan el servidor real contra una base PostgreSQL de pruebas y hacen peticiones HTTP. Usan el ejecutor nativo `node:test` a través de `tsx`.

## Cómo ejecutarlas

1. Ten un PostgreSQL disponible y define `TEST_DATABASE_URL` en `.env`. Cada suite crea un esquema temporal `biblioqr_test_…` y lo borra al terminar; **nunca** se usa la base de la aplicación.
2. Ejecuta:

```bash
npm test
```

Para revisar solo tipos y compilación (sin base de datos):

```bash
npm run build
```

## Qué cubren

| Archivo | Casos |
|---|---|
| `tests/library.test.ts` | Firma y manipulación del QR; reserva, ticket falsificado y doble escaneo simultáneo (solo una entrega); auditoría inmutable; reserva vencida (410, libera el ejemplar, no se cancela una ajena); el login no revela si una cuenta existe y el estudiante no ve datos ajenos; **estudiante: código solo la primera vez y luego contraseña**; **personal: solicitud pendiente hasta la aprobación, roles solo de personal y activación directa de una cuenta ya autorizada**; mostrador (préstamo, incidencia, sanción pagada y aviso leído); ausencia de préstamos digitales. |
| `tests/reports.test.ts` | Permisos del reporte semanal (sin sesión 401, estudiante y bibliotecario 403) y exactitud de los indicadores para el administrador. |
| `tests/db-push-startup.test.ts` | Que el arranque instale la posición de los detalles y el trigger de auditoría. |
| `tests/deploy.test.ts` | Que `npm run start:render` migre, cargue el catálogo y cree el administrador, y que se pueda repetir sin duplicar datos, partiendo de bases en distintos estados (vacía y versiones anteriores). |

## Estado actual

- `npm run build` (tipos y compilación) se ejecuta antes de cada despliegue y pasa.
- Las pruebas de integración se actualizaron con los cambios de noviembre de 2026, pero en el equipo de desarrollo actual **no hay PostgreSQL**, así que esos cambios **no se han verificado con `npm test`**. Para ejecutarlas hace falta una base de pruebas (local o en la nube).
- Después de cada despliegue se comprueban en producción las respuestas públicas de la API (acceso, validación de dominio y estado del servidor).
