# Documentación de BiblioQR

BiblioQR es el sistema web de la **Biblioteca Central de la Universidad Nacional de Piura (UNP)** para reservar, prestar y devolver **libros físicos** con códigos QR.

En producción: <https://biblioqr-u21x.onrender.com>

## Índice

| # | Documento | Para quién | Qué contiene |
|---|---|---|---|
| 1 | [Visión general](01-vision-general.md) | Todos | Qué es BiblioQR, roles y funciones principales |
| 2 | [Guía de uso](02-guia-de-uso.md) | Estudiantes, bibliotecarios y administradores | Paso a paso de cada pantalla |
| 3 | [Reglas de la biblioteca](03-reglas-de-negocio.md) | Administración y desarrollo | Límites, plazos, multas y estados de reserva |
| 4 | [Arquitectura](04-arquitectura.md) | Desarrollo | Tecnologías, carpetas, seguridad y flujo de datos |
| 5 | [Base de datos](05-base-de-datos.md) | Desarrollo | Tablas, relaciones, enumeraciones y migraciones |
| 6 | [API](06-api.md) | Desarrollo | Todas las rutas HTTP, permisos y respuestas |
| 7 | [Instalación y despliegue](07-instalacion-y-despliegue.md) | Desarrollo y operación | Entorno local, variables, Render y Brevo |
| 8 | [Pruebas](08-pruebas.md) | Desarrollo | Cómo ejecutar y qué cubren las pruebas |
| — | [Registro de cambios](CHANGELOG.md) | Todos | Qué cambió y cuándo |

Documentos de diseño anteriores (se conservan como referencia histórica):

- [DIAGRAMA-V4.md](DIAGRAMA-V4.md): comparación del diagrama de base de datos v3 con el modelo v4.
- [DISENO-BIBLIOTECARIO.md](DISENO-BIBLIOTECARIO.md): principios visuales del área del bibliotecario.

> **Mantenimiento:** cada cambio de funcionalidad, ruta, variable de entorno, tabla o despliegue debe actualizar el documento correspondiente y el [registro de cambios](CHANGELOG.md) en el mismo commit.
