import { AnimatePresence, motion } from 'motion/react'
import { ArrowLeft, CheckCircle2, MapPin, ShoppingBag, Ticket as TicketIcon, Trash2, TriangleAlert } from 'lucide-react'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { BookCover } from '../../components/BookCover'
import { Sheet } from '../../components/ui/overlays'
import { Badge, Button } from '../../components/ui/primitives'
import { PAVILIONS } from '../../data/seed'
import { feedback } from '../../lib/feedback'
import { POLICY, availableCopies, eligibility, reservationRoom } from '../../lib/rules'
import { useLibrary } from '../../store/library'
import { AvailabilityChip, WishlistButton } from './BookCard'

/** ───────────── Ficha del libro ─────────────
 *  Muestra la descripción completa y permite agregar el libro al carrito de
 *  reserva. La fecha, la hora y el punto de retiro se eligen una sola vez, al
 *  confirmar todos los libros juntos en «Mi reserva». */
export function BookSheet() {
  const { focusBookId, books, reservations, loans, fines, user, cart, actions } = useLibrary()
  const book = books.find((b) => b.id === focusBookId)
  // Se conserva el último libro para que el contenido no desaparezca durante la animación de cierre.
  const [shown, setShown] = useState(book)
  useEffect(() => { if (book) setShown(book) }, [book])
  const current = book ?? shown
  if (!current || !user) return null

  const activeReservation = reservations.find((r) => r.userId === user.id && (r.bookId === current.id || r.details?.some(d => d.bookId === current.id)) && (r.status === 'pending' || r.status === 'ready'))
  const onLoan = loans.some((l) => l.userId === user.id && l.bookId === current.id && !l.returnedAt)
  const available = availableCopies(current).length
  const check = eligibility(user, loans, fines, true)
  const { room } = reservationRoom(user, loans, reservations)
  const inCart = cart.includes(current.id)
  const left = room - cart.length
  const loc = current.location
  const close = () => actions.focusBook(null)

  const add = () => {
    actions.setCart([...cart, current.id])
    feedback.success()
    toast.success('Agregado a tu reserva', {
      description: `«${current.title}» · ${cart.length + 1} de ${room} libro${room === 1 ? '' : 's'}`,
      action: { label: 'Ver mi reserva', onClick: () => actions.openCart(true) },
    })
  }

  return (
    <Sheet open={!!book} onOpenChange={(o) => !o && close()} title="Ficha del libro" description={current.title}>
      <div className="flex gap-4">
        <div className="relative w-28 shrink-0">
          <BookCover book={current} />
          <WishlistButton bookId={current.id} className="absolute top-1.5 right-1.5" />
          {inCart && <span className="absolute -bottom-2 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-full bg-primary px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap text-white shadow-sm"><ShoppingBag size={11} />En tu reserva</span>}
        </div>
        <div className="min-w-0">
          <h3 className="leading-snug font-semibold">{current.title}</h3>
          <p className="mt-0.5 text-sm text-muted">{current.author}{current.editorial && ' · ' + current.editorial}</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <Badge>{current.genre}</Badge>
            <Badge>{current.year}</Badge>
            <Badge>{current.pages} págs.</Badge>
          </div>
          <div className="mt-2.5"><AvailabilityChip book={current} /></div>
        </div>
      </div>

      <p className="mt-5 text-sm leading-relaxed text-muted">{current.synopsis}</p>

      {current.copies.length > 0 && (
        <p className="mt-4 flex items-center gap-2 rounded-xl bg-surface-2 px-3 py-2.5 text-[13px]">
          <MapPin size={15} className="shrink-0 text-accent" aria-hidden />
          {PAVILIONS[loc.pavilion].name} · {PAVILIONS[loc.pavilion].area} · Estante {loc.shelf}, fila {loc.row}, columna {loc.col}
        </p>
      )}

      <div className="mt-6 border-t border-line pt-6">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={inCart ? 'in' : activeReservation ? 'res' : 'out'} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.2 }} className="space-y-3">
            {activeReservation ? (
              <>
                <p className="flex items-start gap-2 rounded-xl bg-ok/10 px-3 py-3 text-sm text-ok"><TicketIcon size={16} className="mt-0.5 shrink-0" aria-hidden />Ya reservaste este libro (ticket {activeReservation.code}).</p>
                <Button variant="secondary" className="w-full" onClick={() => { close(); actions.navigate('casillero') }}>Ver mi ticket en Mi casillero</Button>
              </>
            ) : onLoan ? (
              <p className="flex items-start gap-2 rounded-xl bg-surface-2 px-3 py-3 text-sm"><CheckCircle2 size={16} className="mt-0.5 shrink-0 text-ok" aria-hidden />Ya tienes este libro prestado.</p>
            ) : inCart ? (
              <>
                <p className="flex items-center gap-2 text-sm font-medium text-ok"><CheckCircle2 size={18} aria-hidden />Está en tu reserva ({cart.length} de {room}).</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  <Button size="lg" onClick={close}><ArrowLeft size={16} />Seguir buscando libros</Button>
                  <Button size="lg" variant="secondary" onClick={() => actions.openCart(true)}><ShoppingBag size={16} />Ver mi reserva</Button>
                </div>
                <Button variant="ghost" className="w-full" onClick={() => actions.setCart(cart.filter((id) => id !== current.id))}><Trash2 size={15} />Quitar de mi reserva</Button>
              </>
            ) : available === 0 ? (
              <p className="flex items-start gap-2 rounded-xl bg-bad/10 px-3 py-3 text-sm text-bad"><TriangleAlert size={16} className="mt-0.5 shrink-0" aria-hidden />No quedan ejemplares disponibles. Guárdalo en «Por leer» (♥) y revisa más tarde.</p>
            ) : !check.ok ? (
              <p className="flex items-start gap-2 rounded-xl bg-bad/10 px-3 py-3 text-sm text-bad"><TriangleAlert size={16} className="mt-0.5 shrink-0" aria-hidden />No puedes reservar por ahora: {check.reasons.join(' · ')}.</p>
            ) : left <= 0 ? (
              <>
                <p className="flex items-start gap-2 rounded-xl bg-warn/12 px-3 py-3 text-sm text-warn"><TriangleAlert size={16} className="mt-0.5 shrink-0" aria-hidden />
                  {room === 0 ? `Ya tienes ${POLICY.maxLoans} libros entre préstamos y reservas. Devuelve o recoge alguno para reservar otro.` : `Tu reserva ya tiene el máximo de ${room} libro${room === 1 ? '' : 's'}. Confírmala o quita uno.`}</p>
                {cart.length > 0 && <Button variant="secondary" className="w-full" onClick={() => actions.openCart(true)}><ShoppingBag size={16} />Ver mi reserva</Button>}
              </>
            ) : (
              <>
                <Button size="lg" className="w-full" onClick={add}><ShoppingBag size={17} />Agregar a mi reserva</Button>
                <p className="text-center text-xs text-muted">
                  {cart.length ? `Llevas ${cart.length} en tu reserva · ` : ''}Puedes agregar {left} libro{left === 1 ? '' : 's'} más. Al final eliges el día y la hora de recojo en «Mi reserva».
                </p>
              </>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </Sheet>
  )
}
