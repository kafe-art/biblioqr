import { AnimatePresence, motion, useAnimate } from 'motion/react'
import { ArrowLeft, ArrowRight, BadgeCheck, BookOpenCheck, Check, CheckCircle2, Eye, EyeOff, Hourglass, KeyRound, Loader2, LockKeyhole, Mail, MailCheck, RotateCw, ShieldCheck, ShieldX, Sparkles, UserCog, UserPlus, UserRound } from 'lucide-react'
import { useEffect, useId, useMemo, useRef, useState, type ClipboardEvent, type FormEvent, type KeyboardEvent, type ReactNode } from 'react'
import { toast } from 'sonner'
import { api } from '../../lib/api'
import { cn } from '../../components/ui/primitives'
import type { AuthOutcome, CodePurpose, StaffRole } from '../../lib/types'
import { useLibrary } from '../../store/library'

type Tab = 'student' | 'staff'
const DEFAULT_DOMAIN = 'alumnos.unp.edu.pe'
const OTP_LENGTH = 6
const ease = [0.22, 1, 0.36, 1] as const

const QUOTES = [
  { text: 'Un lector vive mil vidas antes de morir.', author: 'George R. R. Martin' },
  { text: 'La lectura es a la mente lo que el ejercicio es al cuerpo.', author: 'Joseph Addison' },
  { text: 'El que lee mucho y anda mucho, ve mucho y sabe mucho.', author: 'Miguel de Cervantes' },
]

/* ------------------------------------------------------------------ helpers */

function useStudentDomain() {
  const [domain, setDomain] = useState(DEFAULT_DOMAIN)
  useEffect(() => { api<{ studentDomain: string }>('/auth/config').then(c => setDomain(c.studentDomain)).catch(() => {}) }, [])
  return domain
}

function useCountdown() {
  const [left, setLeft] = useState(0)
  useEffect(() => {
    if (left <= 0) return
    const t = setTimeout(() => setLeft(l => l - 1), 1000)
    return () => clearTimeout(t)
  }, [left])
  return [left, setLeft] as const
}

function useShake() {
  const [scope, animate] = useAnimate<HTMLDivElement>()
  const shake = () => { if (scope.current) animate(scope.current, { x: [0, -9, 9, -6, 6, -3, 0] }, { duration: 0.42 }) }
  return [scope, shake] as const
}

const maskEmail = (email: string) => {
  const [local, domain] = email.split('@')
  return `${local.slice(0, 1)}${'*'.repeat(Math.max(3, Math.min(local.length - 1, 6)))}@${domain}`
}
const mmss = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`

/* --------------------------------------------------------------- component */

export function AuthHub() {
  const [tab, setTab] = useState<Tab>('student')
  const domain = useStudentDomain()
  return (
    <div className="dark relative min-h-dvh overflow-clip bg-[#0F172A] text-slate-100 selection:bg-indigo-500/40">
      <Backdrop />
      <main className="relative z-10 mx-auto flex min-h-dvh w-full max-w-6xl items-center px-4 py-8 sm:px-6 lg:py-12">
        <motion.div initial={{ opacity: 0, y: 24, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.8, ease }}
          className="relative w-full rounded-[32px] border border-white/10 bg-gradient-to-br from-white/[0.06] via-[#1E3A8A]/[0.08] to-[#4F46E5]/[0.10] p-[1px] shadow-[0_40px_120px_-30px_rgb(79_70_229/0.55)]">
          <div className="relative grid overflow-clip rounded-[31px] bg-[#0B1226]/80 backdrop-blur-xl lg:grid-cols-[1.05fr_1fr]">
            <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgb(79_70_229/0.22),transparent_55%),radial-gradient(ellipse_at_bottom_right,rgb(30_58_138/0.35),transparent_60%)]" />
            <Brand />
            <section className="relative flex items-center justify-center px-5 pt-2 pb-8 sm:px-10 lg:py-16">
              <AccessCard tab={tab} setTab={setTab} domain={domain} />
            </section>
          </div>
        </motion.div>
      </main>
    </div>
  )
}

/* ---------------------------------------------------------------- backdrop */

function Backdrop() {
  const stars = useMemo(() => Array.from({ length: 46 }, (_, i) => ({ x: (i * 37.7) % 100, y: (i * 61.3) % 100, d: 2 + (i % 5), s: i % 7 === 0 ? 2 : 1 })), [])
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 overflow-clip">
      <div className="absolute -top-[20vh] -left-[10vw] h-[70vh] w-[60vw] rounded-full bg-[#4F46E5]/35 blur-[120px]" style={{ animation: 'mesh-a 22s ease-in-out infinite' }} />
      <div className="absolute -right-[15vw] -bottom-[25vh] h-[75vh] w-[60vw] rounded-full bg-[#1E3A8A]/55 blur-[130px]" style={{ animation: 'mesh-b 26s ease-in-out infinite' }} />
      <div className="absolute top-[35%] left-[42%] h-[28vh] w-[22vw] rounded-full bg-[#10B981]/12 blur-[100px]" style={{ animation: 'mesh-a 30s ease-in-out infinite reverse' }} />
      <div className="absolute inset-0 opacity-[0.18] [background-image:radial-gradient(rgb(148_163_184/0.5)_1px,transparent_1px)] [background-size:28px_28px] [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)]" />
      {stars.map((p, i) => <span key={i} className="absolute rounded-full bg-sky-200" style={{ left: `${p.x}%`, top: `${p.y}%`, width: p.s, height: p.s, animation: `twinkle ${p.d}s ease-in-out ${i * 0.17}s infinite` }} />)}
    </div>
  )
}

/* ------------------------------------------------------------------- brand */

function Brand() {
  const [quote, setQuote] = useState(0)
  useEffect(() => { const t = setInterval(() => setQuote(q => (q + 1) % QUOTES.length), 7000); return () => clearInterval(t) }, [])
  return (
    <section className="relative flex flex-col items-center justify-center px-6 pt-10 pb-6 text-center sm:px-10 lg:py-16">
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15, duration: 0.7, ease }}>
        <BrandMark />
      </motion.div>
      <motion.h1 initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3, duration: 0.6, ease }}
        className="mt-5 bg-gradient-to-b from-white to-slate-300 bg-clip-text text-5xl font-bold tracking-tight text-transparent sm:text-6xl">
        BiblioQR
      </motion.h1>
      <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.45 }} className="mt-3 flex items-center gap-3 text-sm text-slate-300 sm:text-base">
        <span className="h-px w-6 bg-slate-500" />Biblioteca Central · UNP<span className="h-px w-6 bg-slate-500" />
      </motion.p>
      <div className="mt-8 hidden min-h-[5.5rem] max-w-sm lg:block">
        <AnimatePresence mode="wait">
          <motion.blockquote key={quote} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.5 }}>
            <p className="text-[17px] leading-relaxed text-pretty text-slate-200">“{QUOTES[quote].text}”</p>
            <footer className="mt-2 text-xs tracking-wide text-slate-400">— {QUOTES[quote].author}</footer>
          </motion.blockquote>
        </AnimatePresence>
      </div>
      <ul className="mt-6 hidden flex-wrap justify-center gap-2 lg:flex">
        {[[ShieldCheck, 'Acceso verificado'], [LockKeyhole, 'Sesión cifrada'], [BadgeCheck, 'Comunidad UNP']].map(([Icon, label], i) => {
          const I = Icon as typeof ShieldCheck
          return <motion.li key={label as string} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.6 + i * 0.08 }}
            className="flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs text-slate-300 backdrop-blur"><I size={13} className="text-emerald-400" />{label as string}</motion.li>
        })}
      </ul>
    </section>
  )
}

/** Glowing open book + QR isotype, drawn in SVG so it stays crisp at any size. */
function BrandMark() {
  const qr = ['1110111', '1010101', '1110111', '0001000', '1101011', '0110110', '1011101']
  return (
    <div className="relative mx-auto h-28 w-44 sm:h-32 sm:w-52">
      <div className="absolute inset-0 rounded-full bg-indigo-500/40 blur-2xl" style={{ animation: 'glow-breathe 5s ease-in-out infinite' }} />
      <div className="absolute top-2 right-2 h-20 w-20 rounded-full bg-emerald-400/30 blur-2xl" style={{ animation: 'glow-breathe 4s ease-in-out 1s infinite' }} />
      <svg viewBox="0 0 208 128" className="relative h-full w-full drop-shadow-[0_0_18px_rgb(99_102_241/0.55)]" role="img" aria-label="Isotipo de BiblioQR">
        <defs>
          <linearGradient id="pg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#93c5fd" /><stop offset="1" stopColor="#4F46E5" /></linearGradient>
          <linearGradient id="pg2" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#bfdbfe" /><stop offset="1" stopColor="#1E3A8A" /></linearGradient>
          <filter id="qrglow"><feGaussianBlur stdDeviation="1.6" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
        </defs>
        {/* book: back pages, cover and front page fanned like a 3D object */}
        <path d="M14 30 Q44 18 74 30 L74 112 Q44 100 14 112 Z" fill="url(#pg2)" opacity=".55" />
        <path d="M20 24 Q48 12 76 26 L76 108 Q48 94 20 106 Z" fill="url(#pg)" opacity=".85" />
        <path d="M26 18 Q52 6 78 22 L78 104 Q52 88 26 100 Z" fill="url(#pg)" />
        <path d="M78 22 Q92 14 104 18 L104 100 Q92 96 78 104 Z" fill="#a5b4fc" opacity=".9" />
        <path d="M34 36 Q52 28 70 36 M34 48 Q52 40 70 48 M34 60 Q52 52 70 60" stroke="#e0e7ff" strokeOpacity=".6" strokeWidth="2.2" fill="none" strokeLinecap="round" />
        <path d="M10 114 Q48 102 80 112 Q112 102 150 114" stroke="#6366f1" strokeWidth="3" fill="none" strokeLinecap="round" opacity=".8" />
        {/* QR */}
        <g transform="translate(118 26)" filter="url(#qrglow)">
          <rect x="-6" y="-6" width="76" height="76" rx="10" fill="#052e2b" opacity=".55" stroke="#10B981" strokeOpacity=".5" />
          {qr.flatMap((row, y) => row.split('').map((c, x) => c === '1' ? <rect key={`${x}-${y}`} x={x * 9.3} y={y * 9.3} width="8" height="8" rx="1.6" fill="#34d399" /> : null))}
        </g>
      </svg>
      <span className="pointer-events-none absolute top-[22px] right-[22px] h-[2px] w-[62px] rounded bg-emerald-300 shadow-[0_0_12px_2px_rgb(52_211_153/0.8)] sm:top-[26px] sm:right-[24px] sm:w-[70px]" style={{ animation: 'qr-scan 2.8s ease-in-out infinite' }} />
    </div>
  )
}

/* ------------------------------------------------------------- access card */

function AccessCard({ tab, setTab, domain }: { tab: Tab; setTab: (t: Tab) => void; domain: string }) {
  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25, duration: 0.7, ease }}
      className="relative w-full max-w-[440px] rounded-[26px] border border-white/15 bg-white/[0.07] p-6 shadow-[0_30px_80px_-20px_rgb(0_0_0/0.6),inset_0_1px_0_rgb(255_255_255/0.12)] backdrop-blur-2xl sm:p-8">
      <div aria-hidden className="absolute inset-x-10 -top-px h-px bg-gradient-to-r from-transparent via-indigo-300/70 to-transparent" />
      <div aria-hidden className="absolute inset-x-16 -bottom-px h-px bg-gradient-to-r from-transparent via-sky-400/40 to-transparent" />
      <div role="tablist" aria-label="Tipo de acceso" className="relative grid grid-cols-2 rounded-full border border-white/10 bg-slate-950/50 p-1.5">
        {([['student', 'Estudiante'], ['staff', 'Personal']] as const).map(([id, label]) => (
          <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)}
            className={cn('relative z-10 flex h-11 items-center justify-center gap-2 rounded-full text-sm font-semibold transition-colors', tab === id ? 'text-white' : 'text-slate-400 hover:text-slate-200')}>
            {tab === id && <motion.span layoutId="tab-pill" transition={{ type: 'spring', stiffness: 420, damping: 34 }}
              className="absolute inset-0 -z-10 rounded-full bg-gradient-to-r from-[#4F46E5] to-[#2563eb] shadow-[0_0_24px_-2px_rgb(79_70_229/0.85),inset_0_1px_0_rgb(255_255_255/0.25)]" />}
            {label}
            {tab === id && <span className="h-2.5 w-2.5 rounded-full bg-sky-300 shadow-[0_0_10px_3px_rgb(125_211_252/0.9)]" />}
          </button>
        ))}
      </div>
      <div className="relative mt-7">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={tab} initial={{ opacity: 0, x: tab === 'student' ? -16 : 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: tab === 'student' ? 16 : -16 }} transition={{ duration: 0.28, ease }}>
            {tab === 'student' ? <StudentFlow domain={domain} /> : <StaffFlow />}
          </motion.div>
        </AnimatePresence>
      </div>
    </motion.div>
  )
}

/* ------------------------------------------------------------ shared pieces */

const fieldCls = 'h-14 w-full rounded-2xl border bg-slate-950/55 pr-4 pl-12 text-[15px] text-white placeholder:text-slate-500 outline-none transition-[border-color,box-shadow] duration-200'
const fieldState = (error: boolean, ok: boolean) => error
  ? 'border-rose-500/80 shadow-[0_0_0_4px_rgb(244_63_94/0.15)]'
  : ok ? 'border-emerald-400/70 shadow-[0_0_0_4px_rgb(16_185_129/0.12)]' : 'border-white/12 hover:border-white/25 focus:border-indigo-400 focus:shadow-[0_0_0_4px_rgb(99_102_241/0.22)]'

function PrimaryButton({ children, busy, disabled, ...props }: { children: ReactNode; busy?: boolean } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <motion.button whileHover={disabled || busy ? undefined : { scale: 1.015, y: -1 }} whileTap={disabled || busy ? undefined : { scale: 0.97 }} transition={{ type: 'spring', stiffness: 500, damping: 22 }}
      disabled={disabled || busy} {...(props as object)}
      className="group relative flex h-14 w-full items-center justify-center gap-2 overflow-hidden rounded-2xl bg-gradient-to-r from-[#4F46E5] to-[#2563eb] text-[15px] font-semibold text-white shadow-[0_12px_32px_-8px_rgb(79_70_229/0.8),inset_0_1px_0_rgb(255_255_255/0.25)] transition-opacity disabled:cursor-not-allowed disabled:opacity-45 disabled:shadow-none">
      <span aria-hidden className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/25 to-transparent transition-transform duration-700 group-enabled:group-hover:translate-x-full" />
      {busy ? <Loader2 size={20} className="animate-spin" /> : children}
    </motion.button>
  )
}

function ErrorText({ children }: { children: ReactNode }) {
  return <motion.p role="alert" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-2.5 flex gap-2 text-[13px] leading-snug text-rose-300">{children}</motion.p>
}

function OtpInput({ value, onChange, disabled, error, autoFocus }: { value: string; onChange: (v: string) => void; disabled?: boolean; error?: boolean; autoFocus?: boolean }) {
  const refs = useRef<(HTMLInputElement | null)[]>([])
  useEffect(() => { if (autoFocus) refs.current[0]?.focus() }, [autoFocus])
  useEffect(() => { if (!value && !disabled) refs.current[0]?.focus() }, [value, disabled])
  const put = (index: number, raw: string) => {
    const digits = raw.replace(/\D/g, '')
    if (!digits) return
    const next = (value.slice(0, index) + digits).slice(0, OTP_LENGTH)
    onChange(next)
    refs.current[Math.min(next.length, OTP_LENGTH - 1)]?.focus()
  }
  const onKey = (i: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') { e.preventDefault(); const at = value[i] ? i : Math.max(0, i - 1); onChange(value.slice(0, at)); refs.current[at]?.focus() }
    if (e.key === 'ArrowLeft') refs.current[Math.max(0, i - 1)]?.focus()
    if (e.key === 'ArrowRight') refs.current[Math.min(OTP_LENGTH - 1, i + 1)]?.focus()
  }
  const onPaste = (e: ClipboardEvent<HTMLInputElement>) => { e.preventDefault(); onChange(''); const digits = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, OTP_LENGTH); if (digits) { onChange(digits); refs.current[Math.min(digits.length, OTP_LENGTH - 1)]?.focus() } }
  return (
    <div className="flex justify-between gap-2 sm:gap-2.5" role="group" aria-label="Código de verificación de 6 dígitos">
      {Array.from({ length: OTP_LENGTH }, (_, i) => {
        const filled = !!value[i]; const active = value.length === i
        return (
          <motion.input key={i} ref={el => { refs.current[i] = el }} value={value[i] ?? ''} disabled={disabled}
            inputMode="numeric" autoComplete={i === 0 ? 'one-time-code' : 'off'} maxLength={OTP_LENGTH} aria-label={`Dígito ${i + 1}`}
            onChange={e => put(i, e.target.value)} onKeyDown={e => onKey(i, e)} onPaste={onPaste} onFocus={e => e.target.select()}
            animate={filled ? { scale: [1, 1.08, 1] } : { scale: 1 }} transition={{ duration: 0.18 }}
            className={cn('h-14 w-full min-w-0 rounded-2xl border bg-slate-950/55 text-center font-mono text-2xl font-semibold text-white caret-indigo-400 outline-none transition-[border-color,box-shadow] sm:h-16',
              error ? 'border-rose-500/80' : filled ? 'border-indigo-400/70 shadow-[0_0_16px_-4px_rgb(99_102_241/0.8)]' : active ? 'border-white/30' : 'border-white/12',
              'focus:border-indigo-300 focus:shadow-[0_0_0_4px_rgb(99_102_241/0.25)] disabled:opacity-60')} />
        )
      })}
    </div>
  )
}

function ResendRow({ left, busy, onResend }: { left: number; busy: boolean; onResend: () => void }) {
  return (
    <div className="mt-5 text-center text-sm">
      {left > 0
        ? <p className="text-slate-400">Reenviar código en <span className="font-mono text-slate-200 tabular-nums">{mmss(left)}</span></p>
        : <button type="button" disabled={busy} onClick={onResend} className="inline-flex items-center gap-1.5 font-medium text-indigo-300 transition hover:text-white disabled:opacity-50"><RotateCw size={14} className={busy ? 'animate-spin' : ''} /> Reenviar código</button>}
      {left > 0 && <div className="mx-auto mt-2.5 h-1 w-40 overflow-hidden rounded-full bg-white/10"><motion.div className="h-full rounded-full bg-gradient-to-r from-indigo-400 to-sky-400" initial={false} animate={{ width: `${(left / 60) * 100}%` }} transition={{ ease: 'linear', duration: 1 }} /></div>}
    </div>
  )
}

/* ------------------------------------------------------- shared flow steps */

const PASSWORD_MIN = 8

function Stepper({ steps, current }: { steps: string[]; current: number }) {
  return (
    <ol className="mb-5 flex items-center gap-2" aria-label={`Paso ${current + 1} de ${steps.length}`}>
      {steps.map((label, i) => (
        <li key={label} className="flex min-w-0 flex-1 items-center gap-2">
          <span className={cn('grid h-6 w-6 shrink-0 place-items-center rounded-full text-[11px] font-bold transition-colors',
            i < current ? 'bg-emerald-400 text-slate-950' : i === current ? 'bg-indigo-500 text-white shadow-[0_0_12px_rgb(99_102_241/0.8)]' : 'bg-white/10 text-slate-400')}>
            {i < current ? <Check size={13} strokeWidth={3} /> : i + 1}
          </span>
          <span className={cn('truncate text-[12px] font-medium', i === current ? 'text-white' : 'text-slate-400')}>{label}</span>
          {i < steps.length - 1 && <span className={cn('h-px flex-1', i < current ? 'bg-emerald-400/60' : 'bg-white/10')} />}
        </li>
      ))}
    </ol>
  )
}

function Heading({ title, lead, icon }: { title: string; lead?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="mb-6">
      <h2 className="flex items-center gap-2 text-2xl font-semibold tracking-tight text-white">{icon}{title}</h2>
      {lead && <p className="mt-1.5 text-sm leading-relaxed text-slate-400">{lead}</p>}
    </div>
  )
}

function LinkButton({ children, onClick, muted, disabled }: { children: ReactNode; onClick: () => void; muted?: boolean; disabled?: boolean }) {
  return <button type="button" disabled={disabled} onClick={onClick} className={cn('inline-flex items-center gap-1.5 text-[13px] font-medium transition hover:text-white disabled:opacity-50', muted ? 'text-slate-400' : 'text-indigo-300')}>{children}</button>
}

function TextField({ label, icon: Icon, value, onChange, error, ok, ...props }: { label: string; icon: typeof Mail; value: string; onChange: (v: string) => void; error?: boolean; ok?: boolean } & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'>) {
  const id = useId()
  return (
    <div className="mb-4">
      <label htmlFor={id} className="mb-2 block text-[13px] font-medium text-slate-300">{label}</label>
      <div className="relative">
        <Icon size={19} className={cn('pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 transition-colors', error ? 'text-rose-400' : ok ? 'text-emerald-400' : 'text-slate-400')} />
        <input id={id} value={value} onChange={e => onChange(e.target.value)} aria-invalid={error} className={cn(fieldCls, fieldState(!!error, !!ok))} {...props} />
      </div>
    </div>
  )
}

function PasswordField({ label, value, onChange, autoComplete, autoFocus, error }: { label: string; value: string; onChange: (v: string) => void; autoComplete: string; autoFocus?: boolean; error?: boolean }) {
  const [visible, setVisible] = useState(false)
  const id = useId()
  return (
    <div className="mb-4">
      <label htmlFor={id} className="mb-2 block text-[13px] font-medium text-slate-300">{label}</label>
      <div className="relative">
        <LockKeyhole size={19} className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-slate-400" />
        <input id={id} type={visible ? 'text' : 'password'} autoComplete={autoComplete} autoFocus={autoFocus} required maxLength={128} value={value}
          onChange={e => onChange(e.target.value)} className={cn(fieldCls, 'pr-12', fieldState(!!error, false))} />
        <button type="button" onClick={() => setVisible(!visible)} aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'} className="absolute top-1/2 right-3 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-xl text-slate-400 transition hover:bg-white/10 hover:text-white">{visible ? <EyeOff size={18} /> : <Eye size={18} />}</button>
      </div>
    </div>
  )
}

function strength(password: string) {
  if (!password) return { score: 0, label: '' }
  const score = [password.length >= PASSWORD_MIN, /\d/.test(password) && /[a-zA-Z]/.test(password), /[a-z]/.test(password) && /[A-Z]/.test(password) || /[^a-zA-Z0-9]/.test(password), password.length >= 12].filter(Boolean).length
  return { score, label: password.length < PASSWORD_MIN ? `Mínimo ${PASSWORD_MIN} caracteres` : ['Muy débil', 'Débil', 'Aceptable', 'Buena', 'Excelente'][score] }
}

/** Second half of every flow: the code was accepted, now the person picks a password. */
function CreatePasswordStep({ title, lead, submitLabel, onSubmit, steps, current }: { title: string; lead: ReactNode; submitLabel: string; onSubmit: (password: string) => Promise<string | null>; steps?: string[]; current?: number }) {
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [scope, shake] = useShake()
  const meter = strength(password)
  const mismatch = !!confirm && confirm !== password
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (password.length < PASSWORD_MIN) { setError(`La contraseña debe tener al menos ${PASSWORD_MIN} caracteres.`); shake(); return }
    if (password !== confirm) { setError('Las contraseñas no coinciden.'); shake(); return }
    setBusy(true); setError('')
    const failure = await onSubmit(password)
    setBusy(false)
    if (failure) { setError(failure); shake() }
  }
  return (
    <motion.form key="create" onSubmit={submit} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} transition={{ duration: 0.3, ease }}>
      {steps && <Stepper steps={steps} current={current ?? 0} />}
      <Heading title={title} lead={lead} />
      <div ref={scope}>
        <PasswordField label="Contraseña" value={password} onChange={v => { setPassword(v); setError('') }} autoComplete="new-password" autoFocus />
        <div className="-mt-2 mb-4 flex items-center gap-3" aria-live="polite">
          <div className="grid flex-1 grid-cols-4 gap-1.5">{[1, 2, 3, 4].map(i => <span key={i} className={cn('h-1.5 rounded-full transition-colors', meter.score >= i ? ['', 'bg-rose-400', 'bg-amber-400', 'bg-sky-400', 'bg-emerald-400'][meter.score] : 'bg-white/10')} />)}</div>
          <span className="w-36 text-right text-[12px] text-slate-400">{meter.label}</span>
        </div>
        <PasswordField label="Repite la contraseña" value={confirm} onChange={v => { setConfirm(v); setError('') }} autoComplete="new-password" error={mismatch} />
      </div>
      <div className="min-h-[2rem]"><AnimatePresence mode="wait">{error ? <ErrorText key="e">{error}</ErrorText> : mismatch ? <ErrorText key="m">Las contraseñas no coinciden.</ErrorText> : null}</AnimatePresence></div>
      <PrimaryButton type="submit" busy={busy} disabled={!password || !confirm}>{submitLabel} <ArrowRight size={18} /></PrimaryButton>
    </motion.form>
  )
}

/** Enter the emailed code; it is checked (not spent) as soon as the 6 digits are in. */
function VerifyStep({ email, purpose, initialWait, resend, onBack, onVerified, steps, current, title = 'Revisa tu bandeja de entrada' }: {
  email: string; purpose: CodePurpose; initialWait: number; resend: () => Promise<{ ok: true; wait: number } | { ok: false; error: string }>
  onBack: () => void; onVerified: (code: string) => void; steps?: string[]; current?: number; title?: string
}) {
  const { actions } = useLibrary()
  const [code, setCode] = useState('')
  const [checking, setChecking] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [left, setLeft] = useCountdown()
  const [scope, shake] = useShake()
  useEffect(() => { setLeft(initialWait) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (code.length !== OTP_LENGTH || checking) return
    let cancelled = false
    setChecking(true); setError('')
    actions.checkCode(email, purpose, code).then(result => {
      if (cancelled) return
      setChecking(false)
      if (result.ok) { onVerified(code); return }
      setError(result.error); shake(); setCode('')
    })
    return () => { cancelled = true }
  }, [code]) // eslint-disable-line react-hooks/exhaustive-deps
  const again = async () => {
    setBusy(true); setError('')
    const result = await resend()
    setBusy(false)
    if (!result.ok) { setError(result.error); return }
    setCode(''); setLeft(result.wait); toast.success('Te enviamos un código nuevo.')
  }
  return (
    <motion.div key="verify" initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} transition={{ duration: 0.3, ease }}>
      {steps && <Stepper steps={steps} current={current ?? 0} />}
      <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl border border-indigo-400/30 bg-indigo-500/15 text-indigo-200 shadow-[0_0_30px_-6px_rgb(99_102_241/0.8)]"><MailCheck /></div>
      <h2 className="mt-4 text-center text-2xl font-semibold tracking-tight text-white">{title}</h2>
      <p className="mt-1.5 text-center text-sm text-slate-400">Enviamos un código de 6 dígitos a <span className="font-medium text-slate-200">{maskEmail(email)}</span></p>
      <p className="mt-1 text-center"><LinkButton onClick={onBack} disabled={checking}><ArrowLeft size={13} /> Cambiar de correo</LinkButton></p>
      <div ref={scope} className="mt-6"><OtpInput value={code} onChange={v => { setCode(v); setError('') }} disabled={checking} error={!!error} autoFocus /></div>
      <div className="min-h-[2.25rem]">
        <AnimatePresence mode="wait">
          {checking ? <motion.p key="c" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="mt-3 flex items-center justify-center gap-2 text-sm font-medium text-emerald-300"><Loader2 size={17} className="animate-spin" /> Comprobando código…</motion.p>
            : error ? <div key="e" className="flex justify-center"><ErrorText>{error}</ErrorText></div> : null}
        </AnimatePresence>
      </div>
      <ResendRow left={left} busy={busy} onResend={again} />
      <p className="mt-5 text-center text-xs text-slate-500">¿No lo ves? Revisa la carpeta de spam o “Promociones”.</p>
    </motion.div>
  )
}

/** Forgotten password, for students and staff alike. */
function ForgotFlow({ initialEmail, onBack, onStatus }: { initialEmail: string; onBack: () => void; onStatus: (s: StatusInfo) => void }) {
  const { actions } = useLibrary()
  const [step, setStep] = useState<'email' | 'verify' | 'create'>('email')
  const [email, setEmail] = useState(initialEmail)
  const [code, setCode] = useState('')
  const [wait, setWait] = useState(60)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const address = email.trim().toLowerCase()
  const send = async () => {
    const r = await actions.sendPasswordCode(address)
    return r.ok ? { ok: true as const, wait: r.data.resendInSeconds } : { ok: false as const, error: r.error }
  }
  const steps = ['Tu correo', 'Código', 'Nueva contraseña']
  return (
    <AnimatePresence mode="wait" initial={false}>
      {step === 'email' && (
        <motion.form key="email" initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} transition={{ duration: 0.3, ease }}
          onSubmit={async e => { e.preventDefault(); setBusy(true); setError(''); const r = await send(); setBusy(false); if (!r.ok) { setError(r.error); return } setWait(r.wait); setStep('verify') }}>
          <Stepper steps={steps} current={0} />
          <Heading title="Restablece tu contraseña" lead="Escribe el correo de tu cuenta. Si existe, te enviaremos un código para crear una contraseña nueva." icon={<KeyRound size={22} className="text-indigo-300" />} />
          <TextField label="Correo de tu cuenta" icon={Mail} type="email" autoComplete="email" autoCapitalize="none" spellCheck={false} required autoFocus value={email} onChange={v => { setEmail(v); setError('') }} />
          <div className="min-h-[2rem]"><AnimatePresence>{error && <ErrorText>{error}</ErrorText>}</AnimatePresence></div>
          <PrimaryButton type="submit" busy={busy} disabled={!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(address)}>Enviar código <ArrowRight size={18} /></PrimaryButton>
          <p className="mt-5 text-center"><LinkButton muted onClick={onBack}><ArrowLeft size={13} /> Volver a iniciar sesión</LinkButton></p>
        </motion.form>
      )}
      {step === 'verify' && <VerifyStep key="verify" email={address} purpose="password" initialWait={wait} resend={send} onBack={() => setStep('email')} onVerified={c => { setCode(c); setStep('create') }} steps={steps} current={1} />}
      {step === 'create' && <CreatePasswordStep key="create" steps={steps} current={2} title="Crea tu nueva contraseña" lead="La usarás desde ahora para ingresar a BiblioQR." submitLabel="Guardar e ingresar"
        onSubmit={async password => {
          const r = await actions.resetPassword(address, code, password)
          if (!r.ok) return r.error
          if (r.data.kind === 'status') onStatus(r.data)
          else toast.success('Contraseña actualizada. ¡Bienvenido!')
          return null
        }} />}
    </AnimatePresence>
  )
}

type StatusInfo = Extract<AuthOutcome, { kind: 'status' }>

function StatusScreen({ info, onBack, onRetry }: { info: StatusInfo; onBack: () => void; onRetry?: () => Promise<void> }) {
  const [busy, setBusy] = useState(false)
  const pending = info.status === 'pendiente'
  const first = info.name.split(' ')[0] || info.name
  return (
    <motion.div key="status" initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.35, ease }} className="text-center">
      <div className={cn('relative mx-auto grid h-20 w-20 place-items-center rounded-3xl border', pending ? 'border-amber-300/30 bg-amber-400/10 text-amber-200' : 'border-rose-300/30 bg-rose-500/10 text-rose-200')}>
        {pending && <span className="absolute inset-0 rounded-3xl border border-amber-300/40" style={{ animation: 'pulse-ring 2.4s ease-out infinite' }} />}
        {pending ? <Hourglass size={34} /> : <ShieldX size={34} />}
      </div>
      <h2 className="mt-5 text-2xl font-semibold tracking-tight text-white">{pending ? 'Solicitud en revisión' : 'Solicitud no aprobada'}</h2>
      <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-slate-300">
        {pending
          ? <>Hola <b className="text-white">{first}</b>, tu correo ya está verificado. Un administrador revisará tu solicitud y te asignará tu rol.</>
          : <>Hola <b className="text-white">{first}</b>, un administrador revisó tu solicitud y no la aprobó. Si crees que es un error, comunícate con la administración de la biblioteca.</>}
      </p>
      {pending && (
        <ul className="mx-auto mt-6 max-w-sm space-y-2.5 rounded-2xl border border-white/10 bg-slate-950/40 p-4 text-left text-[13px] text-slate-300">
          <li className="flex gap-2.5"><CheckCircle2 size={17} className="shrink-0 text-emerald-400" /> Correo confirmado: {maskEmail(info.email)}</li>
          <li className="flex gap-2.5"><CheckCircle2 size={17} className="shrink-0 text-emerald-400" /> Contraseña creada</li>
          <li className="flex gap-2.5"><Hourglass size={17} className="shrink-0 text-amber-300" /> Esperando la aprobación del administrador{info.requestedAt ? ` · enviada ${relativeTime(info.requestedAt)}` : ''}</li>
        </ul>
      )}
      {pending && <p className="mx-auto mt-4 max-w-sm text-xs text-slate-500">Te avisaremos por correo cuando te aprueben. No necesitas volver a registrarte: entra con tu correo y contraseña.</p>}
      <div className="mt-6 space-y-3">
        {pending && onRetry && <PrimaryButton busy={busy} onClick={async () => { setBusy(true); await onRetry(); setBusy(false) }}><RotateCw size={17} /> Comprobar de nuevo</PrimaryButton>}
        <LinkButton muted onClick={onBack}><ArrowLeft size={13} /> Volver al inicio</LinkButton>
      </div>
    </motion.div>
  )
}

const relativeTime = (ts: number) => {
  const minutes = Math.round((Date.now() - ts) / 60000)
  if (minutes < 1) return 'hace un momento'
  if (minutes < 60) return `hace ${minutes} min`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `hace ${hours} h`
  return `hace ${Math.round(hours / 24)} día(s)`
}

/* ----------------------------------------------------------- student flow */

function StudentFlow({ domain }: { domain: string }) {
  const { actions } = useLibrary()
  const [step, setStep] = useState<'email' | 'password' | 'verify' | 'create' | 'forgot'>('email')
  const [email, setEmail] = useState('')
  const [touched, setTouched] = useState(false)
  const [serverError, setServerError] = useState('')
  const [busy, setBusy] = useState(false)
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [wait, setWait] = useState(60)
  const [emailScope, shakeEmail] = useShake()
  const [passScope, shakePass] = useShake()
  const inputId = useId()

  const value = email.trim().toLowerCase()
  const [local, typedDomain] = value.includes('@') ? [value.slice(0, value.indexOf('@')), value.slice(value.indexOf('@') + 1)] : [value, null]
  const localOk = /^[a-z0-9][a-z0-9._%+-]*$/.test(local)
  const valid = localOk && typedDomain === domain
  const wrongDomain = typedDomain !== null && typedDomain !== '' && !domain.startsWith(typedDomain)
  const suggestion = localOk && !valid && !wrongDomain ? `${local}@${domain}` : null
  const showError = wrongDomain || (touched && !!value && !valid && !suggestion)
  const domainMessage = `Acceso restringido. Por favor, ingresa tu correo institucional oficial (@${domain}).`

  const lastWrong = useRef(false)
  useEffect(() => { if (wrongDomain && !lastWrong.current) shakeEmail(); lastWrong.current = wrongDomain }, [wrongDomain]) // eslint-disable-line react-hooks/exhaustive-deps

  const start = async (event?: FormEvent) => {
    event?.preventDefault()
    setTouched(true); setServerError('')
    if (!valid) { shakeEmail(); return }
    setBusy(true)
    const result = await actions.studentStart(value)
    setBusy(false)
    if (!result.ok) { setServerError(result.error); shakeEmail(); return }
    if (result.data.next === 'password') { setPassword(''); setStep('password'); return }
    setWait(result.data.resendInSeconds ?? 60); setStep('verify')
  }
  const login = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true); setServerError('')
    const result = await actions.login(value, password)
    setBusy(false)
    if (!result.ok) { setServerError(result.error); shakePass(); return }
    if (result.data.kind === 'session') toast.success(`¡Hola, ${result.data.user.name.split(' ')[0]}!`)
  }
  const resend = async () => {
    const r = await actions.studentStart(value)
    return r.ok ? { ok: true as const, wait: r.data.resendInSeconds ?? 60 } : { ok: false as const, error: r.error }
  }
  const back = () => { setStep('email'); setServerError(''); setCode(''); setPassword('') }
  const steps = ['Correo', 'Código', 'Contraseña']

  if (step === 'forgot') return <ForgotFlow initialEmail={value} onBack={back} onStatus={() => back()} />
  return (
    <AnimatePresence mode="wait" initial={false}>
      {step === 'email' && (
        <motion.form key="email" onSubmit={start} noValidate initial={{ opacity: 0, x: -24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} transition={{ duration: 0.3, ease }}>
          <Heading title="Ingresa a tu biblioteca" lead="Escribe tu correo de estudiante. La primera vez lo confirmaremos con un código; después entrarás con tu contraseña." />
          <label htmlFor={inputId} className="mb-2 block text-[13px] font-medium text-slate-300">Correo institucional</label>
          <div ref={emailScope} className="relative">
            <Mail size={19} className={cn('pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 transition-colors', showError ? 'text-rose-400' : valid ? 'text-emerald-400' : 'text-slate-400')} />
            <input id={inputId} type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} autoFocus
              placeholder={`ejemplo@${domain}`} value={email} onChange={e => { setEmail(e.target.value); setServerError('') }} onBlur={() => setTouched(true)}
              aria-invalid={showError} aria-describedby={`${inputId}-hint`} className={cn(fieldCls, fieldState(showError, valid))} />
            <AnimatePresence>{valid && <motion.span initial={{ scale: 0, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0, opacity: 0 }} className="absolute top-1/2 right-4 -translate-y-1/2 text-emerald-400"><CheckCircle2 size={20} /></motion.span>}</AnimatePresence>
          </div>
          <div id={`${inputId}-hint`} className="min-h-[2.25rem]">
            <AnimatePresence mode="wait">
              {showError ? <ErrorText key="err">{domainMessage}</ErrorText>
                : serverError ? <ErrorText key="srv">{serverError}</ErrorText>
                : suggestion ? (
                  <motion.button key="sug" type="button" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                    onClick={() => { setEmail(suggestion); document.getElementById(inputId)?.focus() }}
                    className="mt-2.5 inline-flex max-w-full items-center gap-1.5 rounded-full border border-indigo-400/30 bg-indigo-500/15 px-3 py-1.5 text-[13px] text-indigo-100 transition hover:border-indigo-300/60 hover:bg-indigo-500/25 active:scale-95">
                    <Sparkles size={13} className="shrink-0 text-indigo-300" /><span className="truncate">Completar: <b className="font-semibold">{local}</b>@{domain}</span>
                  </motion.button>
                ) : null}
            </AnimatePresence>
          </div>
          <div className="mt-4"><PrimaryButton type="submit" busy={busy} disabled={!valid}>Continuar <ArrowRight size={18} className="transition-transform group-hover:translate-x-0.5" /></PrimaryButton></div>
        </motion.form>
      )}
      {step === 'password' && (
        <motion.form key="password" onSubmit={login} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} transition={{ duration: 0.3, ease }}>
          <Heading title="¡Hola de nuevo!" lead="Escribe tu contraseña para entrar." />
          <button type="button" onClick={back} className="mb-4 flex w-full items-center gap-3 rounded-2xl border border-white/10 bg-slate-950/40 px-4 py-3 text-left transition hover:border-white/25">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-indigo-500/25 text-sm font-semibold text-indigo-100">{local.slice(0, 1).toUpperCase()}</span>
            <span className="min-w-0 flex-1"><span className="block truncate text-sm text-white">{value}</span><span className="text-xs text-slate-400">Cambiar de correo</span></span>
            <ArrowLeft size={16} className="text-slate-400" />
          </button>
          <div ref={passScope}><PasswordField label="Contraseña" value={password} onChange={v => { setPassword(v); setServerError('') }} autoComplete="current-password" autoFocus error={!!serverError} /></div>
          <div className="min-h-[2rem]"><AnimatePresence>{serverError && <ErrorText>{serverError}</ErrorText>}</AnimatePresence></div>
          <PrimaryButton type="submit" busy={busy} disabled={!password}>Ingresar <ArrowRight size={18} /></PrimaryButton>
          <p className="mt-5 text-center"><LinkButton onClick={() => setStep('forgot')}><KeyRound size={14} /> ¿Olvidaste tu contraseña?</LinkButton></p>
        </motion.form>
      )}
      {step === 'verify' && <VerifyStep key="verify" email={value} purpose="login" initialWait={wait} resend={resend} onBack={back} onVerified={c => { setCode(c); setStep('create') }}
        steps={steps} current={1} title="Confirma tu correo" />}
      {step === 'create' && <CreatePasswordStep key="create" steps={steps} current={2} title="Crea tu contraseña"
        lead="Es tu primera vez en BiblioQR. Desde ahora entrarás con tu correo institucional y esta contraseña." submitLabel="Crear cuenta e ingresar"
        onSubmit={async pwd => {
          const r = await actions.studentActivate(value, code, pwd)
          if (!r.ok) { if (/código/i.test(r.error)) { setStep('verify') } return r.error }
          if (r.data.kind === 'session') toast.success(`¡Bienvenido a BiblioQR, ${r.data.user.name.split(' ')[0]}!`)
          return null
        }} />}
    </AnimatePresence>
  )
}

/* -------------------------------------------------------------- staff flow */

const STAFF_ROLES: { value: StaffRole; label: string; description: string; icon: typeof UserCog }[] = [
  { value: 'librarian', label: 'Bibliotecario', description: 'Préstamos, devoluciones, reservas y libros.', icon: BookOpenCheck },
  { value: 'admin', label: 'Administrador', description: 'Usuarios, catálogo, reportes y auditoría.', icon: ShieldCheck },
]

function StaffFlow() {
  const { actions } = useLibrary()
  const [mode, setMode] = useState<'login' | 'request' | 'verify' | 'create' | 'status' | 'forgot'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [role, setRole] = useState<StaffRole>('librarian')
  const [code, setCode] = useState('')
  const [wait, setWait] = useState(60)
  const [status, setStatus] = useState<StatusInfo | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [scope, shake] = useShake()
  const address = email.trim().toLowerCase()
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(address)
  const go = (next: typeof mode) => { setMode(next); setError('') }
  const showStatus = (info: StatusInfo) => { setStatus(info); go('status') }

  const login = async (e?: FormEvent) => {
    e?.preventDefault()
    setBusy(true); setError('')
    const r = await actions.login(address, password)
    setBusy(false)
    if (!r.ok) { setError(r.error); shake(); return }
    if (r.data.kind === 'status') showStatus(r.data)
    else toast.success(`Bienvenido, ${r.data.user.name.split(' ')[0]}`)
  }
  const requestCode = async () => {
    const r = await actions.staffRequestStart(address, name.trim(), role)
    return r.ok ? { ok: true as const, wait: r.data.resendInSeconds } : { ok: false as const, error: r.error }
  }
  const steps = ['Tus datos', 'Código', 'Contraseña']

  if (mode === 'forgot') return <ForgotFlow initialEmail={address} onBack={() => go('login')} onStatus={showStatus} />
  return (
    <div ref={scope}>
      <AnimatePresence mode="wait" initial={false}>
        {mode === 'login' && (
          <motion.form key="login" onSubmit={login} initial={{ opacity: 0, x: -24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} transition={{ duration: 0.3, ease }}>
            <Heading title="Acceso del personal" lead="Para bibliotecarios y administradores. Entra con tu correo personal y tu contraseña." icon={<UserCog size={22} className="text-indigo-300" />} />
            <TextField label="Correo personal" icon={Mail} type="email" autoComplete="username" autoCapitalize="none" spellCheck={false} required placeholder="tu.correo@gmail.com" value={email} onChange={v => { setEmail(v); setError('') }} />
            <PasswordField label="Contraseña" value={password} onChange={v => { setPassword(v); setError('') }} autoComplete="current-password" error={!!error} />
            <div className="min-h-[2rem]"><AnimatePresence>{error && <ErrorText>{error}</ErrorText>}</AnimatePresence></div>
            <PrimaryButton type="submit" busy={busy} disabled={!emailOk || !password}>Ingresar <ArrowRight size={18} /></PrimaryButton>
            <p className="mt-4 text-center"><LinkButton onClick={() => go('forgot')}><KeyRound size={14} /> ¿Olvidaste tu contraseña?</LinkButton></p>
            <div className="mt-6 rounded-2xl border border-dashed border-white/15 bg-white/[0.03] p-4 text-center">
              <p className="text-sm text-slate-300">¿Es tu primera vez? ¿Trabajas en la biblioteca y aún no tienes contraseña?</p>
              <button type="button" onClick={() => go('request')} className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-4 py-2 text-[13px] font-semibold text-white transition hover:bg-white/15 active:scale-95"><UserPlus size={15} /> Crear mi cuenta</button>
            </div>
          </motion.form>
        )}
        {mode === 'request' && (
          <motion.form key="request" initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} transition={{ duration: 0.3, ease }}
            onSubmit={async e => { e.preventDefault(); setBusy(true); setError(''); const r = await requestCode(); setBusy(false); if (!r.ok) { setError(r.error); shake(); return } setWait(r.wait); go('verify') }}>
            <Stepper steps={steps} current={0} />
            <Heading title="Crear mi cuenta" lead="Confirma tu correo y crea tu contraseña. Si la administración ya te autorizó, entrarás al terminar; si no, tu solicitud quedará en revisión hasta que te asignen el rol." />
            <TextField label="Nombre completo" icon={UserRound} autoComplete="name" required autoFocus placeholder="Ej.: María López Ramos" value={name} onChange={v => { setName(v); setError('') }} />
            <TextField label="Correo personal" icon={Mail} type="email" autoComplete="email" autoCapitalize="none" spellCheck={false} required placeholder="tu.correo@gmail.com" value={email} onChange={v => { setEmail(v); setError('') }} />
            <fieldset className="mb-2">
              <legend className="mb-2 text-[13px] font-medium text-slate-300">¿Qué labor cumplirás?</legend>
              <div className="grid grid-cols-2 gap-2.5">
                {STAFF_ROLES.map(r => (
                  <label key={r.value} className={cn('relative cursor-pointer rounded-2xl border p-3 transition', role === r.value ? 'border-indigo-400 bg-indigo-500/15 shadow-[0_0_20px_-6px_rgb(99_102_241/0.8)]' : 'border-white/12 bg-slate-950/40 hover:border-white/25')}>
                    <input type="radio" name="staff-role" value={r.value} checked={role === r.value} onChange={() => setRole(r.value)} className="sr-only" />
                    <r.icon size={18} className={role === r.value ? 'text-indigo-200' : 'text-slate-400'} />
                    <span className="mt-1.5 block text-sm font-semibold text-white">{r.label}</span>
                    <span className="block text-[11.5px] leading-snug text-slate-400">{r.description}</span>
                  </label>
                ))}
              </div>
              <p className="mt-2 text-[12px] text-slate-500">Es una sugerencia: el administrador decide el rol final. Si ya tienes un rol asignado, se mantiene.</p>
            </fieldset>
            <div className="min-h-[2rem]"><AnimatePresence>{error && <ErrorText>{error}</ErrorText>}</AnimatePresence></div>
            <PrimaryButton type="submit" busy={busy} disabled={!emailOk || name.trim().length < 3}>Verificar mi correo <ArrowRight size={18} /></PrimaryButton>
            <p className="mt-5 text-center"><LinkButton muted onClick={() => go('login')}><ArrowLeft size={13} /> Ya tengo cuenta</LinkButton></p>
          </motion.form>
        )}
        {mode === 'verify' && <VerifyStep key="verify" email={address} purpose="register" initialWait={wait} resend={requestCode} onBack={() => go('request')} onVerified={c => { setCode(c); go('create') }} steps={steps} current={1} title="Confirma tu correo" />}
        {mode === 'create' && <CreatePasswordStep key="create" steps={steps} current={2} title="Crea tu contraseña" lead="Desde ahora entrarás con tu correo personal y esta contraseña." submitLabel="Crear mi cuenta"
          onSubmit={async pwd => {
            const r = await actions.staffRequest(address, code, name.trim(), role, pwd)
            if (!r.ok) { if (/código/i.test(r.error)) go('verify'); return r.error }
            setPassword(pwd)
            if (r.data.kind === 'status') showStatus(r.data)
            else toast.success(`¡Bienvenido, ${r.data.user.name.split(' ')[0]}! Tu cuenta está lista.`)
            return null
          }} />}
        {mode === 'status' && status && <StatusScreen key="status" info={status} onBack={() => { setStatus(null); go('login') }} onRetry={password ? async () => { await login() } : undefined} />}
      </AnimatePresence>
    </div>
  )
}
