# 2. Guía de uso

Dirección: <https://biblioqr-u21x.onrender.com>. En la pantalla de inicio hay dos pestañas: **Estudiante** y **Personal**.

> En el plan gratuito de Render, la primera visita después de un rato sin uso puede tardar unos 50 segundos mientras el servidor despierta.

---

## 2.1 Estudiantes

<!-- diagrama: acceso-estudiante -->

### Primera vez (activar la cuenta)
1. Pestaña **Estudiante** → escribe tu correo `@alumnos.unp.edu.pe` → **Continuar**. Si escribes `usuario@`, aparece una sugerencia para completar el dominio con un toque.
2. Llega un **código de 6 dígitos** a tu correo (revisa Spam o Promociones). Escríbelo o pégalo; se comprueba solo.
3. **Crea tu contraseña** (mínimo 8 caracteres) y repítela → **Crear cuenta e ingresar**.

### Las siguientes veces
Correo → **Continuar** → contraseña → **Ingresar**. Si la olvidaste: **¿Olvidaste tu contraseña?** → código → contraseña nueva.

### Reservar libros (carrito)
1. En **Descubrir**, busca por título, autor o ISBN, filtra por facultad u ordena por novedades.
2. Pulsa **Ver detalles** en un libro: verás portada, descripción, ubicación y disponibilidad.
3. Pulsa **Agregar a mi reserva**. Puedes volver al catálogo (**Seguir buscando libros**) y agregar más. Los libros elegidos muestran la etiqueta *En tu reserva*.
4. Abre el botón flotante **Mi reserva (n)** (abajo a la derecha). Ahí puedes quitar libros y elegir **día y hora de recojo**. El recojo siempre es en el **mostrador principal**.
5. **Confirmar reserva** → aparece tu **ticket con QR**. También queda en **Mi casillero**.

Límites: máximo **3 libros por reserva** y **3 libros a la vez** sumando los que ya tienes prestados y reservados (ver [reglas](03-reglas-de-negocio.md)). El carrito se guarda en tu dispositivo.

### Mi casillero
- **Mis préstamos:** libros en tu poder, fecha de vencimiento y botón **Renovar**.
- **Mis reservas:** tus tickets QR, con el selector **Ordenar** (más recientes por defecto, más antiguas u hora de recojo) y la opción **Cancelar reserva**.
- **Multas**, **Avisos**, **Incidencias** y **Por leer** (libros guardados con ♥).

---

## 2.2 Personal: crear la cuenta

<!-- diagrama: acceso-personal -->

1. Pestaña **Personal** → **Crear mi cuenta**.
2. Escribe tu nombre completo, tu **correo personal** (no el de estudiante) y la labor que cumplirás (Bibliotecario o Administrador; es una sugerencia).
3. Confirma el código que llega al correo y crea tu contraseña.
4. Resultado:
   - Si un administrador ya te había autorizado (por ejemplo, la cuenta de `ADMIN_EMAIL`), **entras directamente**.
   - Si no, ves **"Solicitud en revisión"**. El administrador recibe un correo; cuando apruebe, tú recibes otro. Desde entonces entras con tu correo y contraseña.

Si intentas entrar mientras sigue en revisión, vuelves a ver el estado de tu solicitud; no hace falta registrarse de nuevo.

---

## 2.3 Bibliotecario

Menú: **Inicio · Prestar y devolver · Reservas · Libros · Dónde está cada libro**. Atajos: `F1` prestar, `F2` devolver, `F3` entregar reserva, `Alt+1…5` para cambiar de sección, `Ctrl+K` buscador.

### Inicio
Saludo, tres botones grandes para atender en el mostrador, contadores (reservas por preparar, esperando al estudiante, vencen pronto, atrasados) y listas con portada de **atrasados**, **por vencer** y **multas por cobrar** (botón **Registrar pago**).

### Prestar y devolver
Elige la operación con las tarjetas:

| Operación | Pasos |
|---|---|
| **Prestar libro** (F1) | 1) Escanea o escribe el carnet del estudiante y pulsa Enter. Verás su nombre y si puede llevar libros. 2) Escanea el código del ejemplar. |
| **Recibir devolución** (F2) | Escanea el código del ejemplar. Si llegó tarde, se calcula la multa automáticamente. |
| **Entregar reserva** (F3) | Escanea el QR del ticket que muestra el estudiante. Se entregan todos los libros de la reserva. |

El resultado aparece a la derecha con la **portada** del libro para confirmar que es el correcto, y permite **Imprimir recibo** o **Registrar pago** de una multa. Más abajo: **Multas por cobrar** y **Reportar daño o pérdida** (eliges el préstamo por su portada, el tipo de problema y una descripción).

### Reservas
Tres columnas: **1 · Por preparar** → busca el libro y pulsa **Ya la preparé · marcar lista**; **2 · Listas, esperando al estudiante**; **3 · Terminadas**. Selector **Ordenar** (más recientes por defecto), buscador por estudiante o código, y botón **¿Dónde está?** que abre el mapa del libro.

### Libros
Cuadrícula de portadas con buscador y filtros (*Todos*, *Con ejemplares libres*, *Agotados*).
- **Añadir libro:** título, autor, ISBN, tema, año, páginas, sala, número de ejemplares, facultades y resumen. La portada aparece sola al escribir un ISBN conocido; si no, pega el enlace de una imagen.
- **Editar:** clic en la portada.
- **Ejemplares:** lista de copias con su estado (*En estante*, *Prestado*, *Apartado para una reserva*) y su **estado físico** (*Excelente*, *Regular*, *En reparación*, *Dado de baja*). Botón **Añadir otro ejemplar**.
- **Eliminar:** solo si el libro nunca se prestó ni reservó; si tiene historial, márcalo *Dado de baja*.
- **Varios a la vez:** descarga la plantilla CSV, llénala y súbela.

### Dónde está cada libro
Busca un título o elige una sala; cada cuadro del estante muestra los libros que contiene con su portada y disponibilidad.

---

## 2.4 Administrador

Menú: **Analítica · Usuarios · Libros · Auditoría**.

### Usuarios y accesos
- Contadores: **Solicitudes**, **Personal**, **Estudiantes**, **Sin acceso**.
- **Solicitudes:** elige el rol (Bibliotecario o Administrador) y pulsa **Aprobar como…**, o **Rechazar**. La persona recibe un correo con la decisión.
- **Personal / Estudiantes:** buscador, filtro (*Todos*, *Con acceso*, *Bloqueados*) y acciones con confirmación:
  - **Hacer administrador / Hacer bibliotecario** (solo personal; el rol de estudiante no se asigna).
  - **Nueva contraseña:** invalida la contraseña actual; la persona crea otra con un código.
  - **Quitar acceso / Devolver acceso.**
- **Multas por cobrar:** **Perdonar multa** si hubo un error o justificación.

### Analítica
Reporte semanal: préstamos, devoluciones, uso de ejemplares por tema, títulos sin préstamos y exportación CSV.

### Auditoría
Historial inmutable de acciones (inicio de sesión, préstamos, cambios de catálogo, accesos…), con los datos antes y después.
