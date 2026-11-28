import { env } from './env'
import { HttpError } from './http'

/** login: first sign-in of a student · password: create/reset a password · register: staff access request */
export type CodePurpose = 'login' | 'password' | 'register'

const COPY: Record<CodePurpose, { subject: string; title: string; lead: string }> = {
  login: { subject: 'Activa tu cuenta de BiblioQR', title: 'Activa tu cuenta', lead: 'Usa este código para confirmar tu correo institucional y crear tu contraseña de BiblioQR, la biblioteca de la Universidad Nacional de Piura.' },
  password: { subject: 'Código para restablecer tu contraseña de BiblioQR', title: 'Restablece tu contraseña', lead: 'Usa este código para crear una nueva contraseña de tu cuenta de BiblioQR.' },
  register: { subject: 'Confirma tu correo para solicitar acceso a BiblioQR', title: 'Confirma tu correo', lead: 'Usa este código para confirmar tu correo y enviar tu solicitud de acceso como personal de la biblioteca.' },
}

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

/** Shared transactional layout: inline styles only, table layout for broad client support. */
function layout(title: string, preheader: string, body: string) {
  return `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title></head>
<body style="margin:0;padding:0;background:#0f172a;">
<div style="display:none;max-height:0;overflow:hidden;">${preheader}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#0f172a;padding:32px 12px;">
<tr><td align="center">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:20px;overflow:hidden;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
    <tr><td style="background:linear-gradient(135deg,#1e3a8a,#4f46e5);background-color:#1e3a8a;padding:28px 32px;">
      <table role="presentation" cellpadding="0" cellspacing="0"><tr>
        <td style="width:40px;height:40px;background:rgba(255,255,255,.16);border-radius:12px;text-align:center;font:700 20px/40px Arial,sans-serif;color:#6ee7b7;">▦</td>
        <td style="padding-left:12px;font-size:20px;font-weight:700;color:#ffffff;letter-spacing:-.2px;">BiblioQR</td>
      </tr></table>
      <p style="margin:10px 0 0;font-size:13px;color:#c7d2fe;">Biblioteca Central · Universidad Nacional de Piura</p>
    </td></tr>
    <tr><td style="padding:32px;">
      <h1 style="margin:0 0 8px;font-size:22px;color:#0f172a;">${title}</h1>
      ${body}
    </td></tr>
    <tr><td style="padding:18px 32px;background:#f8fafc;border-top:1px solid #e2e8f0;font-size:12px;color:#94a3b8;">Correo automático de BiblioQR. No respondas a este mensaje.</td></tr>
  </table>
</td></tr></table>
</body></html>`
}

export function codeEmailHtml(code: string, purpose: CodePurpose, minutes: number) {
  const { title, lead } = COPY[purpose]
  const digits = code.split('').map(d => `<td style="width:44px;height:56px;background:#ffffff;border:1px solid #c7d2fe;border-radius:10px;font:700 28px/56px 'SFMono-Regular',Consolas,'Courier New',monospace;color:#1e3a8a;text-align:center;">${d}</td>`).join('<td style="width:8px"></td>')
  return layout(title, `Tu código de BiblioQR es ${code}. Caduca en ${minutes} minutos.`, `
      <p style="margin:0 0 24px;font-size:15px;line-height:1.55;color:#475569;">${lead}</p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef2ff;border:1px solid #e0e7ff;border-radius:16px;">
        <tr><td align="center" style="padding:24px 12px 8px;font-size:12px;font-weight:600;letter-spacing:.12em;text-transform:uppercase;color:#4f46e5;">Código de verificación</td></tr>
        <tr><td align="center" style="padding:4px 12px 24px;"><table role="presentation" cellpadding="0" cellspacing="0"><tr>${digits}</tr></table></td></tr>
      </table>
      <p style="margin:20px 0 0;font-size:14px;color:#0f172a;">⏱ Este código caduca en <strong>${minutes} minutos</strong> y solo puede usarse una vez.</p>
      <p style="margin:12px 0 0;padding:12px 14px;background:#fef2f2;border-radius:10px;font-size:13px;line-height:1.5;color:#991b1b;">🔒 No compartas este código con nadie. El personal de la biblioteca nunca te lo pedirá.</p>
      <p style="margin:20px 0 0;font-size:13px;line-height:1.5;color:#64748b;">Si no solicitaste este código, puedes ignorar este correo: tu cuenta sigue segura.</p>`)
}

function noticeHtml(title: string, paragraphs: string[], highlight?: { tone: 'ok' | 'info' | 'bad'; text: string }) {
  const colors = { ok: ['#ecfdf5', '#065f46'], info: ['#eef2ff', '#3730a3'], bad: ['#fef2f2', '#991b1b'] } as const
  const box = highlight ? `<p style="margin:20px 0 0;padding:14px 16px;background:${colors[highlight.tone][0]};border-radius:12px;font-size:14px;line-height:1.5;color:${colors[highlight.tone][1]};">${highlight.text}</p>` : ''
  return layout(title, paragraphs[0].replace(/<[^>]+>/g, ''), paragraphs.map(p => `<p style="margin:0 0 12px;font-size:15px;line-height:1.55;color:#475569;">${p}</p>`).join('') + box)
}

const ROLE_NAME = { librarian: 'Bibliotecario', admin: 'Administrador', student: 'Estudiante' } as const

async function deliver(to: string, subject: string, html: string, text: string) {
  if (!env.BREVO_API_KEY || !env.MAIL_FROM_EMAIL) {
    if (env.NODE_ENV === 'production') throw new HttpError(503, 'El envío de correos no está configurado. Contacta a la biblioteca.')
    console.log(`[BiblioQR · correo simulado] ${subject} → ${to}: ${text}`)
    return
  }
  const response = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': env.BREVO_API_KEY, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ sender: { email: env.MAIL_FROM_EMAIL, name: env.MAIL_FROM_NAME }, to: [{ email: to }], subject, htmlContent: html, textContent: text }),
    signal: AbortSignal.timeout(10_000),
  }).catch(() => null)
  if (!response?.ok) {
    console.error('Brevo rechazó el envío:', response?.status, await response?.text().catch(() => ''))
    throw new HttpError(502, 'No pudimos enviar el correo. Intenta nuevamente en unos minutos.')
  }
}

export function sendCodeEmail(to: string, code: string, purpose: CodePurpose, minutes: number) {
  const { subject, title } = COPY[purpose]
  return deliver(to, subject, codeEmailHtml(code, purpose, minutes), `${title}: ${code}. Caduca en ${minutes} minutos. No compartas este código.`)
}

/** Notices are informative: a delivery failure is logged but never blocks the action. */
async function notice(to: string, subject: string, html: string, text: string) {
  try { await deliver(to, subject, html, text) } catch (error) { console.error('No se pudo enviar el aviso a', to, error instanceof Error ? error.message : error) }
}

export function sendAccessRequestNotice(to: string, applicant: { name: string; email: string; role: 'librarian' | 'admin' }) {
  const name = escapeHtml(applicant.name); const email = escapeHtml(applicant.email)
  return notice(to, `Nueva solicitud de acceso: ${applicant.name}`, noticeHtml('Nueva solicitud de acceso', [
    `<strong>${name}</strong> (${email}) confirmó su correo y pidió entrar a BiblioQR como <strong>${ROLE_NAME[applicant.role]}</strong>.`,
    'Entra al panel de administración, sección <strong>Usuarios → Solicitudes</strong>, para aprobarla con el rol que corresponda o rechazarla.',
  ], { tone: 'info', text: 'Mientras no la apruebes, esta persona no puede ver ni modificar nada en la biblioteca.' }),
  `${applicant.name} (${applicant.email}) solicitó acceso como ${ROLE_NAME[applicant.role]}. Revísala en Usuarios → Solicitudes.`)
}

export function sendAccessDecisionNotice(to: string, name: string, decision: { approved: true; role: 'librarian' | 'admin' } | { approved: false }) {
  const who = escapeHtml(name.split(' ')[0] || name)
  return decision.approved
    ? notice(to, 'Tu acceso a BiblioQR fue aprobado', noticeHtml('¡Tu acceso fue aprobado!', [
        `Hola ${who}, un administrador aprobó tu solicitud. Ya puedes entrar a BiblioQR como <strong>${ROLE_NAME[decision.role]}</strong>.`,
        'Abre BiblioQR, elige la pestaña <strong>Personal</strong> e ingresa con tu correo y la contraseña que creaste.',
      ], { tone: 'ok', text: '✅ Tu cuenta ya está activa.' }), `Tu acceso a BiblioQR como ${ROLE_NAME[decision.role]} fue aprobado. Entra desde la pestaña Personal con tu correo y contraseña.`)
    : notice(to, 'Tu solicitud de acceso a BiblioQR', noticeHtml('Tu solicitud no fue aprobada', [
        `Hola ${who}, un administrador revisó tu solicitud de acceso a BiblioQR y no la aprobó.`,
        'Si crees que es un error, comunícate con la administración de la biblioteca. Podrás enviar una nueva solicitud cuando te lo indiquen.',
      ]), 'Tu solicitud de acceso a BiblioQR no fue aprobada. Comunícate con la administración de la biblioteca.')
}
