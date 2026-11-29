import { useState } from 'react'
import { Archive, CheckCircle2, Clock, Tickets } from 'lucide-react'
import { EmptyState, Field, Segmented, cn, inputCls } from '../../components/ui/primitives'
import { useLibrary } from '../../store/library'
import { useDesk, type ReservationGroup } from './desk'
import { RESERVATION_SORTS, sortReservations, useReservationSort } from '../../lib/sorting'
import { ReservationCard } from './components/ReservationCard'
import { KanbanColumn } from './components/KanbanColumn'
import { RefreshBanner } from './components/RefreshBanner'

const columns = [
  { value: 'pending', label: '1 · Por preparar', icon: Clock, tone: 'warn', empty: 'Nada por preparar. ¡Bien!' },
  { value: 'ready', label: '2 · Listas, esperando al estudiante', icon: CheckCircle2, tone: 'ok', empty: 'Nadie tiene libros esperando en el mostrador.' },
  { value: 'closed', label: '3 · Terminadas', icon: Archive, tone: 'neutral', empty: 'Aún no hay reservas terminadas.' },
] as const
export function ReservationsView() {
  const { reservations, users, loading } = useLibrary()
  const { request } = useDesk()
  const [filter, setFilter] = useState<ReservationGroup | undefined>(request.group)
  const [mobile, setMobile] = useState<ReservationGroup>(request.group ?? 'pending')
  const [closed, setClosed] = useState(false)
  const [query, setQuery] = useState('')
  const [sort, setSort] = useReservationSort('librarian')
  const term = query.trim().toLocaleLowerCase()
  const matches = reservations.filter(r => {
    const user = users.find(u => u.id === r.userId)
    return [r.code, user?.name, user?.code].some(s => s?.toLocaleLowerCase().includes(term))
  })
  const groups = {
    pending: sortReservations(matches.filter(r => r.status === 'pending'), sort),
    ready: sortReservations(matches.filter(r => r.status === 'ready'), sort),
    closed: sortReservations(matches.filter(r => r.status !== 'pending' && r.status !== 'ready'), sort),
  }
  return <div className="space-y-8" aria-busy={loading}>
    <header className="flex flex-wrap items-end justify-between gap-4"><div><h1 className="text-2xl font-semibold tracking-tight">Reservas</h1>
      <p className="mt-1 max-w-2xl text-sm text-muted">Cuando un estudiante reserva, la tarjeta aparece en «Por preparar». Busca el libro, apártalo y márcala como lista. Al recogerla, escanea su QR en «Prestar y devolver → Entregar reserva».</p></div>
      <div className="flex flex-wrap items-end gap-4"><div><span className="mb-1.5 block text-[13px] font-medium">Ordenar</span><Segmented value={sort} onChange={setSort} label="Ordenar reservas" options={RESERVATION_SORTS} /></div>
      <Field label="Buscar por estudiante o código">{id => <input id={id} type="search" value={query} onChange={e => setQuery(e.target.value)} className={inputCls} />}</Field>
      <label className="hidden min-h-10 items-center gap-2 md:flex"><input type="checkbox" checked={closed} onChange={e => { setClosed(e.target.checked); setFilter(undefined) }} />Mostrar terminadas</label></div></header>
    <RefreshBanner />
    {filter && <button className="min-h-10 text-sm text-accent" onClick={() => setFilter(undefined)}>Ver todas las columnas</button>}
    <Segmented className="md:hidden!" value={mobile} label="Columna de reservas" onChange={value => { setMobile(value); setFilter(undefined); if (value === 'closed') setClosed(true) }}
      options={columns.map(c => ({ value: c.value, label: (c.value === 'ready' ? 'Listas' : c.label) + ' (' + groups[c.value].length + ')' }))} />
    {!matches.length && !loading && <EmptyState icon={Tickets} title={term ? 'Sin coincidencias.' : 'No hay reservas activas.'} description={term ? 'Busca por el nombre del estudiante o el código de su ticket.' : 'Cuando un estudiante reserve un libro, aparecerá aquí.'} />}
    <div className="grid items-start gap-6 md:grid-cols-2 lg:grid-cols-3">{columns.map(c => <div key={c.value}
      className={cn(c.value !== mobile && 'max-md:hidden', filter && filter !== c.value && 'md:hidden', c.value === 'closed' && 'md:col-span-2 lg:col-span-1')}>
      <KanbanColumn title={c.label} count={groups[c.value].length} tone={c.tone} icon={c.icon} emptyText={c.empty} loading={loading} collapsible={c.value === 'closed'} open={closed} onOpenChange={setClosed}>
        {groups[c.value].map(r => <ReservationCard key={r.id} reservation={r} />)}
      </KanbanColumn>
    </div>)}</div>
  </div>
}
