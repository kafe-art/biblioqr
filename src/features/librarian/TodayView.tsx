import { AlertTriangle, BookDown, BookUp, CheckCircle2, Clock, QrCode, Timer, Wallet } from 'lucide-react'
import { motion } from 'motion/react'
import { toast } from 'sonner'
import { BookCover } from '../../components/BookCover'
import { Avatar, Button, Card, EmptyState, Skeleton } from '../../components/ui/primitives'
import { daysLate, daysLeft, money, POLICY } from '../../lib/rules'
import type { Loan } from '../../lib/types'
import { useLibrary, useNow } from '../../store/library'
import { modes, Shortcut, useDesk } from './desk'
import { StatTile } from './components/StatTile'
import { StatusPill } from './components/StatusPill'
import { ReservationCard } from './components/ReservationCard'
import { RefreshBanner } from './components/RefreshBanner'

const MODE_ICON = { loan: BookUp, return: BookDown, reservation: QrCode } as const
const greeting = (hour: number) => hour < 12 ? 'Buenos días' : hour < 19 ? 'Buenas tardes' : 'Buenas noches'

export function TodayView() {
  const { reservations, loans, users, books, fines, loading, actions, user } = useLibrary()
  const now = useNow(60000)
  const { go } = useDesk()
  const pending = reservations.filter(r => r.status === 'pending').sort((a, b) => a.pickupAt - b.pickupAt)
  const ready = reservations.filter(r => r.status === 'ready')
  const active = loans.filter(l => !l.returnedAt)
  const soon = active.filter(l => l.copyId && l.dueAt >= now && daysLeft(l.dueAt, now) <= POLICY.warnDays)
  const late = active.filter(l => daysLate(l.dueAt, now) > 0).sort((a, b) => a.dueAt - b.dueAt)
  const debt = fines.filter(f => f.status === 'pending')
  const userOf = (id: string) => users.find(u => u.id === id)
  const bookOf = (id: string) => books.find(b => b.id === id)
  const jump = (id: string) => { const node = document.getElementById(id); node?.focus({ preventScroll: true }); node?.scrollIntoView({ block: 'center', behavior: 'smooth' }) }
  const first = user?.name.split(' ')[0] ?? ''
  const allClear = !pending.length && !late.length && !debt.length

  const LoanRow = ({ loan, kind }: { loan: Loan; kind: 'late' | 'soon' }) => {
    const book = bookOf(loan.bookId); const reader = userOf(loan.userId)
    return <div className="flex items-center gap-3 rounded-xl border border-line p-2.5">
      {book && <BookCover book={book} className="w-9 shrink-0" />}
      <div className="min-w-0 flex-1 text-sm"><p className="line-clamp-1 font-medium">{book?.title ?? 'Libro'}</p><p className="truncate text-xs text-muted">{reader?.name ?? 'Estudiante'} · {loan.copyId}</p>
        <StatusPill status={kind === 'late' ? 'late' : 'soon'}>{kind === 'late' ? `Debió volver hace ${daysLate(loan.dueAt, now)} día${daysLate(loan.dueAt, now) === 1 ? '' : 's'}` : `Vence en ${daysLeft(loan.dueAt, now)} día${daysLeft(loan.dueAt, now) === 1 ? '' : 's'}`}</StatusPill></div>
    </div>
  }

  return <div className="space-y-8 max-md:pb-16" aria-busy={loading}>
    <header>
      <p className="text-sm text-muted first-letter:uppercase">{new Intl.DateTimeFormat('es-PE', { weekday: 'long', day: 'numeric', month: 'long' }).format(now)}</p>
      <h1 className="text-2xl font-semibold tracking-tight">{greeting(new Date(now).getHours())}{first && `, ${first}`}</h1>
      <p className="mt-1 text-sm text-muted">{loading ? 'Cargando el resumen del día…' : allClear ? 'Todo está al día. Usa los botones de abajo para atender en el mostrador.' : 'Esto es lo que necesita tu atención hoy.'}</p>
    </header>
    <RefreshBanner />

    <nav aria-label="Atender en el mostrador" className="grid gap-3 sm:grid-cols-3 max-md:fixed max-md:inset-x-0 max-md:bottom-0 max-md:z-20 max-md:grid-cols-3 max-md:gap-1 max-md:border-t max-md:border-line max-md:bg-surface max-md:p-2">
      {modes.map((m, i) => { const Icon = MODE_ICON[m.value]
        return <motion.button key={m.value} type="button" whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }} onClick={() => go('circulacion', { mode: m.value })}
          className={i === 0 ? 'flex items-center gap-3 rounded-2xl bg-primary p-4 text-left text-white shadow-card max-md:flex-col max-md:p-2 max-md:text-center' : 'flex items-center gap-3 rounded-2xl border border-line bg-surface p-4 text-left shadow-card hover:border-line-strong max-md:flex-col max-md:p-2 max-md:text-center'}>
          <span className={i === 0 ? 'grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white/15 max-md:h-8 max-md:w-8' : 'grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-surface-2 text-accent max-md:h-8 max-md:w-8'}><Icon size={22} aria-hidden /></span>
          <span className="min-w-0"><span className="flex items-center gap-2 font-semibold max-md:text-[12px]">{m.label}<Shortcut>{m.key}</Shortcut></span>
            <span className={i === 0 ? 'block text-xs text-white/75 max-md:hidden' : 'block text-xs text-muted max-md:hidden'}>{m.description}</span></span>
        </motion.button> })}
    </nav>

    <div className="no-scrollbar max-md:[&>*]:min-w-40 flex snap-x gap-4 overflow-x-auto p-1 md:grid md:grid-cols-2 lg:grid-cols-4">
      <StatTile label="Reservas por preparar" value={pending.length} hint="Busca los libros y márcalos como listos" icon={Clock} tone="warn" loading={loading} onClick={() => go('reservas', { group: 'pending' })} />
      <StatTile label="Esperando al estudiante" value={ready.length} hint="Ya preparadas, falta que las recojan" icon={CheckCircle2} tone="ok" loading={loading} onClick={() => go('reservas', { group: 'ready' })} />
      <StatTile label="Vencen pronto" value={soon.length} hint={`En ${POLICY.warnDays} días o menos`} icon={Timer} tone="warn" loading={loading} onClick={() => jump('vencen')} />
      <StatTile label="Atrasados" value={late.length} hint="No los devolvieron a tiempo" icon={AlertTriangle} tone="bad" loading={loading} onClick={() => jump('atrasados')} />
    </div>

    <div className="grid items-start gap-6 lg:grid-cols-12">
      <section className="space-y-3 lg:col-span-7">
        <div><h2 className="text-lg font-semibold">Reservas por preparar</h2><p className="text-sm text-muted">Las más próximas primero. Busca cada libro en su estante, apártalo y pulsa «marcar lista».</p></div>
        {loading ? Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-24" />) : pending.length ? pending.map(r => <ReservationCard key={r.id} reservation={r} queue />) :
          <Card><EmptyState icon={CheckCircle2} title="No hay reservas por preparar." description="Cuando un estudiante reserve un libro aparecerá aquí." /></Card>}
      </section>

      <div className="space-y-4 lg:col-span-5">
        <Card id="atrasados" tabIndex={-1} className="space-y-3 p-4">
          <h2 className="flex items-center gap-2 font-semibold"><AlertTriangle size={17} className="text-bad" />Atrasados · {late.length}</h2>
          {late.length ? late.slice(0, 6).map(l => <LoanRow key={l.id} loan={l} kind="late" />) : <p className="text-sm text-muted">Ningún préstamo atrasado. 🎉</p>}
          {late.length > 6 && <p className="text-xs text-muted">y {late.length - 6} más…</p>}
        </Card>
        <Card id="vencen" tabIndex={-1} className="space-y-3 p-4">
          <h2 className="flex items-center gap-2 font-semibold"><Timer size={17} className="text-warn" />Vencen pronto · {soon.length}</h2>
          {soon.length ? soon.slice(0, 6).map(l => <LoanRow key={l.id} loan={l} kind="soon" />) : <p className="text-sm text-muted">Nada vence en los próximos {POLICY.warnDays} días.</p>}
        </Card>
        <Card className="space-y-3 p-4">
          <h2 className="flex items-center gap-2 font-semibold"><Wallet size={17} className="text-bad" />Multas por cobrar · {debt.length}</h2>
          {debt.length ? debt.slice(0, 6).map(f => { const reader = userOf(f.userId)
            return <div key={f.id} className="flex items-center gap-3">
              {reader && <Avatar name={reader.name} size={32} />}
              <span className="min-w-0 flex-1 text-sm"><span className="block truncate font-medium">{reader?.name ?? 'Estudiante'}</span><span className="text-xs text-muted">{f.days} día{f.days === 1 ? '' : 's'} de atraso</span></span>
              <span className="tabular text-sm font-semibold text-bad">{money(f.amount)}</span>
              <Button size="sm" variant="secondary" onClick={async () => { const r = await actions.payFine(f.id); r.ok ? toast.success('Pago registrado.') : toast.error(r.error) }}>Registrar pago</Button>
            </div> }) : <p className="text-sm text-muted">Nadie debe multas.</p>}
        </Card>
      </div>
    </div>
  </div>
}
