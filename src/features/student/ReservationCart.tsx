import { AnimatePresence, motion } from 'motion/react'
import { Archive, BookOpen, CalendarClock, CheckCircle2, Info, ShoppingBag, Store, Trash2, TriangleAlert } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { MAX_RESERVATION_BOOKS } from '../../../shared/reservations'
import { BookCover } from '../../components/BookCover'
import { Sheet } from '../../components/ui/overlays'
import { Button, EmptyState, cn } from '../../components/ui/primitives'
import { feedback } from '../../lib/feedback'
import { fmtWeekday } from '../../lib/format'
import { DAY, POLICY, availableCopies, eligibility, reservationRoom } from '../../lib/rules'
import type { PickupMethod, Reservation } from '../../lib/types'
import { useLibrary } from '../../store/library'
import { Ticket } from './Ticket'

const SLOT_HOURS = [9, 11, 13, 15, 17, 19]
const METHODS: { id: PickupMethod; label: string; hint: string; icon: typeof Store }[] = [
  { id: 'desk', label: 'Mostrador principal', hint: 'Presenta tu QR al bibliotecario', icon: Store },
  { id: 'locker', label: 'Casillero inteligente', hint: 'Ábrelo con tu QR, 24/7', icon: Archive },
]

function useSlots(open: boolean) {
  return useMemo(() => {
    const out: { day: number; label: string; hours: number[] }[] = []
    const now = new Date()
    for (let d = 0; d < 3; d++) {
      const hours = SLOT_HOURS.filter((h) => d > 0 || h > now.getHours())
      if (hours.length) out.push({ day: d, label: d === 0 ? 'Hoy' : d === 1 ? 'Mañana' : fmtWeekday(Date.now() + d * DAY), hours })
    }
    return out
    // Recalculated each time the cart opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])
}

/** Floating access to the cart, always visible for students. */
export function CartButton() {
  const { cart, cartOpen, actions } = useLibrary()
  return (
    <AnimatePresence>
      {!cartOpen && (
        <motion.button type="button" initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 80, opacity: 0 }} whileHover={{ y: -2 }} whileTap={{ scale: 0.96 }}
          onClick={() => actions.openCart(true)} aria-label={`Mi reserva: ${cart.length} libro${cart.length === 1 ? '' : 's'}`}
          className={cn('fixed right-5 bottom-5 z-30 flex items-center gap-2.5 rounded-full py-3 pr-5 pl-4 font-semibold shadow-pop transition-colors', cart.length ? 'bg-primary text-white' : 'border border-line bg-surface text-fg')}>
          <ShoppingBag size={19} aria-hidden />
          Mi reserva
          <motion.span key={cart.length} initial={{ scale: 1.6 }} animate={{ scale: 1 }} transition={{ type: 'spring', bounce: 0.6 }}
            className={cn('grid h-6 min-w-6 place-items-center rounded-full px-1.5 text-[13px] tabular-nums', cart.length ? 'bg-white text-primary' : 'bg-surface-2 text-muted')}>{cart.length}</motion.span>
        </motion.button>
      )}
    </AnimatePresence>
  )
}

export function ReservationCart() {
  const { cart, cartOpen, books, loans, fines, reservations, user, actions } = useLibrary()
  const slots = useSlots(cartOpen)
  const [day, setDay] = useState(0)
  const [hour, setHour] = useState(9)
  const [method, setMethod] = useState<PickupMethod>('desk')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState<Reservation | null>(null)
  useEffect(() => {
    if (!cartOpen || !slots.length) return
    setDay(slots[0].day); setHour(slots[0].hours[0]); setDone(null)
  }, [cartOpen, slots])
  if (!user) return null

  const items = cart.map((id) => books.find((b) => b.id === id)).filter((b) => !!b)
  const unavailable = items.filter((b) => availableCopies(b).length === 0)
  const check = eligibility(user, loans, fines, true)
  const { room, onLoan, reserved } = reservationRoom(user, loans, reservations)
  const over = items.length > room
  const daySlots = slots.find((s) => s.day === day) ?? slots[0]
  const ticket = done ? reservations.find((r) => r.id === done.id) ?? done : null
  const remove = (id: string) => actions.setCart(cart.filter((x) => x !== id))
  const close = () => actions.openCart(false)

  const confirm = async () => {
    const at = new Date()
    at.setDate(at.getDate() + day)
    at.setHours(hour, 0, 0, 0)
    setBusy(true)
    const res = await actions.reserve(items.map((b) => b.id), at.getTime(), method)
    setBusy(false)
    if (!res.ok) { feedback.error(); toast.error('No se pudo reservar', { description: res.error }); return }
    feedback.success()
    actions.setCart([])
    setDone(res.data)
    toast.success('¡Reserva confirmada!', { description: `Tu ticket ${res.data.code} ya está en Mi casillero.` })
  }

  return (
    <Sheet open={cartOpen} onOpenChange={(o) => actions.openCart(o)} title={ticket ? 'Reserva confirmada' : 'Mi reserva'}
      description={ticket ? 'Muestra este QR al recoger tus libros.' : `Hasta ${MAX_RESERVATION_BOOKS} libros por reserva y ${POLICY.maxLoans} libros a la vez.`}>
      {ticket ? (
        <motion.div initial={{ opacity: 0, scale: 0.96, y: 10 }} animate={{ opacity: 1, scale: 1, y: 0 }} transition={{ type: 'spring', duration: 0.5, bounce: 0.25 }} className="space-y-4">
          <p className="flex items-center gap-2 text-sm font-medium text-ok"><CheckCircle2 size={18} aria-hidden /> Tus ejemplares están apartados a tu nombre</p>
          {books.find((b) => b.id === (ticket.details?.[0]?.bookId ?? ticket.bookId)) && <Ticket reservation={ticket} book={books.find((b) => b.id === (ticket.details?.[0]?.bookId ?? ticket.bookId))!} />}
          <div className="flex gap-2">
            <Button className="flex-1" onClick={() => { close(); actions.navigate('casillero') }}>Ver en Mi casillero</Button>
            <Button variant="secondary" onClick={() => { close(); actions.navigate('inicio') }}>Seguir explorando</Button>
          </div>
        </motion.div>
      ) : !items.length ? (
        <EmptyState icon={ShoppingBag} title="Tu reserva está vacía." description="Abre la ficha de un libro y pulsa «Agregar a mi reserva». Puedes juntar varios y reservarlos todos a la vez."
          action={<Button onClick={() => { close(); actions.navigate('inicio') }}><BookOpen size={16} />Explorar libros</Button>} />
      ) : (
        <div className="space-y-6">
          <div>
            <div className="mb-2 flex items-baseline justify-between text-sm"><span className="font-medium">Libros elegidos</span><span className={cn('tabular-nums', over ? 'text-bad' : 'text-muted')}>{items.length} de {room} posible{room === 1 ? '' : 's'}</span></div>
            <ul className="space-y-2">
              <AnimatePresence initial={false}>
                {items.map((b) => {
                  const free = availableCopies(b).length
                  return (
                    <motion.li key={b.id} layout initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30, height: 0 }}
                      className={cn('flex items-center gap-3 rounded-xl border p-2.5', free ? 'border-line' : 'border-bad/40 bg-bad/5')}>
                      <button type="button" onClick={() => { close(); actions.focusBook(b.id) }} aria-label={`Ver ficha de ${b.title}`}><BookCover book={b} className="w-12" /></button>
                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-2 text-sm leading-snug font-medium">{b.title}</p>
                        <p className="truncate text-xs text-muted">{b.author}</p>
                        <p className={cn('mt-0.5 text-xs', free ? 'text-ok' : 'text-bad')}>{free ? `${free} ejemplar${free === 1 ? '' : 'es'} disponible${free === 1 ? '' : 's'}` : 'Ya no quedan ejemplares: quítalo para continuar'}</p>
                      </div>
                      <Button size="icon" variant="ghost" aria-label={`Quitar ${b.title} de la reserva`} onClick={() => remove(b.id)}><Trash2 size={16} /></Button>
                    </motion.li>
                  )
                })}
              </AnimatePresence>
            </ul>
            {items.length < room && <button type="button" onClick={() => { close(); actions.navigate('inicio') }} className="mt-2 w-full rounded-xl border border-dashed border-line-strong p-3 text-sm font-medium text-accent hover:bg-surface-2">+ Agregar otro libro ({room - items.length} más)</button>}
          </div>

          {(!check.ok || over || unavailable.length > 0) && (
            <p className="flex items-start gap-2 rounded-xl bg-bad/10 px-3 py-3 text-sm text-bad">
              <TriangleAlert size={16} className="mt-0.5 shrink-0" aria-hidden />
              {!check.ok ? `No puedes reservar por ahora: ${check.reasons.join(' · ')}.`
                : over ? `Te pasaste del límite: ahora puedes reservar ${room} libro${room === 1 ? '' : 's'} (tienes ${onLoan} prestado${onLoan === 1 ? '' : 's'} y ${reserved} reservado${reserved === 1 ? '' : 's'}). Quita ${items.length - room}.`
                : 'Quita los libros que ya no tienen ejemplares disponibles.'}
            </p>
          )}

          <fieldset>
            <legend className="mb-2 flex items-center gap-2 text-[13px] font-medium"><CalendarClock size={15} aria-hidden /> ¿Cuándo los recoges?</legend>
            <div className="flex gap-2">{slots.map((s) => <Chip key={s.day} active={s.day === day} onClick={() => { setDay(s.day); if (!s.hours.includes(hour)) setHour(s.hours[0]) }} className="flex-1 capitalize">{s.label}</Chip>)}</div>
            <div className="mt-2 grid grid-cols-3 gap-2">{daySlots?.hours.map((h) => <Chip key={h} active={h === hour} onClick={() => setHour(h)} className="tabular">{String(h).padStart(2, '0')}:00</Chip>)}</div>
          </fieldset>

          <fieldset>
            <legend className="mb-2 text-[13px] font-medium">¿Dónde los retiras?</legend>
            <div className="grid gap-2">
              {METHODS.map((m) => (
                <button key={m.id} type="button" role="radio" aria-checked={method === m.id} onClick={() => setMethod(m.id)}
                  className={cn('flex items-center gap-3 rounded-xl border p-3 text-left transition-colors', method === m.id ? 'border-accent bg-accent/8 ring-3 ring-accent/15' : 'border-line-strong hover:bg-surface-2')}>
                  <span className={cn('grid h-9 w-9 place-items-center rounded-lg', method === m.id ? 'bg-primary text-white' : 'bg-surface-2 text-muted')}><m.icon size={17} aria-hidden /></span>
                  <span><span className="block text-sm font-medium">{m.label}</span><span className="block text-xs text-muted">{m.hint}</span></span>
                </button>
              ))}
            </div>
          </fieldset>

          <div className="space-y-2">
            <Button size="lg" className="w-full" disabled={busy || !check.ok || over || unavailable.length > 0} onClick={confirm}>
              {busy ? 'Reservando…' : `Confirmar reserva de ${items.length} libro${items.length === 1 ? '' : 's'}`}
            </Button>
            <p className="flex items-start gap-1.5 text-xs text-muted"><Info size={13} className="mt-0.5 shrink-0" />Guardamos tus ejemplares {POLICY.holdHours} h desde la hora elegida. Cada préstamo dura {POLICY.loanDays} días.</p>
          </div>
        </div>
      )}
    </Sheet>
  )
}

function Chip({ active, className, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { active: boolean }) {
  return <button type="button" aria-pressed={active} className={cn('h-9 rounded-lg border px-3 text-[13px] font-medium transition-colors', active ? 'border-accent bg-accent/10 text-accent' : 'border-line-strong text-muted hover:text-fg', className)} {...props} />
}
