# 5. Base de datos

PostgreSQL gestionado con Prisma. El esquema está en `prisma/schema.prisma` y los cambios se aplican con las migraciones de `prisma/migrations/` (`prisma migrate deploy`).

## Diagrama

```mermaid
erDiagram
    usuarios ||--o{ reservas : "lector"
    usuarios ||--o{ reservas : "bibliotecario (opcional)"
    categorias ||--o{ libros : clasifica
    libros ||--o{ ejemplares : tiene
    reservas ||--|{ reserva_detalle : "1 a 3 libros"
    libros ||--o{ reserva_detalle : ""
    ejemplares ||--o{ reserva_detalle : ""
    reserva_detalle ||--o{ incidencias : ""
    usuarios ||--o{ incidencias : "afectado / registrador"
    incidencias ||--o{ sanciones : ""
    usuarios ||--o{ sanciones : "sancionado / registrador"
    usuarios ||--o{ notificaciones : recibe
    usuarios ||--o{ auditoria : actor
```

`email_codes` no tiene relación con `usuarios`: un código puede existir antes de que la cuenta se cree.

## Tablas

| Tabla | Para qué sirve | Campos destacados |
|---|---|---|
| `usuarios` | Estudiantes y personal | `codigo_usuario` (carnet), `nombres`, `apellidos`, `email` (único), `password_hash` (vacío hasta que crea su contraseña), `rol`, `activo`, **`estado_acceso`**, **`rol_solicitado`**, **`solicitado_en`**, `facultad`, `carrera`, `ip`, `ultimo_acceso` |
| `categorias` | Temas o géneros | `nombre` (único) |
| `libros` | Títulos del catálogo | `isbn` (único), `titulo`, `autor`, `editorial`, `anio_publicacion`, `descripcion`, `portada_path`, `paginas`, `facultades[]`, `demanda`, `ubicacion` (JSON: sala, estante, fila, columna), `formato` (siempre `fisico`) |
| `ejemplares` | Copias físicas | `codigo_inventario` (único), `estado` (en estante, apartado, prestado), `condicion` |
| `reservas` | Cabecera de una reserva o préstamo | `codigo_reserva`, `usuario_id`, `bibliotecario_id`, `estado`, `retiro_programado`, `fecha_expiracion`, `fecha_retiro`, `nonce`, `consumido_en`, `metodo_retiro` (siempre `desk`), `casillero` (histórico) |
| `reserva_detalle` | Cada libro de la reserva; también es el **préstamo** | `posicion` (1–3), `libro_id`, `ejemplar_id`, `estado`, `fecha_limite_devol`, `fecha_devolucion`, `renovaciones` |
| `incidencias` | Mora, daño, pérdida u otro | `tipo`, `descripcion`, `estado`, `evidencias[]`, `registrado_por` |
| `sanciones` | Multas | `monto`, `dias`, `estado`, fechas de inicio, fin y resolución |
| `notificaciones` | Avisos internos para el estudiante | `tipo`, `asunto`, `mensaje`, `estado` |
| `auditoria` | Registro inmutable | `accion`, `entidad`, `entidad_id`, `datos_anteriores`, `datos_nuevos`, `ip_origen`, `actor_rol`, `actor_nombre` |
| `email_codes` | Códigos de 6 dígitos | `email`, `purpose` (`login`, `password`, `register`), `code_hash`, `attempts`, `expires_at` |

## Enumeraciones

| Tipo | Valores |
|---|---|
| `rol_usuario` | `student`, `librarian`, `admin` |
| `estado_acceso` | `aprobado`, `pendiente`, `rechazado` |
| `estado_reserva` | `pending`, `ready`, `collected`, `expired`, `cancelled`, `returned` |
| `estado_ejemplar` | `available`, `reserved`, `loaned` |
| `condicion_ejemplar` | `excelente`, `regular`, `mantenimiento`, `baja` |
| `estado_sancion` | `pending`, `paid`, `waived` |
| `tipo_incidencia` | `mora`, `dano`, `perdida`, `otro` |
| `estado_incidencia` | `abierta`, `resuelta` |
| `tipo_notificacion` | `reserva`, `incidencia`, `sancion` |
| `estado_notificacion` | `pendiente`, `enviada`, `leida` |
| `metodo_retiro` | `desk` (`locker` solo queda en reservas antiguas) |

## Integridad

- Las relaciones con `usuarios` son `RESTRICT`: una cuenta con historial (reservas, multas, auditoría) **no se puede borrar**. Para impedir el acceso se usa *Quitar acceso* (`activo = false`).
- `auditoria` tiene el trigger `audit_immutable_trigger`, que bloquea `UPDATE`, `DELETE` y `TRUNCATE`.
- `reserva_detalle` referencia el par `(ejemplar_id, libro_id)` para garantizar que el ejemplar pertenece al libro.

## Migraciones

| Migración | Cambio |
|---|---|
| `202611220001_biblioteca_v4` | Esquema completo v4 (tablas, enumeraciones, relaciones y trigger de auditoría). |
| `202611280001_acceso_personal` | `estado_acceso`, `rol_solicitado` y `solicitado_en` en `usuarios` para las solicitudes del personal. |
| `202611280002_solo_libros_fisicos` | Cierra préstamos de e-book activos y pasa todos los libros a formato físico. |

Para crear una migración nueva en desarrollo: `npx prisma migrate dev --name descripcion_corta` (requiere PostgreSQL local). En Render se aplican solas al arrancar.
