# 3. Reglas de la biblioteca

Los valores se configuran con variables de entorno `POLICY_*` (ver [instalación](07-instalacion-y-despliegue.md)). Los de esta tabla son los de producción.

| Regla | Valor | Variable |
|---|---|---|
| Días de préstamo | 14 | `POLICY_LOAN_DAYS` |
| Días que suma cada renovación | 7 | `POLICY_RENEWAL_DAYS` |
| Renovaciones máximas por préstamo | 2 | `POLICY_MAX_RENEWALS` |
| Libros a la vez por estudiante (prestados + reservados) | 3 | `POLICY_MAX_LOANS` |
| Horas que se guarda una reserva desde la hora de recojo | 24 | `POLICY_HOLD_HOURS` |
| Multa por día de atraso | S/ 1.50 | `POLICY_FINE_PER_DAY` |
| Aviso "vence pronto" | 3 días antes | `POLICY_WARN_DAYS` |
| Libros por reserva | 3 | constante `MAX_RESERVATION_BOOKS` (`shared/reservations.ts`) |

## Quién puede reservar o llevar libros

Un estudiante **no** puede reservar ni llevar libros si:
- su cuenta está bloqueada (*Quitar acceso*);
- tiene una multa pendiente;
- tiene un préstamo vencido sin devolver;
- con la nueva reserva superaría **3 libros a la vez** (préstamos activos + libros en reservas activas + libros nuevos).

<!-- diagrama: limite-libros -->

Estas reglas se comprueban en pantalla y, de nuevo, en el servidor.

## Ciclo de una reserva

```mermaid
stateDiagram-v2
    [*] --> pending: el estudiante confirma (ejemplares apartados)
    pending --> ready: el bibliotecario la marca «lista»
    pending --> collected: se escanea el QR en el mostrador
    ready --> collected: se escanea el QR en el mostrador
    pending --> cancelled: el estudiante o el bibliotecario cancela
    ready --> cancelled
    pending --> expired: pasan 24 h desde la hora de recojo
    ready --> expired
    collected --> [*]
```

Cada libro de la reserva (`reserva_detalle`) tiene su propio estado: pasa a `collected` al entregarse y a `returned` cuando ese ejemplar se devuelve. Así, una reserva de 3 libros puede devolverse por partes.

- Al confirmar, cada libro reserva un **ejemplar concreto** en buen estado (*Excelente* o *Regular*), que pasa a *Apartado*.
- El **ticket QR** está firmado (HMAC) y solo sirve una vez. El código `RSV-…` impreso es de referencia; para entregar hay que escanear el QR.
- Cuando el bibliotecario la marca *lista*, el estudiante recibe el aviso «Reserva lista» en *Mi casillero*.
- Si la reserva vence o se cancela, los ejemplares vuelven a *En estante* y la reserva aparece como vencida o cancelada en *Mi casillero* (no se envía aviso).
- El recojo es siempre en el **mostrador principal** (la opción de casillero se retiró).

## Préstamos, renovaciones y devoluciones

- Un préstamo nace al **entregar una reserva** o al **prestar en mostrador** (carnet + ejemplar). Vence a los 14 días.
- El estudiante puede **renovar** desde *Mi casillero* si: no está vencido, no superó 2 renovaciones, no tiene deudas y nadie más reservó ese título.
- Al **devolver** tarde se crea automáticamente una **incidencia de mora** y una **multa** = días de atraso × S/ 1.50, y se envía un aviso.

## Multas e incidencias

- Las multas se **cobran en el mostrador** (*Registrar pago*); el administrador puede **perdonarlas**. Ambas acciones quedan en la auditoría.
- Los problemas con un libro prestado (daño, pérdida, otro) se registran como **incidencias** desde *Prestar y devolver → Reportar daño o pérdida*.

## Ejemplares

| Estado físico | ¿Se presta? |
|---|---|
| Excelente | Sí |
| Regular | Sí |
| En reparación (`mantenimiento`) | No |
| Dado de baja (`baja`) | No |

Un libro con historial de préstamos o reservas **no se elimina** (trazabilidad): sus ejemplares se marcan *Dado de baja*.

## Acceso del personal

| Estado de la cuenta (`estado_acceso`) | Significado |
|---|---|
| `aprobado` | Puede entrar con su rol. Es el estado de estudiantes y de cuentas aprobadas. |
| `pendiente` | Creó su cuenta y confirmó su correo; espera la aprobación de un administrador. No obtiene sesión. |
| `rechazado` | Un administrador rechazó la solicitud. Puede volver a solicitar acceso. |

La cuenta indicada en `ADMIN_EMAIL` se crea (o se reactiva) como administrador aprobado en cada arranque.
