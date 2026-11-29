# BiblioQR

Sistema web de la **Biblioteca Central de la Universidad Nacional de Piura** para reservar, prestar y devolver **libros físicos** con códigos QR.

**Producción:** <https://biblioqr-u21x.onrender.com>

- **Estudiantes:** entran con su correo `@alumnos.unp.edu.pe`, arman un carrito de reserva (hasta 3 libros) y recogen con un ticket QR en el mostrador.
- **Bibliotecarios:** preparan reservas, prestan y reciben libros con la pistola lectora y gestionan el catálogo con portadas.
- **Administradores:** aprueban el acceso del personal, gestionan usuarios y multas, y revisan reportes y auditoría.

## Inicio rápido

```bash
npm install
```

```bash
cp .env.example .env
```

```bash
npx prisma migrate deploy
```

```bash
npm run dev
```

Necesita Node.js 22+ y PostgreSQL. Detalles en [Instalación y despliegue](docs/07-instalacion-y-despliegue.md).

## Documentación

Toda la documentación está en [`docs/`](docs/README.md):

1. [Visión general](docs/01-vision-general.md)
2. [Guía de uso](docs/02-guia-de-uso.md)
3. [Reglas de la biblioteca](docs/03-reglas-de-negocio.md)
4. [Arquitectura](docs/04-arquitectura.md)
5. [Base de datos](docs/05-base-de-datos.md)
6. [API](docs/06-api.md)
7. [Instalación y despliegue](docs/07-instalacion-y-despliegue.md)
8. [Pruebas](docs/08-pruebas.md)
9. [Registro de cambios](docs/CHANGELOG.md)

## Tecnologías

React 19 · TypeScript · Vite · Tailwind CSS · Express 5 · Prisma · PostgreSQL · Brevo · Render
