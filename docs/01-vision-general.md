# 1. Visión general

## Qué es BiblioQR

BiblioQR digitaliza la circulación de la Biblioteca Central de la UNP:

- Los **estudiantes** buscan libros, los agregan a un **carrito de reserva** y reciben un **ticket con código QR** para recogerlos en el mostrador.
- Los **bibliotecarios** preparan las reservas, entregan los libros escaneando el QR, registran préstamos y devoluciones con la pistola lectora y mantienen el catálogo.
- Los **administradores** aprueban el acceso del personal, gestionan usuarios, revisan reportes y la auditoría.

El sistema trabaja **solo con libros físicos**: no hay préstamos digitales ni e-books.

## Roles

| Rol | Cómo entra | Qué puede hacer |
|---|---|---|
| **Estudiante** | Correo institucional `@alumnos.unp.edu.pe`. La primera vez lo confirma con un código y crea su contraseña; después entra con correo y contraseña. | Explorar el catálogo, armar su reserva (hasta 3 libros), ver tickets, renovar préstamos, ver multas y avisos. |
| **Bibliotecario** | Correo personal y contraseña, después de que un administrador apruebe su solicitud. | Inicio del día, prestar y devolver, entregar reservas, preparar reservas, gestionar libros y ejemplares, ubicar libros, cobrar multas, reportar daños o pérdidas. |
| **Administrador** | Correo personal y contraseña. La cuenta principal se define con la variable `ADMIN_EMAIL`. | Aprobar o rechazar solicitudes de personal, asignar roles, bloquear accesos, perdonar multas, gestionar libros, ver reportes y auditoría. |

## Funciones principales

| Área | Función |
|---|---|
| Acceso | Código por correo para confirmar la identidad (enviado con Brevo), contraseñas cifradas, sesión de 12 horas, recuperación de contraseña. |
| Personal | Solicitud de acceso con correo verificado; queda **en revisión** hasta que un administrador la aprueba y asigna el rol. |
| Catálogo | Libros con portada (por ISBN o enlace), salas, estantes, facultades y ejemplares físicos con estado. |
| Reservas | Carrito de reserva, ticket QR firmado, recojo en el mostrador principal, vencimiento automático. |
| Circulación | Préstamo por carnet y código de ejemplar, devolución, entrega de reserva por QR, renovaciones. |
| Multas | Cálculo automático por días de atraso; cobro en mostrador; el administrador puede perdonarlas. |
| Incidencias | Registro de daño, pérdida u otros problemas sobre un préstamo. |
| Reportes | Analítica semanal (préstamos, uso, títulos sin préstamos) con exportación CSV. |
| Auditoría | Registro inmutable de cada acción importante (quién, qué, cuándo, antes y después). |

## Recorrido típico

```mermaid
sequenceDiagram
    actor E as Estudiante
    participant W as BiblioQR
    actor B as Bibliotecario
    E->>W: Agrega libros a «Mi reserva» y confirma
    W-->>E: Ticket con QR (ejemplares apartados)
    W-->>B: La reserva aparece en «Por preparar»
    B->>W: Busca los libros y marca «lista»
    E->>B: Muestra el QR en el mostrador
    B->>W: Escanea el QR (Entregar reserva)
    W-->>E: Préstamo activo con fecha de devolución
    E->>B: Devuelve el libro
    B->>W: Escanea el ejemplar (Recibir devolución)
    W-->>E: Préstamo cerrado; multa si hubo atraso
```
