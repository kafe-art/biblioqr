"""Genera docs/BiblioQR-Documentacion.pdf a partir de los documentos de docs/.

Uso:  python scripts/docs-pdf.py   (o  npm run docs:pdf)

Necesita Python 3.10+, PyMuPDF (pip install pymupdf) y Google Chrome o Microsoft Edge
(se usa en modo headless para imprimir el HTML). La fuente es Inter, tomada de
node_modules (npm install).

Los textos salen de los .md; los diagramas son SVG dibujados aquí. Los bloques
```mermaid se sustituyen por su diagrama y los comentarios
<!-- diagrama: nombre --> de los .md indican dónde insertar los demás.
Los números de la página «De un vistazo» repiten las reglas de
docs/03-reglas-de-negocio.md: si cambian allí, cámbialos también aquí.
"""
from __future__ import annotations

import datetime as dt
import html
import os
import pathlib
import random
import re
import shutil
import subprocess
import sys
import tempfile
import unicodedata

ROOT = pathlib.Path(__file__).resolve().parents[1]
DOCS = ROOT / 'docs'
OUT = DOCS / 'BiblioQR-Documentacion.pdf'
FONTS = ROOT / 'node_modules' / '@fontsource-variable' / 'inter' / 'files'

CHAPTERS = [
    # archivo, audiencia, entradilla
    ('01-vision-general.md', 'Todos', 'Qué es BiblioQR, quién lo usa y cómo viaja una reserva de principio a fin.'),
    ('02-guia-de-uso.md', 'Estudiantes, bibliotecarios y administradores', 'Paso a paso de cada pantalla, rol por rol.'),
    ('03-reglas-de-negocio.md', 'Administración y desarrollo', 'Límites, plazos, multas y estados por los que pasa una reserva.'),
    ('04-arquitectura.md', 'Desarrollo', 'Tecnologías, organización del código, permisos y seguridad.'),
    ('05-base-de-datos.md', 'Desarrollo', 'Tablas, relaciones, valores posibles y migraciones.'),
    ('06-api.md', 'Desarrollo', 'Todas las rutas HTTP con su permiso, cuerpo y respuesta.'),
    ('07-instalacion-y-despliegue.md', 'Desarrollo y operación', 'Entorno local, variables de entorno, Render y Brevo.'),
    ('08-pruebas.md', 'Desarrollo', 'Cómo se ejecutan las pruebas, qué cubren y en qué estado están.'),
]
APPENDIX = ('CHANGELOG.md', 'Todos', 'Qué cambió y cuándo, con el commit de cada cambio.')

MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto',
          'septiembre', 'octubre', 'noviembre', 'diciembre']

# ───────────────────────────── colores ─────────────────────────────
INK = '#0f172a'; MUTED = '#56657c'; LINE = '#cbd5e1'; SOFT = '#f1f5f9'
IND = '#4f46e5'; IND50 = '#eef2ff'; IND100 = '#e0e7ff'; IND200 = '#c7d2fe'
OK = '#047857'; OK50 = '#ecfdf5'
WARN = '#b45309'; WARN50 = '#fffbeb'
BAD = '#be123c'; BAD50 = '#fff1f2'
TEAL = '#0f766e'; TEAL50 = '#f0fdfa'


def esc(s: str) -> str:
    return html.escape(s, quote=True)


MARKS: list[str] = []  # ids en el orden de sus marcadores @@n@@


def mark(hid: str) -> str:
    MARKS.append(hid)
    return f'<span class="mk">@@{len(MARKS) - 1}@@</span>'


def slug(s: str) -> str:
    s = unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode()
    s = re.sub(r'[^a-zA-Z0-9]+', '-', s).strip('-').lower()
    return s or 'x'


# ───────────────────────────── SVG ─────────────────────────────
def T(x, y, s, size=11, fill=INK, anchor='start', weight=400, mono=False):
    """Texto centrado verticalmente en y; admite varias líneas con \n."""
    fam = ' font-family="Cascadia Mono, Consolas, monospace"' if mono else ''
    attrs = (f'font-size="{size}" fill="{fill}" text-anchor="{anchor}" font-weight="{weight}"'
             f' dominant-baseline="central"{fam}')
    lines = s.split('\n')
    if len(lines) == 1:
        return f'<text x="{x}" y="{y}" {attrs}>{esc(s)}</text>'
    lh = size * 1.3
    y0 = y - (len(lines) - 1) * lh / 2
    spans = ''.join(f'<tspan x="{x}" y="{y0 + i * lh:.1f}">{esc(t)}</tspan>' for i, t in enumerate(lines))
    return f'<text {attrs}>{spans}</text>'


def R(x, y, w, h, fill='#fff', stroke=LINE, rx=10, dash=False, sw=1.2):
    d = ' stroke-dasharray="5 4"' if dash else ''
    return (f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" fill="{fill}"'
            f' stroke="{stroke}" stroke-width="{sw}"{d}/>')


ARROW_COLORS = {'k': MUTED, 'i': IND, 'g': OK, 'w': WARN, 'r': BAD, 't': TEAL, 'n': INK}


def defs(pid):
    out = []
    for k, col in ARROW_COLORS.items():
        out.append(f'<marker id="{pid}-{k}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7"'
                   f' markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="{col}"/></marker>')
    return '<defs>' + ''.join(out) + '</defs>'


def A(d, pid, c='k', dash=False, both=False, head=True, sw=1.5):
    """Flecha sobre un path SVG (d)."""
    col = ARROW_COLORS[c]
    da = ' stroke-dasharray="5 4"' if dash else ''
    me = f' marker-end="url(#{pid}-{c})"' if head else ''
    ms = f' marker-start="url(#{pid}-{c})"' if both else ''
    return f'<path d="{d}" fill="none" stroke="{col}" stroke-width="{sw}"{da}{me}{ms}/>'


def svg(w, h, pid, label, body):
    return (f'<svg viewBox="0 0 {w} {h}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="{esc(label)}"'
            f' font-family="Inter Variable, Inter, Segoe UI, sans-serif">{defs(pid)}{"".join(body)}</svg>')


def card(x, y, w, h, title, sub='', col=INK, fill='#fff', dash=False, title_size=11.5):
    b = [R(x, y, w, h, fill, col, rx=12, dash=dash, sw=1.5)]
    cx = x + w / 2
    if sub:
        b.append(T(cx, y + h / 2 - 8, title, title_size, col, 'middle', 700))
        b.append(T(cx, y + h / 2 + 9, sub, 9.5, MUTED, 'middle'))
    else:
        b.append(T(cx, y + h / 2, title, title_size, col, 'middle', 700))
    return ''.join(b)


def label_bg(x, y, s, size=10, fill='#fff', col=INK, weight=500):
    w = len(s) * size * 0.54 + 10
    return R(x - w / 2, y - size * 0.75, w, size * 1.5, fill, 'none', rx=4) + T(x, y, s, size, col, 'middle', weight)


def d_recorrido():
    pid = 'seq'; W, H = 760, 482
    lanes = {'E': (95, 'Estudiante', IND, IND50), 'W': (380, 'BiblioQR', INK, SOFT),
             'B': (665, 'Bibliotecario', TEAL, TEAL50)}
    steps = [
        ('E', 'W', 'Agrega libros a «Mi reserva» y confirma', False),
        ('W', 'E', 'Recibe su ticket con QR (ejemplares apartados)', True),
        ('W', 'B', 'La reserva aparece en «Por preparar»', True),
        ('B', 'W', 'Busca los libros y la marca «lista»', False),
        ('E', 'B', 'Muestra el QR en el mostrador', False),
        ('B', 'W', 'Escanea el QR (Entregar reserva)', False),
        ('W', 'E', 'Préstamo activo con fecha de devolución', True),
        ('E', 'B', 'Devuelve el libro', False),
        ('B', 'W', 'Escanea el ejemplar (Recibir devolución)', False),
        ('W', 'E', 'Préstamo cerrado; multa si hubo atraso', True),
    ]
    phases = [('RESERVAR', 0, 2), ('PREPARAR', 3, 3), ('ENTREGAR', 4, 6), ('DEVOLVER', 7, 9)]
    y0, dy = 104, 37
    b = []
    band_of = {}
    for i, (name, a, z) in enumerate(phases):
        top, bot = y0 + a * dy - 24, y0 + z * dy + 13
        fill = '#f8fafc' if i % 2 == 0 else '#ffffff'
        for s in range(a, z + 1):
            band_of[s] = fill
        b.append(R(6, top, W - 12, bot - top, fill, 'none', rx=8))
        b.append(T(14, top + 10, name, 8, MUTED, weight=700))
    for k, (x, name, col, fill) in lanes.items():
        b.append(f'<line x1="{x}" y1="58" x2="{x}" y2="{H - 8}" stroke="{LINE}" stroke-width="1.4" stroke-dasharray="4 4"/>')
        b.append(R(x - 72, 16, 144, 38, fill, col, rx=19, sw=1.6))
        b.append(T(x, 35, name, 12.5, col, 'middle', 700))
    for i, (f, t, text, resp) in enumerate(steps):
        y = y0 + i * dy
        xf, xt = lanes[f][0], lanes[t][0]
        c = 'k' if resp else ('i' if f == 'E' else 't')
        sgn = 1 if xt > xf else -1
        b.append(A(f'M{xf + sgn * 12} {y} L{xt - sgn * 3} {y}', pid, c, dash=resp))
        b.append(label_bg((xf + xt) / 2, y - 11, text, 10, band_of[i], INK if not resp else MUTED))
        col = ARROW_COLORS[c] if not resp else MUTED
        b.append(f'<circle cx="{xf}" cy="{y}" r="9" fill="{col}"/>')
        b.append(T(xf, y + 0.5, str(i + 1), 9, '#fff', 'middle', 700))
    return svg(W, H, pid, 'Recorrido de una reserva', b)


def d_estados():
    pid = 'st'; W, H = 760, 300
    b = [R(40, 40, 425, 94, IND50, IND200, rx=14, dash=True),
         T(52, 125, 'ACTIVA · los ejemplares quedan apartados', 8.5, IND, weight=700)]

    def node(x, y, title, code, col, fill):
        return (R(x, y, 130, 52, fill, col, rx=12, sw=1.6) + T(x + 65, y + 19, title, 12.5, col, 'middle', 700)
                + T(x + 65, y + 36, code, 9, MUTED, 'middle', mono=True))

    b.append('<circle cx="16" cy="90" r="7" fill="#0f172a"/>')
    b.append(A('M24 90 L68 90', pid, 'n'))
    b += [node(70, 64, 'Pendiente', 'pending', IND, '#fff'), node(315, 64, 'Lista', 'ready', IND, '#fff'),
          node(580, 64, 'Entregada', 'collected', OK, OK50), node(95, 218, 'Cancelada', 'cancelled', BAD, BAD50),
          node(295, 218, 'Vencida', 'expired', WARN, WARN50),
          node(580, 218, 'Devuelta', 'returned · por libro', OK, '#fff')]
    b.append(A('M202 90 L313 90', pid, 'i'))
    b.append(T(257, 79, 'se marca «lista»', 9.5, IND, 'middle', 600))
    b.append(A('M447 90 L578 90', pid, 'g'))
    b.append(T(512, 79, 'se escanea el QR', 9.5, OK, 'middle', 600))
    b.append(A('M135 64 C135 6 645 6 645 62', pid, 'g'))
    b.append(label_bg(390, 21, 'también se puede entregar sin marcarla «lista»', 9.5, '#fff', OK, 600))
    b.append(A('M160 136 L160 216', pid, 'r'))
    b.append(T(168, 176, 'se cancela\n(estudiante o\nbibliotecario)', 9.5, BAD, weight=600))
    b.append(A('M360 136 L360 216', pid, 'w'))
    b.append(T(368, 176, 'pasan 24 h desde\nla hora de recojo', 9.5, WARN, weight=600))
    b.append(A('M645 118 L645 216', pid, 'g', dash=True))
    b.append(T(653, 167, 'al devolver\ncada libro', 9.5, OK, weight=600))
    b.append(T(260, 286, 'En ambos casos los ejemplares vuelven a «En estante».', 9.5, MUTED, 'middle'))
    return svg(W, H, pid, 'Estados de una reserva', b)


def d_modelo():
    pid = 'er'; W, H = 760, 476
    X = [8, 204, 400, 596]; w = 150
    b = []

    def table(x, y, name, fields, col=INK, fill='#fff', head=SOFT, dash=False, width=w, h=None, note=None, note_col=MUTED):
        h = h or 30 + 15 * len(fields) + (16 if note else 0) + 8
        out = [R(x, y, width, h, fill, col, rx=10, dash=dash, sw=1.4),
               f'<path d="M{x + 1} {y + 26} L{x + width - 1} {y + 26}" stroke="{col}" stroke-opacity="0.35"/>',
               f'<rect x="{x + 1}" y="{y + 1}" width="{width - 2}" height="25" rx="9" fill="{head}"/>',
               T(x + 10, y + 13.5, name, 10.5, col, weight=700, mono=True)]
        for i, f in enumerate(fields):
            out.append(T(x + 10, y + 39 + i * 15, f, 9.2, INK))
        if note:
            out.append(T(x + 10, y + 39 + len(fields) * 15 + 2, note, 8.8, note_col, weight=600))
        return ''.join(out)

    # fila 1
    b.append(table(X[0], 10, 'categorias', ['nombre (único)'], h=96))
    b.append(table(X[1], 10, 'libros', ['isbn · titulo · autor', 'ubicacion (sala, estante…)', 'facultades[] · demanda'], h=96))
    b.append(table(X[2], 10, 'ejemplares', ['codigo_inventario', 'estado · condicion'], h=96))
    b.append(table(X[3], 10, 'email_codes', ['email · purpose', 'code_hash · expires_at'], col=MUTED, dash=True, h=96,
                   note='sin relación con usuarios'))
    # fila 2
    b.append(table(X[0], 168, 'reservas', ['codigo_reserva · estado', 'retiro_programado', 'nonce (ticket QR)'], h=104))
    b.append(table(X[1], 168, 'reserva_detalle', ['posicion (1–3) · estado', 'ejemplar_id · libro_id', 'fecha_limite_devol'],
                   col=IND, head=IND50, h=104, note='= el préstamo', note_col=IND))
    b.append(table(X[2], 168, 'incidencias', ['tipo: mora, daño, pérdida', 'estado · descripcion'], h=104))
    b.append(table(X[3], 168, 'sanciones', ['monto · dias', 'estado: pendiente, pagada', 'o perdonada'], h=104))
    # fila 3
    b.append(table(X[0], 334, 'usuarios', ['codigo_usuario · email · rol', 'estado_acceso · activo', 'password_hash (bcrypt)'],
                   col=IND, head=IND50, width=346, h=100))
    b.append(table(X[2], 334, 'notificaciones', ['tipo · asunto', 'estado (pendiente, leida)'], h=100))
    b.append(table(X[3], 334, 'auditoria', ['accion · entidad', 'datos_anteriores / nuevos'], col=BAD, head=BAD50, h=100,
                   note='inmutable (trigger)', note_col=BAD))

    def rel(d, lx, ly, text, anchor='middle'):
        return (f'<path d="{d}" fill="none" stroke="{MUTED}" stroke-width="1.4"/>'
                + (label_bg(lx, ly, text, 8.8, '#fff', MUTED, 600) if anchor == 'middle'
                   else T(lx, ly, text, 8.8, MUTED, anchor, 600)))

    b.append(rel('M158 58 L204 58', 181, 46, '1 : N'))
    b.append(rel('M354 58 L400 58', 377, 46, '1 : N'))
    b.append(rel('M279 106 L279 168', 279, 137, '1 : N'))
    b.append(rel('M445 106 L330 168', 395, 137, '1 : N'))
    b.append(rel('M158 220 L204 220', 181, 208, '1 : 1–3'))
    b.append(rel('M354 220 L400 220', 377, 208, '1 : N'))
    b.append(rel('M550 220 L596 220', 573, 208, '1 : N'))
    b.append(rel('M83 334 L83 272', 91, 303, 'lector · bibliotecario', 'start'))
    b.append(rel('M300 334 L300 303 L671 303 L671 272 M475 303 L475 272', 560, 316, 'afectado · sancionado · registrador'))
    b.append(rel('M354 384 L400 384', 377, 372, 'recibe'))
    b.append(rel('M180 434 L180 456 L671 456 L671 434', 420, 456, 'actor de cada acción'))
    return svg(W, H, pid, 'Modelo de datos', b)


def d_arquitectura():
    pid = 'ar'; W, H = 760, 290
    b = [R(8, 50, 200, 200, IND50, IND, rx=14, sw=1.6),
         T(108, 74, 'Navegador', 13, IND, 'middle', 700),
         T(108, 93, 'Aplicación React 19 · Vite', 9.5, MUTED, 'middle'),
         T(24, 140, '• Estudiantes y personal\n• Sesión: cookie HttpOnly (12 h)\n• Carrito y orden de listas:\n   localStorage del dispositivo', 9.5, INK),
         R(268, 12, 240, 266, '#f8fafc', MUTED, rx=14, dash=True),
         T(388, 30, 'Render · servicio web «biblioqr»', 10, MUTED, 'middle', 700),
         R(288, 48, 200, 112, '#fff', INK, rx=12, sw=1.5),
         T(388, 68, 'API Express 5 · /api/*', 11.5, INK, 'middle', 700),
         T(300, 112, '• Validación con Zod\n• Permisos por rol y sesión JWT\n• Helmet y límites de intentos\n• Cierra reservas vencidas (20 s)', 9.3, INK),
         R(288, 176, 200, 82, '#fff', INK, rx=12, sw=1.5),
         T(388, 202, 'Interfaz compilada · dist/', 11.5, INK, 'middle', 700),
         T(388, 224, 'HTML, JS y CSS de la aplicación', 9.5, MUTED, 'middle'),
         R(568, 40, 184, 104, TEAL50, TEAL, rx=12, sw=1.5),
         T(660, 64, 'PostgreSQL (Render)', 11.5, TEAL, 'middle', 700),
         T(580, 104, '• Prisma 6 y migraciones\n• Auditoría protegida\n   con trigger', 9.3, INK),
         R(568, 172, 184, 82, WARN50, WARN, rx=12, sw=1.5),
         T(660, 196, 'Brevo · API HTTP', 11.5, WARN, 'middle', 700),
         T(660, 220, 'códigos y avisos por correo', 9.5, MUTED, 'middle'),
         T(660, 270, '→ bandeja del usuario', 9.5, MUTED, 'middle'),
         A('M211 104 L285 104', pid, 'n', both=True),
         T(248, 92, 'JSON', 9, INK, 'middle', 600),
         A('M286 216 L211 216', pid, 'n'),
         T(248, 204, 'carga', 9, INK, 'middle', 600),
         A('M491 92 L565 92', pid, 't', both=True),
         T(528, 80, 'Prisma', 9, TEAL, 'middle', 600),
         A('M491 140 L565 196', pid, 'w'),
         T(536, 156, 'HTTPS', 9, WARN, 'middle', 600)]
    return svg(W, H, pid, 'Arquitectura', b)


def diamond(cx, cy, hw, hh, text, col=INK):
    pts = f'{cx - hw},{cy} {cx},{cy - hh} {cx + hw},{cy} {cx},{cy + hh}'
    return f'<polygon points="{pts}" fill="#fff" stroke="{col}" stroke-width="1.5"/>' + T(cx, cy, text, 10, col, 'middle', 700)


def d_acceso_estudiante():
    pid = 'ae'; W, H = 760, 200
    b = [card(8, 76, 142, 48, 'Escribe su correo', '@alumnos.unp.edu.pe', IND, IND50),
         A('M152 100 L174 100', pid, 'n'),
         diamond(238, 100, 62, 40, '¿Ya tiene\ncontraseña?'),
         A('M238 60 L238 36 L328 36', pid, 'g'), T(252, 26, 'Sí', 10, OK, weight=700),
         card(330, 12, 142, 48, 'Su contraseña', 'las siguientes veces'),
         A('M474 36 L685 36 L685 74', pid, 'g'),
         A('M238 140 L238 164 L318 164', pid, 'i'), T(252, 176, 'No', 10, IND, weight=700),
         card(320, 140, 142, 48, 'Código de 6 dígitos', 'solo la primera vez'),
         A('M464 164 L478 164', pid, 'n'),
         card(480, 140, 130, 48, 'Crea su contraseña', 'mínimo 8 caracteres'),
         A('M612 164 L685 164 L685 126', pid, 'g'),
         card(620, 76, 130, 48, 'Entra', 'a BiblioQR', OK, OK50, title_size=12.5)]
    return svg(W, H, pid, 'Acceso del estudiante', b)


def d_acceso_personal():
    pid = 'ap'; W, H = 760, 214
    b = [card(8, 20, 140, 52, 'Crear mi cuenta', 'nombre, correo, labor', IND, IND50),
         A('M150 46 L170 46', pid, 'n'),
         card(172, 20, 130, 52, 'Código por correo', 'confirma el correo'),
         A('M304 46 L324 46', pid, 'n'),
         card(326, 20, 130, 52, 'Crea su contraseña', 'mínimo 8 caracteres'),
         A('M458 46 L476 46', pid, 'n'),
         diamond(548, 46, 70, 38, '¿Ya estaba\nautorizado?'),
         A('M618 46 L650 46', pid, 'g'), T(634, 34, 'Sí', 10, OK, 'middle', 700),
         card(652, 20, 100, 52, 'Entra', 'con su rol', OK, OK50, title_size=12.5),
         A('M548 84 L548 148', pid, 'w'), T(540, 116, 'No', 10, WARN, 'end', 700),
         card(478, 150, 140, 52, 'Solicitud en revisión', 'estado: pendiente', WARN, WARN50),
         A('M620 176 L650 176', pid, 'n'),
         card(652, 150, 100, 52, 'El admin aprueba', 'y asigna el rol', IND, IND50, title_size=10.5),
         A('M702 148 L702 74', pid, 'g'), T(696, 111, 'correo de\naprobación', 8.8, OK, 'end', 600),
         T(8, 150, '• Si intenta entrar mientras sigue en revisión, ve el estado de su solicitud.', 9.5, MUTED),
         T(8, 172, '• Si la rechazan, recibe un correo y puede volver a solicitar acceso.', 9.5, MUTED),
         T(8, 194, '• La cuenta de ADMIN_EMAIL ya está autorizada: entra directamente.', 9.5, MUTED)]
    return svg(W, H, pid, 'Alta del personal', b)


def d_arranque():
    pid = 'rd'; W, H = 760, 104
    steps = [('git push', 'rama main'), ('Compilar', 'npm ci · build'), ('Migraciones', 'prisma migrate'),
             ('Catálogo', 'seed-catalog.ts'), ('Administrador', 'seed-admin.ts'), ('En línea', 'server/index.ts')]
    w, gap = 112, 16
    b = []
    for i, (t, s) in enumerate(steps):
        x = 4 + i * (w + gap)
        last = i == len(steps) - 1
        col, fill = (OK, OK50) if last else ((IND, IND50) if i == 0 else (INK, '#fff'))
        b.append(R(x, 20, w, 64, fill, col, rx=12, sw=1.5))
        b.append(f'<circle cx="{x + w / 2}" cy="20" r="10" fill="{col}"/>')
        b.append(T(x + w / 2, 20.5, str(i + 1), 9.5, '#fff', 'middle', 700))
        b.append(T(x + w / 2, 47, t, 11.5, col, 'middle', 700))
        b.append(T(x + w / 2, 66, s, 8.6, MUTED, 'middle', mono=True))
        if not last:
            b.append(A(f'M{x + w + 2} 52 L{x + w + gap - 2} 52', pid, 'k'))
    return svg(W, H, pid, 'Despliegue en Render', b)


def d_limite():
    pid = 'lb'; W, H = 760, 128
    b = [T(8, 12, 'Cupo de cada estudiante', 10.5, INK, weight=700)]
    slots = [('Prestado', 'ya en su poder', IND, IND, '#fff'), ('Reservado', 'en una reserva activa', IND, IND100, IND),
             ('Nuevo', 'en el carrito', OK, OK50, OK)]
    for i, (t, s, col, fill, tc) in enumerate(slots):
        x = 8 + i * 128
        b.append(R(x, 30, 116, 78, fill, col, rx=12, dash=(i == 2), sw=1.6))
        b.append(f'<rect x="{x + 47}" y="40" width="22" height="28" rx="3" fill="none" stroke="{tc}" stroke-width="1.6"/>')
        b.append(f'<path d="M{x + 52} 40 L{x + 52} 68" stroke="{tc}" stroke-width="1.6"/>')
        b.append(T(x + 58, 82, t, 11.5, tc, 'middle', 700))
        b.append(T(x + 58, 97, s, 8.8, tc if i == 0 else MUTED, 'middle'))
        if i < 2:
            b.append(T(x + 122, 69, '+', 13, MUTED, 'middle', 700))
    b += [T(408, 48, 'prestados + reservados + nuevos ≤ 3', 14, INK, weight=700),
          T(408, 80, 'Si el cupo está lleno, primero debe devolver un libro.\nAdemás, cada reserva lleva como máximo 3 libros.', 10, MUTED),
          T(408, 108, 'Se comprueba en la pantalla y otra vez en el servidor.', 10, MUTED)]
    return svg(W, H, pid, 'Límite de libros', b)


DIAGRAMS = {
    'recorrido': (d_recorrido, 'Recorrido de una reserva, de la búsqueda a la devolución. Las flechas punteadas son respuestas del sistema.'),
    'estados-reserva': (d_estados, 'Estados de una reserva (entre paréntesis, el valor guardado en la base de datos).'),
    'modelo-datos': (d_modelo, 'Tablas principales y sus relaciones. 1 : N = un registro se relaciona con varios.'),
    'arquitectura': (d_arquitectura, 'Cómo se conectan las piezas del sistema en producción.'),
    'acceso-estudiante': (d_acceso_estudiante, 'Acceso del estudiante: código por correo solo la primera vez.'),
    'acceso-personal': (d_acceso_personal, 'Alta del personal: la cuenta espera la aprobación de un administrador.'),
    'arranque-render': (d_arranque, 'Qué ocurre en cada despliegue en Render.'),
    'limite-libros': (d_limite, 'El cupo de 3 libros a la vez.'),
}
MERMAID = {'sequenceDiagram': 'recorrido', 'stateDiagram-v2': 'estados-reserva', 'erDiagram': 'modelo-datos'}

# ───────────────────────────── iconos (trazos estilo Lucide) ─────────────────────────────
ICONS = {
    'student': '<path d="M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z"/><path d="M22 10v6"/><path d="M6 12.5V16a6 3 0 0 0 12 0v-3.5"/>',
    'book': '<path d="M12 7v14"/><path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/>',
    'shield': '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
    'search': '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    'cart': '<circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/>',
    'qr': '<rect width="5" height="5" x="3" y="3" rx="1"/><rect width="5" height="5" x="16" y="3" rx="1"/><rect width="5" height="5" x="3" y="16" rx="1"/><path d="M21 16h-3a2 2 0 0 0-2 2v3"/><path d="M21 21v.01"/><path d="M12 7v3a2 2 0 0 1-2 2H7"/><path d="M3 12h.01"/><path d="M12 3h.01"/><path d="M12 16v.01"/><path d="M16 12h1"/><path d="M21 12v.01"/><path d="M12 21v-1"/>',
    'desk': '<path d="m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7"/><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><path d="M15 22v-4a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2v4"/><path d="M2 7h20"/><path d="M22 7v3a2 2 0 0 1-2 2a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 16 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 12 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 8 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 4 12a2 2 0 0 1-2-2V7"/>',
    'return': '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
    'code': '<path d="m16 18 6-6-6-6"/><path d="m8 6-6 6 6 6"/>',
    'info': '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
    'check': '<path d="M20 6 9 17l-5-5"/>',
}


def icon(name, size=18, cls=''):
    return (f'<svg class="ico {cls}" width="{size}" height="{size}" viewBox="0 0 24 24" fill="none" stroke="currentColor"'
            f' stroke-width="2" stroke-linecap="round" stroke-linejoin="round">{ICONS[name]}</svg>')


# ───────────────────────────── Markdown → HTML ─────────────────────────────
class Ctx:
    def __init__(self):
        self.fig = 0
        self.links: dict[str, str] = {}
        self.headings: list[tuple[int, str, str]] = []  # (nivel, id, texto)
        self.markers = False

    def figure(self, name):
        fn, caption = DIAGRAMS[name]
        self.fig += 1
        return (f'<figure class="diagram" data-name="{name}">{fn()}'
                f'<figcaption><b>Figura {self.fig}.</b> {esc(caption)}</figcaption></figure>')


METHOD = re.compile(r'^(GET|POST|PUT|PATCH|DELETE) (.+)$')
CODE_OPEN, CODE_CLOSE = '\uE000', '\uE001'  # marcadores temporales para los `código`


def inline(s: str, ctx: Ctx) -> str:
    codes = []

    def keep(m):
        code = m[1]
        mm = METHOD.match(code)
        if mm:
            codes.append(f'<code class="route"><span class="m m-{mm[1].lower()}">{mm[1]}</span> {esc(mm[2])}</code>')
        else:
            codes.append(f'<code>{esc(code)}</code>')
        return f'{CODE_OPEN}{len(codes) - 1}{CODE_CLOSE}'
    s = re.sub(r'`([^`]+)`', keep, s)
    out = []
    for part in [s]:
        t = esc(part).replace('&quot;', '"').replace('&#x27;', "'")
        t = re.sub(r'&lt;(https?://[^&\s]+)&gt;', lambda m: f'<a href="{m[1]}">{m[1].split("://", 1)[1]}</a>', t)

        def link(m):
            text, href = m[1], m[2]
            if href.startswith('http'):
                return f'<a href="{href}">{text}</a>'
            target = ctx.links.get(href.split('#')[0])
            return f'<a href="#{target}">{text}</a>' if target else text
        t = re.sub(r'\[([^\]]+)\]\(([^)\s]+)\)', link, t)
        t = re.sub(r'\*\*(.+?)\*\*', r'<strong>\1</strong>', t)
        t = re.sub(r'(?<![\w*])\*(?![\s*])(.+?)(?<![\s*])\*(?![\w*])', r'<em>\1</em>', t)
        t = t.replace('✔', '<span class="yes">✓</span>')
        t = re.sub(CODE_OPEN + r'(\d+)' + CODE_CLOSE, lambda m: codes[int(m[1])], t)
        out.append(t)
    return ''.join(out)


ITEM = re.compile(r'^(\s*)([-*]|\d+\.)\s+(.*)$')


def indent_of(line):
    return len(line) - len(line.lstrip(' '))


def render_list(lines, i, ctx):
    base = indent_of(lines[i])
    ordered = ITEM.match(lines[i])[2][0].isdigit()
    out = ['<ol>' if ordered else '<ul>']
    while i < len(lines):
        m = ITEM.match(lines[i])
        ind = indent_of(lines[i])
        if ind < base:
            break
        if m and ind == base:
            if m[2][0].isdigit() != ordered:
                break
            text = m[3]
            i += 1
            while i < len(lines) and not ITEM.match(lines[i]) and indent_of(lines[i]) > base:
                text += ' ' + lines[i].strip()
                i += 1
            out.append('<li>' + inline(text, ctx))
            if i < len(lines) and ITEM.match(lines[i]) and indent_of(lines[i]) > base:
                sub, i = render_list(lines, i, ctx)
                out.append(sub)
            out.append('</li>')
        elif m and ind > base:
            sub, i = render_list(lines, i, ctx)
            out.append(sub)
        else:
            break
    out.append('</ol>' if ordered else '</ul>')
    return ''.join(out), i


def split_row(line):
    line = line.strip().replace('\\|', '\x00')
    if line.startswith('|'):
        line = line[1:]
    if line.endswith('|'):
        line = line[:-1]
    return [c.strip().replace('\x00', '|') for c in line.split('|')]


def render_table(rows, ctx):
    head = split_row(rows[0])
    aligns = []
    for c in split_row(rows[1]):
        aligns.append('center' if c.startswith(':') and c.endswith(':') else ('right' if c.endswith(':') else ''))
    def cell(tag, c, k):
        a = f' class="c"' if k < len(aligns) and aligns[k] == 'center' else ''
        return f'<{tag}{a}>{inline(c, ctx)}</{tag}>'
    h = ''.join(cell('th', c, k) for k, c in enumerate(head))
    body = ''.join('<tr>' + ''.join(cell('td', c, k) for k, c in enumerate(split_row(r))) + '</tr>' for r in rows[2:])
    cls = ' class="matrix"' if any(a == 'center' for a in aligns) else ''
    keep = ' keep' if len(rows) <= 12 else ''
    return f'<div class="tbl{keep}"><table{cls}><thead><tr>{h}</tr></thead><tbody>{body}</tbody></table></div>'


def render_code(lang, lines):
    if lang == 'bash':
        rows = ''.join(f'<div class="cmd"><span class="prompt">›</span>{esc(l)}</div>' for l in lines if l.strip())
        return f'<div class="terminal"><div class="term-bar"><i></i><i></i><i></i><span>Terminal</span></div>{rows}</div>'
    if lang == 'text':
        rows = []
        for l in lines:
            m0 = re.match(r'^([│├└─\s]*)(.*)$', l)
            prefix, rest = m0[1], m0[2]
            m = re.match(r'^(\S.*?)(\s{2,})(\S.*)$', rest)
            if m:
                rows.append(f'<span class="tree">{esc(prefix)}</span><b>{esc(m[1])}</b>{esc(m[2])}<span class="desc">{esc(m[3])}</span>')
            else:
                rows.append(f'<span class="tree">{esc(prefix)}</span><b>{esc(rest)}</b>')
        return '<pre class="tree-block">' + '\n'.join(rows) + '</pre>'
    return '<pre class="code">' + esc('\n'.join(lines)) + '</pre>'


BLOCK_START = re.compile(r'^(#{1,6} |\||```|>|<!--|---\s*$)')


def md_to_html(text: str, ctx: Ctx, chap: int | str) -> str:
    lines = text.replace('\r\n', '\n').split('\n')
    out = []
    i = 0
    first_h1 = True
    while i < len(lines):
        line = lines[i]
        if line.startswith('```'):
            lang = line[3:].strip()
            buf = []
            i += 1
            while i < len(lines) and not lines[i].startswith('```'):
                buf.append(lines[i]); i += 1
            i += 1
            if lang == 'mermaid':
                out.append(ctx.figure(MERMAID[buf[0].strip()]))
                continue
            if lang == 'bash':  # une comandos seguidos en una sola terminal
                while True:
                    j = i
                    while j < len(lines) and not lines[j].strip():
                        j += 1
                    if j < len(lines) and lines[j].strip() == '```bash':
                        j += 1
                        while j < len(lines) and not lines[j].startswith('```'):
                            buf.append(lines[j]); j += 1
                        i = j + 1
                    else:
                        break
            out.append(render_code(lang, buf))
            continue
        m = re.match(r'^<!--\s*diagrama:\s*([\w-]+)\s*-->', line)
        if m:
            out.append(ctx.figure(m[1])); i += 1; continue
        if line.startswith('<!--'):
            while i < len(lines) and '-->' not in lines[i]:
                i += 1
            i += 1; continue
        m = re.match(r'^(#{1,6}) (.*)$', line)
        if m:
            level, title = len(m[1]), m[2].strip()
            i += 1
            if level == 1 and first_h1:
                first_h1 = False
                continue
            hid = f'cap-{chap}-{slug(title)}'
            if level == 2:
                ctx.headings.append((2, hid, title))
            mk = mark(hid) if ctx.markers and level == 2 else ''
            out.append(f'<h{level} id="{hid}">{mk}{inline(title, ctx)}</h{level}>')
            continue
        if line.strip() == '---':
            out.append('<hr>'); i += 1; continue
        if line.startswith('>'):
            buf = []
            while i < len(lines) and lines[i].startswith('>'):
                buf.append(lines[i][1:].strip()); i += 1
            out.append(f'<div class="callout">{icon("info", 18)}<div>{inline(" ".join(buf), ctx)}</div></div>')
            continue
        if line.startswith('|'):
            buf = []
            while i < len(lines) and lines[i].startswith('|'):
                buf.append(lines[i]); i += 1
            out.append(render_table(buf, ctx)); continue
        if ITEM.match(line):
            block = []
            while i < len(lines) and (ITEM.match(lines[i]) or (lines[i].startswith(' ') and lines[i].strip())):
                block.append(lines[i]); i += 1
            j = 0
            while j < len(block):
                html_list, j = render_list(block, j, ctx)
                out.append(html_list)
            continue
        if not line.strip():
            i += 1; continue
        buf = []
        while i < len(lines) and lines[i].strip() and not BLOCK_START.match(lines[i]) and not ITEM.match(lines[i]):
            buf.append(lines[i].strip()); i += 1
        out.append('<p>' + inline(' '.join(buf), ctx) + '</p>')
    return '\n'.join(out)


# ───────────────────────────── páginas ─────────────────────────────
def qr_pattern(n=25, cell=22, seed=7):
    rnd = random.Random(seed)
    cells = []
    def finder(x0, y0):
        for y in range(7):
            for x in range(7):
                if x in (0, 6) or y in (0, 6) or (2 <= x <= 4 and 2 <= y <= 4):
                    cells.append((x0 + x, y0 + y))
    finder(0, 0); finder(n - 7, 0); finder(0, n - 7)
    reserved = lambda x, y: (x < 8 and y < 8) or (x >= n - 8 and y < 8) or (x < 8 and y >= n - 8)
    for y in range(n):
        for x in range(n):
            if not reserved(x, y) and rnd.random() < 0.47:
                cells.append((x, y))
    rects = ''.join(f'<rect x="{x * cell}" y="{y * cell}" width="{cell - 3}" height="{cell - 3}" rx="4"/>' for x, y in cells)
    s = n * cell
    return f'<svg class="cover-qr" viewBox="0 0 {s} {s}" xmlns="http://www.w3.org/2000/svg" fill="#ffffff">{rects}</svg>'


def cover(version):
    return f'''
<section class="cover">
  {qr_pattern()}
  <div class="cover-top">
    <div class="logo">{icon('qr', 30)}</div>
    <div><b>BiblioQR</b><span>Biblioteca Central · Universidad Nacional de Piura</span></div>
  </div>
  <div class="cover-main">
    <div class="kicker">Documentación del sistema</div>
    <h1>BiblioQR</h1>
    <p>Reservas, préstamos y devoluciones de libros físicos con códigos QR.</p>
  </div>
  <div class="cover-meta">
    <div><span>Versión</span><b>{version}</b><small>generada desde docs/</small></div>
    <div><span>En línea</span><b>biblioqr-u21x.onrender.com</b><small>Render · plan gratuito</small></div>
    <div><span>Contenido</span><b>8 capítulos</b><small>y registro de cambios</small></div>
  </div>
</section>'''


def toc(chapters, pages):
    def pg(i):
        return str(pages.get(i, '00'))
    rows = [f'<a class="toc-ch" href="#vistazo"><span class="n">{icon("book", 15)}</span><span class="t">BiblioQR de un vistazo'
            f'<small>Resumen en una página</small></span><span class="dots"></span><span class="p">{pg("vistazo")}</span></a>']
    for c in chapters:
        subs = ''.join(f'<a href="#{hid}"><span class="t">{inline(t, Ctx())}</span><span class="dots"></span><span class="p">{pg(hid)}</span></a>'
                       for hid, t in c['subs'])
        rows.append(f'<div class="toc-grp"><a class="toc-ch" href="#{c["id"]}"><span class="n">{c["num"]}</span><span class="t">{esc(c["title"])}'
                    f'<small>{esc(c["audience"])}</small></span><span class="dots"></span><span class="p">{pg(c["id"])}</span></a>'
                    + (f'<div class="toc-subs">{subs}</div>' if subs else '') + '</div>')
    return f'<section class="toc" id="indice"><div class="kicker">Índice</div><h1>Contenido</h1>{"".join(rows)}</section>'


def overview(ctx_ids):
    def lnk(hid, text):
        return f'<a href="#{hid}">{text}</a>'
    roles = [
        ('student', 'Estudiante', 'r-student', 'Entra con su correo <b>@alumnos.unp.edu.pe</b>',
         ['Busca libros y arma su reserva', 'Recoge con un ticket QR', 'Renueva y revisa multas en <i>Mi casillero</i>']),
        ('book', 'Bibliotecario', 'r-lib', 'Entra con su correo personal, tras ser aprobado',
         ['Entrega reservas escaneando el QR', 'Presta y recibe libros con la lectora', 'Gestiona libros, ejemplares y ubicación']),
        ('shield', 'Administrador', 'r-admin', 'Entra con su correo personal',
         ['Aprueba al personal y asigna roles', 'Gestiona usuarios y perdona multas', 'Revisa analítica y auditoría']),
    ]
    role_html = ''.join(
        f'<div class="role {cls}"><div class="role-h">{icon(ic, 20)}<b>{name}</b></div><p class="role-in">{entry}</p>'
        f'<ul>{"".join(f"<li>{icon("check", 12)}<span>{x}</span></li>" for x in items)}</ul></div>'
        for ic, name, cls, entry, items in roles)
    steps = [('search', 'Busca', 'en <i>Descubrir</i>'), ('cart', 'Agrega a «Mi reserva»', 'hasta 3 libros'),
             ('qr', 'Recibe su ticket QR', 'con día y hora de recojo'), ('desk', 'Recoge en el mostrador', 'se escanea el QR'),
             ('return', 'Devuelve', 'en 14 días, renovable')]
    journey = ''.join(f'<div class="step"><div class="step-ico">{icon(ic, 20)}<span>{k + 1}</span></div><b>{t}</b><small>{s}</small></div>'
                      for k, (ic, t, s) in enumerate(steps))
    stats = [('3', 'libros por reserva'), ('3', 'libros a la vez', 'prestados + reservados'), ('14', 'días de préstamo'),
             ('2 × 7', 'días de renovación', 'hasta 2 veces'), ('S/ 1.50', 'de multa por día', 'de atraso'),
             ('24 h', 'para recoger', 'desde la hora elegida')]
    stats_html = ''.join(f'<div class="stat"><b>{s[0]}</b><span>{s[1]}</span><small>{s[2] if len(s) > 2 else "&nbsp;"}</small></div>' for s in stats)
    g = ctx_ids
    guide = [
        ('student', 'Estudiantes', f'{lnk(g["2.1"], "2.1 Estudiantes")} · {lnk("cap-3", "3. Reglas de la biblioteca")}'),
        ('book', 'Bibliotecarios', f'{lnk(g["2.3"], "2.3 Bibliotecario")} · {lnk("cap-3", "3. Reglas de la biblioteca")}'),
        ('shield', 'Administradores', f'{lnk(g["2.4"], "2.4 Administrador")} · {lnk(g["7.admin"], "Primer administrador")} · {lnk("cambios", "Registro de cambios")}'),
        ('code', 'Desarrollo', f'{lnk("cap-4", "4. Arquitectura")} → {lnk("cap-8", "8. Pruebas")}'),
    ]
    guide_html = ''.join(f'<div class="g-row">{icon(ic, 16)}<b>{who}</b><span>{where}</span></div>' for ic, who, where in guide)
    return f'''
<section class="overview" id="vistazo">
  <div class="kicker">Resumen</div>
  <h1>BiblioQR de un vistazo</h1>
  <p class="ov-lead">Sistema web de la Biblioteca Central de la UNP para reservar, prestar y devolver <b>libros físicos</b> con códigos QR. Funciona en el navegador, sin instalar nada.</p>
  <h3 class="ov-h">Quién lo usa</h3>
  <div class="roles">{role_html}</div>
  <h3 class="ov-h">El recorrido de un libro</h3>
  <div class="journey">{journey}</div>
  <h3 class="ov-h">Las reglas en números</h3>
  <div class="stats">{stats_html}</div>
  <h3 class="ov-h">Qué leer según tu rol</h3>
  <div class="guide">{guide_html}</div>
</section>'''


CSS = r'''
@font-face { font-family: 'Inter Variable'; font-weight: 100 900; src: url('{FONT_LATIN}') format('woff2'); unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD; }
@font-face { font-family: 'Inter Variable'; font-weight: 100 900; src: url('{FONT_EXT}') format('woff2'); unicode-range: U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C0, U+2113, U+2C60-2C7F, U+A720-A7FF; }
:root { --ink:#0f172a; --muted:#56657c; --line:#e2e8f0; --line2:#cbd5e1; --soft:#f1f5f9; --ind:#4f46e5; --ind50:#eef2ff; --ind100:#e0e7ff; --ok:#047857; --warn:#b45309; --bad:#be123c; --teal:#0f766e; }
@page { size: A4; margin: 17mm 16mm 18mm 16mm;
  @bottom-left { content: "BiblioQR · Documentación del sistema"; font: 500 7.5pt 'Inter Variable', sans-serif; color: #94a3b8; }
  @bottom-right { content: counter(page); font: 700 8pt 'Inter Variable', sans-serif; color: #4f46e5; }
}
@page cover { margin: 0; @bottom-left { content: none; } @bottom-right { content: none; } }
* { box-sizing: border-box; }
html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
body { margin: 0; font-family: 'Inter Variable', 'Segoe UI', sans-serif; font-size: 9.6pt; line-height: 1.55; color: var(--ink); font-feature-settings: 'cv11', 'ss01'; }
a { color: var(--ind); text-decoration: none; }
b, strong { font-weight: 650; }
code { font-family: 'Cascadia Mono', Consolas, monospace; font-size: 0.86em; background: var(--soft); border: 1px solid var(--line); border-radius: 4px; padding: 0.5px 3px; overflow-wrap: break-word; color: #1e293b; }
.mk { position: absolute; left: 0; top: 0; font-size: 1px; line-height: 1px; color: #fff; }
.kicker { font-size: 8pt; font-weight: 700; letter-spacing: .14em; text-transform: uppercase; color: var(--ind); }
.ico { vertical-align: middle; flex: none; }

/* portada */
.cover { page: cover; position: relative; width: 210mm; height: 297mm; overflow: hidden; color: #fff; padding: 22mm 20mm;
  background: radial-gradient(120% 80% at 100% 0%, #6366f1 0%, rgba(99,102,241,0) 60%), linear-gradient(160deg, #312e81 0%, #1e1b4b 55%, #0f172a 100%);
  display: flex; flex-direction: column; break-after: page; }
.cover-qr { position: absolute; right: -40mm; bottom: -30mm; width: 170mm; opacity: .07; }
.cover-top { display: flex; gap: 14px; align-items: center; }
.cover-top .logo { width: 52px; height: 52px; border-radius: 14px; background: rgba(255,255,255,.14); border: 1px solid rgba(255,255,255,.3); display: grid; place-items: center; }
.cover-top b { display: block; font-size: 13pt; }
.cover-top span { font-size: 9pt; opacity: .75; }
.cover-main { margin-top: auto; margin-bottom: 26mm; }
.cover-main .kicker { color: #c7d2fe; font-size: 10pt; }
.cover-main h1 { font-size: 64pt; line-height: 1; margin: 10px 0 14px; letter-spacing: -0.035em; font-weight: 800; }
.cover-main p { font-size: 15pt; line-height: 1.4; max-width: 125mm; margin: 0; color: #e0e7ff; }
.cover-meta { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
.cover-meta div { border-top: 1px solid rgba(255,255,255,.28); padding-top: 10px; }
.cover-meta span { display: block; font-size: 7.5pt; letter-spacing: .14em; text-transform: uppercase; color: #a5b4fc; font-weight: 700; }
.cover-meta b { display: block; font-size: 10.5pt; margin-top: 3px; }
.cover-meta small { font-size: 8pt; color: #c7d2fe; }

/* índice */
.toc { break-after: page; }
.toc h1, .overview h1 { font-size: 24pt; letter-spacing: -0.02em; margin: 4px 0 10px; line-height: 1.15; }
.toc-grp { break-inside: avoid; }
.toc a { color: var(--ink); display: flex; align-items: baseline; gap: 8px; }
.toc .dots { flex: 1; border-bottom: 1.2px dotted var(--line2); transform: translateY(-3px); min-width: 10px; }
.toc .p { font-variant-numeric: tabular-nums; font-weight: 600; color: var(--ind); min-width: 16px; text-align: right; }
.toc-ch { margin-top: 6px; padding-top: 6px; border-top: 1px solid var(--line); font-size: 10.5pt; font-weight: 700; align-items: center !important; }
.toc-ch .n { width: 24px; height: 24px; border-radius: 8px; background: var(--ind50); color: var(--ind); display: grid; place-items: center; font-size: 9.5pt; font-weight: 800; flex: none; }
.toc-ch .t small { display: block; font-size: 7.8pt; font-weight: 500; color: var(--muted); }
.toc-subs { columns: 2; column-gap: 22px; padding-left: 36px; margin-top: 3px; }
.toc-subs a { font-size: 8.4pt; color: #334155; break-inside: avoid; line-height: 1.55; }
.toc-subs .p { font-weight: 500; color: var(--muted); }

/* de un vistazo */
.overview { break-after: page; }
.ov-lead { font-size: 11pt; color: #334155; margin: 0 0 4px; max-width: 165mm; }
.ov-h { font-size: 8pt; letter-spacing: .12em; text-transform: uppercase; color: var(--muted); margin: 16px 0 8px; }
.roles { display: grid; grid-template-columns: repeat(3, 1fr); gap: 9px; }
.role { border: 1px solid var(--line); border-radius: 12px; padding: 11px 12px; border-top: 4px solid var(--c); }
.role-h { display: flex; gap: 8px; align-items: center; color: var(--c); font-size: 11pt; }
.role-in { font-size: 8.3pt; color: var(--muted); margin: 5px 0 6px; line-height: 1.4; }
.role ul { list-style: none; margin: 0; padding: 0; }
.role li { display: flex; gap: 6px; font-size: 8.6pt; line-height: 1.4; margin: 3px 0; }
.role li .ico { color: var(--c); margin-top: 2px; }
.r-student { --c: #4f46e5; } .r-lib { --c: #0f766e; } .r-admin { --c: #b45309; }
.journey { display: grid; grid-template-columns: repeat(5, 1fr); gap: 0; position: relative; }
.journey::before { content: ''; position: absolute; left: 10%; right: 10%; top: 21px; border-top: 2px dashed #c7d2fe; }
.step { text-align: center; position: relative; padding: 0 4px; }
.step-ico { width: 44px; height: 44px; border-radius: 50%; background: var(--ind); color: #fff; display: grid; place-items: center; margin: 0 auto 6px; position: relative; box-shadow: 0 0 0 5px #fff; }
.step-ico span { position: absolute; top: -4px; right: -6px; width: 18px; height: 18px; border-radius: 50%; background: #fff; color: var(--ind); border: 1.5px solid var(--ind); font-size: 8pt; font-weight: 800; display: grid; place-items: center; }
.step b { display: block; font-size: 8.8pt; line-height: 1.3; }
.step small { font-size: 7.8pt; color: var(--muted); }
.stats { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
.stat { background: var(--ind50); border-radius: 12px; padding: 9px 12px; }
.stat b { display: block; font-size: 19pt; line-height: 1.15; color: var(--ind); font-weight: 800; letter-spacing: -0.02em; }
.stat span { display: block; font-size: 9pt; font-weight: 650; }
.stat small { font-size: 7.8pt; color: var(--muted); }
.guide { border: 1px solid var(--line); border-radius: 12px; overflow: hidden; }
.g-row { display: grid; grid-template-columns: 20px 110px 1fr; align-items: center; gap: 6px; padding: 7px 12px; font-size: 9pt; color: var(--ind); }
.g-row + .g-row { border-top: 1px solid var(--line); }
.g-row b { color: var(--ink); }
.g-row span { color: #334155; }

/* capítulos */
.chapter { break-before: page; }
.ch-head { position: relative; display: flex; gap: 16px; align-items: flex-start; padding: 0 0 14px; margin-bottom: 14px; border-bottom: 2px solid var(--ind); }
.ch-num { font-size: 40pt; font-weight: 800; line-height: .9; color: var(--ind100); letter-spacing: -0.04em; -webkit-text-stroke: 1.2px var(--ind); }
.ch-kicker { font-size: 7.8pt; font-weight: 700; letter-spacing: .12em; text-transform: uppercase; color: var(--ind); }
.ch-head h1 { font-size: 22pt; line-height: 1.12; margin: 2px 0 4px; letter-spacing: -0.02em; }
.ch-lead { margin: 0; color: var(--muted); font-size: 10pt; }
h2 { position: relative; font-size: 13.5pt; margin: 20px 0 8px; padding-left: 11px; border-left: 4px solid var(--ind); line-height: 1.25; letter-spacing: -0.01em; break-after: avoid; }
h3 { font-size: 10.8pt; margin: 14px 0 5px; color: #1e293b; break-after: avoid; }
h3::before { content: ''; display: inline-block; width: 7px; height: 7px; border-radius: 2px; background: var(--ind); margin-right: 7px; transform: translateY(-1px); }
p { margin: 0 0 7px; orphans: 3; widows: 3; }
ul, ol { margin: 0 0 8px; padding-left: 18px; }
li { margin: 2px 0; }
li::marker { color: var(--ind); font-weight: 700; }
hr { border: 0; border-top: 1px dashed var(--line2); margin: 16px 0; }
.tbl { margin: 6px 0 12px; }
.tbl.keep { break-inside: avoid; }
p:has(+ .tbl), p:has(+ .terminal), p:has(+ figure), p:has(+ ul), p:has(+ ol) { break-after: avoid; }
table { width: 100%; border-collapse: collapse; font-size: 8.4pt; line-height: 1.45; }
thead { display: table-header-group; }
th { background: var(--ind50); color: #312e81; text-align: left; font-weight: 700; padding: 6px 8px; border-bottom: 1.5px solid #a5b4fc; }
td { padding: 5px 8px; border-bottom: 1px solid var(--line); vertical-align: top; }
tr { break-inside: avoid; }
tbody tr:nth-child(even) td { background: #fafbfd; }
td:first-child { font-weight: 550; }
th.c, td.c { text-align: center; }
.matrix td.c { width: 74px; }
.yes { display: inline-grid; place-items: center; width: 17px; height: 17px; border-radius: 50%; background: #d1fae5; color: var(--ok); font-weight: 800; font-size: 8pt; }
code.route { background: #fff; border-color: var(--line2); white-space: nowrap; }
.m { font-weight: 800; font-size: 0.92em; padding: 0 4px; border-radius: 3px; color: #fff; margin-right: 1px; }
.m-get { background: #0284c7; } .m-post { background: #047857; } .m-put { background: #b45309; } .m-patch { background: #7c3aed; } .m-delete { background: #be123c; }
.callout { display: flex; gap: 10px; background: #fffbeb; border: 1px solid #fde68a; border-radius: 10px; padding: 9px 12px; margin: 8px 0 12px; color: #78350f; break-inside: avoid; }
.callout .ico { color: var(--warn); margin-top: 1px; }
.terminal { background: #0f172a; border-radius: 10px; padding: 0 0 8px; margin: 6px 0 12px; font-family: 'Cascadia Mono', Consolas, monospace; font-size: 8.6pt; color: #e2e8f0; break-inside: avoid; overflow: hidden; }
.term-bar { display: flex; gap: 5px; align-items: center; padding: 6px 10px; background: #1e293b; margin-bottom: 6px; }
.term-bar i { width: 8px; height: 8px; border-radius: 50%; background: #475569; }
.term-bar span { font-family: 'Inter Variable', sans-serif; font-size: 7.5pt; color: #94a3b8; margin-left: 6px; }
.cmd { padding: 1.5px 12px; }
.prompt { color: #818cf8; margin-right: 8px; font-weight: 700; }
pre { margin: 6px 0 12px; }
.tree-block { font-family: 'Cascadia Mono', Consolas, monospace; font-size: 7.9pt; line-height: 1.55; background: #f8fafc; border: 1px solid var(--line); border-radius: 10px; padding: 10px 12px; white-space: pre; }
.tree-block .tree { color: #94a3b8; }
.tree-block b { color: #312e81; font-weight: 650; }
.tree-block .desc { color: var(--muted); font-family: 'Inter Variable', sans-serif; font-size: 7.9pt; }
.code { font-family: 'Cascadia Mono', Consolas, monospace; font-size: 8.4pt; background: #f8fafc; border: 1px solid var(--line); border-radius: 10px; padding: 10px 12px; }
figure.diagram { margin: 10px 0 14px; padding: 12px 12px 8px; border: 1px solid var(--line); border-radius: 14px; background: #fff; break-inside: avoid; }
figure.diagram svg { display: block; width: 100%; height: auto; }
figcaption { font-size: 8pt; color: var(--muted); margin-top: 6px; border-top: 1px solid var(--line); padding-top: 6px; }
figcaption b { color: var(--ind); }

/* registro de cambios */
.changelog h2 { border-left: 0; padding: 3px 10px; display: inline-block; background: var(--ind); color: #fff; border-radius: 999px; font-size: 10pt; margin: 14px 0 6px; }
.changelog > ul { border-left: 2px solid var(--ind100); margin-left: 12px; padding-left: 20px; }
.changelog li { margin: 4px 0; }
'''


def build_html(markers: bool, pages: dict) -> tuple[str, Ctx]:
    ctx = Ctx()
    ctx.markers = markers
    MARKS.clear()
    for n, (f, _, _) in enumerate(CHAPTERS, 1):
        ctx.links[f] = f'cap-{n}'
    ctx.links[APPENDIX[0]] = 'cambios'

    chapters_meta = []
    body = []
    all_specs = [(n, *c) for n, c in enumerate(CHAPTERS, 1)] + [('A', *APPENDIX)]
    for n, f, audience, lead in all_specs:
        text = (DOCS / f).read_text(encoding='utf-8')
        title = re.search(r'^# (.+)$', text, re.M)[1].strip()
        title = re.sub(r'^\d+\.\s*', '', title)
        cid = 'cambios' if n == 'A' else f'cap-{n}'
        start = len(ctx.headings)
        content = md_to_html(text, ctx, n if n != 'A' else 'a')
        subs = [(hid, t) for _, hid, t in ctx.headings[start:]] if n != 'A' else []
        num = 'A' if n == 'A' else f'{n:02d}'
        chapters_meta.append({'id': cid, 'num': num, 'title': title, 'audience': audience, 'subs': subs})
        kicker = 'Apéndice' if n == 'A' else f'Capítulo {n}'
        mk = mark(cid) if markers else ''
        cls = 'chapter changelog' if n == 'A' else 'chapter'
        body.append(f'''<section class="{cls}" id="{cid}">
<header class="ch-head">{mk}<div class="ch-num">{num}</div><div><div class="ch-kicker">{kicker} · Para: {esc(audience)}</div>
<h1>{esc(title)}</h1><p class="ch-lead">{esc(lead)}</p></div></header>
{content}
</section>''')

    def find(prefix):
        return next(hid for _, hid, t in ctx.headings if t.startswith(prefix))
    ids = {'2.1': find('2.1'), '2.3': find('2.3'), '2.4': find('2.4'), '7.admin': find('Primer administrador')}

    today = dt.date.today()
    version = f'{today.day} de {MONTHS[today.month - 1]} de {today.year}'

    ov = overview(ids)
    if markers:
        ov = ov.replace('<p class="ov-lead">', f'<p class="ov-lead" style="position:relative">{mark("vistazo")}', 1)
    css = CSS.replace('{FONT_LATIN}', (FONTS / 'inter-latin-wght-normal.woff2').as_uri()) \
             .replace('{FONT_EXT}', (FONTS / 'inter-latin-ext-wght-normal.woff2').as_uri())
    doc = f'''<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>BiblioQR · Documentación del sistema</title>
<style>{css}</style></head><body>
{cover(version)}
{toc(chapters_meta, pages)}
{ov}
{''.join(body)}
</body></html>'''
    return doc, ctx, chapters_meta


def find_browser() -> str:
    env = os.environ.get('CHROME_PATH')
    cands = [env] if env else []
    cands += [r'C:\Program Files\Google\Chrome\Application\chrome.exe',
              r'C:\Program Files (x86)\Google\Chrome\Application\chrome.exe',
              r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe',
              r'C:\Program Files\Microsoft\Edge\Application\msedge.exe',
              '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome']
    for c in cands:
        if c and pathlib.Path(c).exists():
            return c
    for name in ('google-chrome', 'chromium', 'chromium-browser', 'msedge', 'chrome'):
        p = shutil.which(name)
        if p:
            return p
    sys.exit('No encontré Chrome ni Edge. Define CHROME_PATH con la ruta del navegador.')


def print_pdf(browser, html_text, tmp: pathlib.Path, name: str) -> pathlib.Path:
    src = tmp / f'{name}.html'
    src.write_text(html_text, encoding='utf-8')
    pdf = tmp / f'{name}.pdf'
    subprocess.run([browser, '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
                    f'--user-data-dir={tmp / "perfil"}', '--no-pdf-header-footer', '--virtual-time-budget=15000',
                    '--allow-file-access-from-files', f'--print-to-pdf={pdf}', src.as_uri()],
                   check=True, capture_output=True, timeout=180)
    if not pdf.exists():
        sys.exit('El navegador no generó el PDF.')
    return pdf


def main():
    import pymupdf as fitz  # PyMuPDF
    if hasattr(sys.stdout, 'reconfigure'):
        sys.stdout.reconfigure(encoding='utf-8')
    if not FONTS.exists():
        print('Aviso: no está node_modules/@fontsource-variable/inter (ejecuta npm install); se usará otra fuente.')
    browser = find_browser()
    with tempfile.TemporaryDirectory() as t:
        tmp = pathlib.Path(t)
        # 1.ª pasada: marcadores invisibles para saber en qué página cae cada sección.
        html1, _, _ = build_html(True, {})
        pdf1 = print_pdf(browser, html1, tmp, 'pasada1')
        pages = {}
        with fitz.open(pdf1) as d:
            n1 = d.page_count
            for i, page in enumerate(d):
                for m in re.finditer(r'@@(\d+)@@', re.sub(r'\s+', '', page.get_text())):
                    pages.setdefault(MARKS[int(m[1])], i + 1)
        missing = [h for h in MARKS if h not in pages]
        if missing:
            print('Aviso: sin página para', ', '.join(missing))
        # 2.ª pasada: índice con números de página y sin marcadores.
        html2, _, meta = build_html(False, pages)
        pdf2 = print_pdf(browser, html2, tmp, 'pasada2')
        with fitz.open(pdf2) as d:
            if d.page_count != n1:
                print(f'Aviso: la 2.ª pasada tiene {d.page_count} páginas y la 1.ª {n1}; revisa el índice.')
            outline = [[1, 'Portada', 1], [1, 'Contenido', 2], [1, 'BiblioQR de un vistazo', pages.get('vistazo', 3)]]
            for c in meta:
                label = c['title'] if c['num'] == 'A' else f'{int(c["num"])}. {c["title"]}'
                outline.append([1, label, pages.get(c['id'], 1)])
                for hid, title in c['subs']:
                    outline.append([2, re.sub(r'[`*]', '', title), pages.get(hid, pages.get(c['id'], 1))])
            d.set_toc(outline)
            d.set_metadata({'title': 'BiblioQR · Documentación del sistema', 'author': 'BiblioQR',
                            'subject': 'Sistema de reservas y préstamos de libros físicos con códigos QR',
                            'keywords': 'BiblioQR, biblioteca, reservas, QR, documentación', 'creator': 'scripts/docs-pdf.py'})
            d.save(OUT, garbage=3, deflate=True)
            print(f'PDF generado: {OUT.relative_to(ROOT)} · {d.page_count} páginas')


if __name__ == '__main__':
    main()
