import { useEffect, useId, useRef, useState } from 'react'
import { toast } from 'sonner'
import { Dialog } from '../../components/ui/overlays'
import { BookDown, BookUp, QrCode } from 'lucide-react'
import { BookCover } from '../../components/BookCover'
import { Avatar, Button, Card, Field, Segmented, cn, inputCls } from '../../components/ui/primitives'
import { feedback } from '../../lib/feedback'
import { fmtDateTime } from '../../lib/format'
import { daysLeft, eligibility, money, POLICY } from '../../lib/rules'
import { useLibrary, type Receipt } from '../../store/library'
import { bottomSheet, isTicketToken, modes, Shortcut, useDesk, useMobile, type ScanMode } from './desk'
import { ResultCard } from './components/ResultCard'
import { ScanPanel, type ScanState } from './components/ScanPanel'
import { StatusPill } from './components/StatusPill'

const INCIDENT_TYPES = { dano: 'Llegó dañado', perdida: 'Se perdió', otro: 'Otro problema' } as const
const MODE_ICON = { loan: BookUp, return: BookDown, reservation: QrCode } as const

export function CirculationView() {
  const { users, loans, fines, books, incidencias, actions } = useLibrary()
  const { request } = useDesk()
  const mobile = useMobile()
  const [mode, setMode] = useState<ScanMode>(request.mode ?? 'loan')
  const [card, setCard] = useState('')
  /** El foco pasa al ejemplar solo cuando el carnet se confirma con Enter: si saltara
   *  al coincidir el texto, el Enter de la pistola caería en el campo del ejemplar. */
  const [cardConfirmed, setCardConfirmed] = useState(false)
  const [state, setState] = useState<ScanState>('idle')
  const [message, setMessage] = useState('')
  const [receipt, setReceipt] = useState<Receipt | null>(null)
  const [print, setPrint] = useState(false)
  const [loanId, setLoanId] = useState('')
  const [tipo, setTipo] = useState('dano')
  const [descripcion, setDescripcion] = useState('')
  const cardInput = useRef<HTMLInputElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const locked = useRef(false)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const suggestions = useId()
  const user = users.find(u => [u.id,u.code].some(v => v.toUpperCase() === card.trim().toUpperCase()))
  const account = user && eligibility(user, loans, fines)
  const fine = fines.find(f => f.id === receipt?.fine?.id) ?? receipt?.fine
  const debt = fines.filter(f => f.status === 'pending')
  const openLoans = loans.filter(l => !l.returnedAt)
  const current = modes.find(m => m.value === mode) ?? modes[0]
  const focusScan = () => panel.current?.querySelector<HTMLInputElement>('form input')?.focus()
  function reset(next: ScanMode) {
    if (locked.current) return
    clearTimeout(timer.current)
    setMode(next); setCard(''); setCardConfirmed(false); setReceipt(null); setState('idle'); setMessage('')
    requestAnimationFrame(() => next === 'loan' ? cardInput.current?.focus() : focusScan())
  }
  useEffect(() => { reset(request.mode ?? 'loan') }, [request])
  useEffect(() => () => clearTimeout(timer.current), [])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || document.querySelector('[role="dialog"]') || (e.target instanceof HTMLElement && e.target.closest('textarea, select'))) return
      e.preventDefault()
      reset(mode)
    }
    window.addEventListener('keydown',key)
    return () => window.removeEventListener('keydown',key)
  }, [mode])
  function reject(text: string) {
    setMessage(text); setState('rejected'); feedback.error()
  }
  function checkCard() {
    if (isTicketToken(card.trim())) { const token = card.trim(); setCard(''); void scan(token); return }
    if (!user) { reject('Carnet no reconocido. Revisa el código o busca por nombre.'); cardInput.current?.focus(); cardInput.current?.select(); return }
    setCardConfirmed(true)
    focusScan()
  }
  async function scan(code: string) {
    if (locked.current) return
    const ticket = isTicketToken(code)
    if (mode === 'loan' && !user && !ticket) { checkCard(); return }
    if (mode === 'loan' && !ticket) setCardConfirmed(true)
    locked.current = true
    clearTimeout(timer.current)
    setReceipt(null); setState('busy'); setMessage('')
    try {
      const r = ticket || mode === 'reservation' ? await actions.deliverReservation(code) : mode === 'return' ? await actions.checkin(code) : await actions.checkout(user!.id, code)
      // El token del ticket es largo e ilegible: solo se muestran códigos cortos (ejemplar, carnet).
      if (!r.ok) { reject(ticket || code.length > 40 ? r.error : r.error + ' · ' + code); return }
      const data = r.data
      const warning = !!data.fine || (data.kind === 'loan' && daysLeft(data.loan.dueAt) <= POLICY.warnDays)
      setReceipt(data); setState(warning ? 'warning' : 'accepted')
      setMessage(ticket || mode === 'reservation' ? 'Reserva entregada' : mode === 'loan' ? 'Préstamo registrado' : 'Devolución registrada')
      if (warning) feedback.warning()
      else feedback.success()
    } finally {
      locked.current = false
      if (mode === 'loan' && user) timer.current = setTimeout(() => { setCard(''); setCardConfirmed(false); cardInput.current?.focus() }, 60000)
    }
  }
  const dismiss = () => { setReceipt(null); setMessage(''); setState('idle'); requestAnimationFrame(() => mode === 'loan' && !user ? cardInput.current?.focus() : focusScan()) }
  const pay = async (id: string) => { const r = await actions.payFine(id); r.ok ? toast.success('Pago registrado') : toast.error(r.error) }
  const receipts = receipt?.receipts?.length ? receipt.receipts : receipt ? [receipt] : []
  const meta = receipt ? [
    { label: 'Registrado', value: fmtDateTime(receipt.at) },
    ...receipts.map(r => ({ label: receipts.length > 1 ? 'Vence · ' + r.loan.copyId : 'Vence', value: fmtDateTime(r.loan.dueAt) })),
    ...(fine ? [{ label: fine.days + ' días de mora', value: money(fine.amount) + (fine.status === 'pending' ? ' · Pendiente' : ' · Pagada') }] : receipt.kind === 'return' ? [{ label: 'Devuelto a tiempo.', value: 'Sin multa.' }] : []),
  ] : []
  const result = receipt && <ResultCard key={receipt.loan.id} tone={state === 'warning' ? 'warn' : 'ok'} title={message}
    user={receipt.user} covers={receipts.map(r => r.book)} book={{ title: receipts.map(r => r.book.title).join(' · '), copyId: receipts.map(r => r.loan.copyId).filter(Boolean).join(', ') }} meta={meta} onDismiss={dismiss}
    actions={<>{fine?.status === 'pending' && <Button variant="secondary" onClick={() => pay(fine.id)}>Cobrar multa</Button>}<Button variant="secondary" onClick={() => setPrint(true)}>Imprimir recibo</Button><Button variant="ghost" onClick={dismiss}>Atender al siguiente</Button></>} />
  return <div className="space-y-8">
    <header><h1 className="text-2xl font-semibold tracking-tight">Prestar y devolver</h1>
      <p className="mt-1 text-sm text-muted">Elige qué vas a hacer. El campo de lectura ya está listo: solo escanea con la pistola o escribe el código.</p></header>
    <div role="group" aria-label="¿Qué vas a hacer?" className="grid gap-3 sm:grid-cols-3">{modes.map(m => { const Icon = MODE_ICON[m.value]; const on = mode === m.value
      return <button key={m.value} type="button" aria-pressed={on} disabled={state === 'busy'} onClick={() => reset(m.value)}
        className={cn('flex items-start gap-3 rounded-2xl border p-4 text-left transition-[border-color,background-color,box-shadow]', on ? 'border-primary bg-primary/5 shadow-card ring-1 ring-primary' : 'border-line bg-surface hover:border-line-strong')}>
        <span className={cn('grid h-10 w-10 shrink-0 place-items-center rounded-xl', on ? 'bg-primary text-white' : 'bg-surface-2 text-muted')}><Icon size={20} aria-hidden /></span>
        <span className="min-w-0"><span className="flex items-center gap-2 font-semibold">{m.label}<Shortcut>{m.key}</Shortcut></span>
          {!mobile && <span className="mt-0.5 block text-xs text-muted">{m.description}</span>}</span>
      </button> })}</div>
    <div className="grid items-start gap-6 lg:grid-cols-12"><div ref={panel} className="min-w-0 lg:col-span-7">
      <ScanPanel key={mode} mode={mode} state={state} message={message} onScan={scan} autoFocus={mode !== 'loan' || (cardConfirmed && !!user)} userSlot={mode === 'loan' && <div className="space-y-2">
        <Field label="1. Carnet del estudiante (código o nombre)">{id => <input id={id} ref={cardInput} list={suggestions} autoComplete="off" className={inputCls} value={card} disabled={state === 'busy'}
          onChange={e => { clearTimeout(timer.current); setCard(e.target.value); setCardConfirmed(false); setState('idle'); setMessage(''); setReceipt(null) }}
          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); checkCard() } }} />}</Field>
        <datalist id={suggestions}>{users.map(u => <option key={u.id} value={u.code}>{u.name}</option>)}</datalist>
        {user && account && <div className={cn('flex flex-wrap items-center gap-3 rounded-xl border p-3', account.ok ? 'border-ok/40 bg-ok/5' : 'border-bad/40 bg-bad/5')}>
          <Avatar name={user.name} size={40} />
          <div className="min-w-0 flex-1"><p className="font-semibold">{user.name}</p><p className="font-mono text-[12px] text-muted">{user.code}</p>
            <StatusPill status={account.ok ? 'ready' : 'blocked'}>{account.ok ? 'Puede llevar libros · tiene ' + account.activeCount + ' de ' + POLICY.maxLoans + ' préstamos' : 'No puede llevar libros: ' + account.reasons.join(' · ')}</StatusPill></div>
          <Button variant="ghost" disabled={state === 'busy'} onClick={() => reset('loan')}>Cambiar estudiante</Button></div>}
        {user && account?.ok && <p className="text-[13px] font-medium">2. Ahora escanea el libro ↓</p>}
      </div>} />
    </div><aside className="lg:col-span-5">{!receipt ? <Card className="p-6"><p className="text-xs font-medium tracking-wider text-muted uppercase">Cómo {current.label.toLocaleLowerCase()}</p>
      <ol className="mt-4 space-y-4">{current.steps.map((step, i) => <li key={step} className="flex gap-3 text-sm"><span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-primary/10 text-[13px] font-semibold text-accent">{i + 1}</span><span className="pt-1">{step}</span></li>)}</ol>
      <p className="mt-5 border-t border-line pt-4 text-xs text-muted">El resultado de cada lectura aparecerá aquí, con la portada del libro para que confirmes que es el correcto.</p></Card> : !mobile && result}</aside></div>
    <Card className="p-4"><details><summary className="min-h-10 font-semibold">Multas por cobrar ({debt.length}) <span className="font-normal text-muted">· registra aquí cuando el estudiante pague</span></summary>
      {debt.length ? debt.map(f => <div key={f.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-line py-2"><span>{users.find(u => u.id === f.userId)?.name} · <span className="tabular">{money(f.amount)}</span></span><Button variant="secondary" onClick={() => pay(f.id)}>Registrar pago</Button></div>) : <p className="text-sm text-muted">Nadie debe multas.</p>}
    </details></Card>
    <Card className="p-4"><details><summary className="min-h-10 font-semibold">Reportar daño o pérdida <span className="font-normal text-muted">· si un libro prestado llegó dañado o se perdió</span></summary>
      <form className="mt-3 grid gap-4" onSubmit={async e => { e.preventDefault(); if (!loanId) { toast.error('Elige el préstamo del libro afectado.'); return } const r = await actions.reportIncident(loanId,tipo,descripcion); if (r.ok) { setDescripcion(''); setLoanId(''); toast.success('Reporte registrado.') } else toast.error(r.error) }}>
        <fieldset><legend className="mb-2 text-[13px] font-medium">1. ¿Qué libro? <span className="font-normal text-muted">(préstamos activos)</span></legend>
          {openLoans.length ? <div className="grid max-h-72 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">{openLoans.map(l => { const b = books.find(x => x.id === l.bookId); const u = users.find(x => x.id === l.userId)
            return <label key={l.id} className={cn('flex cursor-pointer items-center gap-3 rounded-xl border p-2 transition-colors', loanId === l.id ? 'border-primary bg-primary/5 ring-1 ring-primary' : 'border-line hover:border-line-strong')}>
              <input type="radio" name="incident-loan" className="sr-only" checked={loanId === l.id} onChange={() => setLoanId(l.id)} />
              {b && <BookCover book={b} className="w-10 shrink-0" />}
              <span className="min-w-0 text-sm"><span className="line-clamp-1 font-medium">{b?.title ?? 'Libro'}</span><span className="block truncate text-xs text-muted">{u?.name} · {l.copyId ?? 'Digital'}</span></span>
            </label> })}</div> : <p className="text-sm text-muted">No hay préstamos activos.</p>}
        </fieldset>
        <fieldset><legend className="mb-2 text-[13px] font-medium">2. ¿Qué pasó?</legend>
          <Segmented value={tipo as keyof typeof INCIDENT_TYPES} onChange={setTipo} label="Tipo de problema" options={Object.entries(INCIDENT_TYPES).map(([value, label]) => ({ value: value as keyof typeof INCIDENT_TYPES, label }))} /></fieldset>
        <Field label="3. Cuéntalo en pocas palabras">{id => <textarea id={id} className={cn(inputCls,'min-h-24 py-2')} required maxLength={2000} placeholder="Ej.: llegó con las páginas 20 a 35 mojadas." value={descripcion} onChange={e => setDescripcion(e.target.value)} />}</Field>
        <div><Button type="submit" variant="secondary" disabled={!loanId || !descripcion.trim()}>Registrar reporte</Button></div>
      </form>{!!incidencias.length && <div className="mt-4 space-y-1 border-t border-line pt-3"><p className="text-xs font-medium text-muted uppercase">Reportes anteriores</p>{incidencias.slice(0, 8).map(i => <p key={i.id} className="text-sm">{INCIDENT_TYPES[i.tipo as keyof typeof INCIDENT_TYPES] ?? i.tipo} · {i.descripcion} · <span className="text-muted">{i.estado}</span></p>)}</div>}</details></Card>
    <Dialog open={mobile && !!receipt && !print} onOpenChange={open => { if (!open) dismiss() }} title="Resultado de la lectura" className={bottomSheet}>{result}</Dialog>
    <Dialog open={print} onOpenChange={open => { setPrint(open); if (!open && !mobile) requestAnimationFrame(focusScan) }} title="Imprimir recibo">
      {receipt && <><div className="print-area space-y-2"><h2 className="font-semibold">{message}</h2>{receipts.map(r => <p key={r.loan.id}>{r.book.title} · {r.loan.copyId}</p>)}<p>{receipt.user.name} · {receipt.user.code}</p>{meta.map(m => <p key={m.label}>{m.label} {m.value}</p>)}</div><Button className="mt-4 print:hidden" onClick={() => window.print()}>Imprimir</Button></>}
    </Dialog>
  </div>
}
