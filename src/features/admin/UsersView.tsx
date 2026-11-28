import { useMemo, useState, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { BookOpenCheck, Check, Clock, GraduationCap, Inbox, KeyRound, Lock, LockOpen, Search, ShieldCheck, UserCheck, UserX, Users, type LucideIcon } from 'lucide-react'
import { toast } from 'sonner'
import { Dialog } from '../../components/ui/overlays'
import { Avatar, Badge, Button, Card, EmptyState, Segmented, cn, inputCls } from '../../components/ui/primitives'
import { money } from '../../lib/rules'
import type { Result, StaffRole, User } from '../../lib/types'
import { useLibrary, type UserBulkOp } from '../../store/library'

type Tab = 'requests' | 'staff' | 'students'
type Filter = 'all' | 'active' | 'blocked'

const STAFF_ROLES: Record<StaffRole, { label: string; description: string; icon: LucideIcon }> = {
  librarian: { label: 'Bibliotecario', description: 'Atiende préstamos, devoluciones y reservas, y gestiona los libros.', icon: BookOpenCheck },
  admin: { label: 'Administrador', description: 'Control total: usuarios, catálogo, reportes y auditoría.', icon: ShieldCheck },
}

const ago = (ts?: number | null) => {
  if (!ts) return 'nunca'
  const minutes = Math.round((Date.now() - ts) / 60000)
  if (minutes < 1) return 'hace un momento'
  if (minutes < 60) return `hace ${minutes} min`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `hace ${hours} h`
  const days = Math.round(hours / 24)
  return days === 1 ? 'ayer' : `hace ${days} días`
}

interface Confirm { title: string; description: ReactNode; confirmLabel: string; danger?: boolean; run: () => Promise<Result<unknown>>; success: string }

export function UsersView() {
  const { users, user: me, loans, fines, actions } = useLibrary()
  const requests = users.filter(u => u.access === 'pendiente').sort((a, b) => (a.requestedAt ?? 0) - (b.requestedAt ?? 0))
  const approved = users.filter(u => (u.access ?? 'aprobado') === 'aprobado')
  const staff = approved.filter(u => u.role !== 'student')
  const students = approved.filter(u => u.role === 'student')
  const blocked = approved.filter(u => u.status === 'blocked')
  const [tab, setTab] = useState<Tab>(requests.length ? 'requests' : 'staff')
  const [filter, setFilter] = useState<Filter>('all')
  const [query, setQuery] = useState('')
  const [confirm, setConfirm] = useState<Confirm | null>(null)
  const [busy, setBusy] = useState(false)

  const run = async (c: Confirm) => {
    setBusy(true)
    const r = await c.run()
    setBusy(false)
    if (!r.ok) { toast.error(r.error); return }
    toast.success(c.success); setConfirm(null)
  }
  const bulk = (u: User, op: UserBulkOp) => actions.bulkUsers([u.id], op)
  const term = query.trim().toLocaleLowerCase()
  const list = (tab === 'staff' ? staff : students)
    .filter(u => filter === 'all' || (filter === 'active' ? u.status === 'active' : u.status === 'blocked'))
    .filter(u => !term || `${u.name} ${u.email} ${u.code}`.toLocaleLowerCase().includes(term))
    .sort((a, b) => a.name.localeCompare(b.name, 'es'))
  const pendingFines = fines.filter(f => f.status === 'pending')

  const tiles: { label: string; value: number; hint: string; icon: LucideIcon; tone: string; onClick: () => void }[] = [
    { label: 'Solicitudes', value: requests.length, hint: requests.length ? 'esperan tu aprobación' : 'nada pendiente', icon: Inbox, tone: requests.length ? 'text-warn bg-warn/12' : 'text-muted bg-surface-2', onClick: () => setTab('requests') },
    { label: 'Personal', value: staff.length, hint: `${staff.filter(u => u.role === 'admin').length} administradores`, icon: Users, tone: 'text-accent bg-accent/10', onClick: () => { setTab('staff'); setFilter('all') } },
    { label: 'Estudiantes', value: students.length, hint: 'con cuenta activada', icon: GraduationCap, tone: 'text-ok bg-ok/10', onClick: () => { setTab('students'); setFilter('all') } },
    { label: 'Sin acceso', value: blocked.length, hint: 'cuentas bloqueadas', icon: Lock, tone: blocked.length ? 'text-bad bg-bad/10' : 'text-muted bg-surface-2', onClick: () => { setTab(blocked.some(u => u.role === 'student') && !blocked.some(u => u.role !== 'student') ? 'students' : 'staff'); setFilter('blocked') } },
  ]

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Usuarios y accesos</h1>
        <p className="mt-1 text-sm text-muted">Aprueba las solicitudes del personal, asigna roles y controla quién puede entrar a BiblioQR.</p>
      </header>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map(t => (
          <motion.button key={t.label} type="button" onClick={t.onClick} whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }}
            className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-4 text-left shadow-card transition-colors hover:border-line-strong">
            <span className={cn('grid h-11 w-11 shrink-0 place-items-center rounded-xl', t.tone)}><t.icon size={20} aria-hidden /></span>
            <span className="min-w-0">
              <span className="tabular block text-2xl font-semibold tracking-tight">{t.value}</span>
              <span className="block truncate text-xs text-muted"><b className="font-medium text-fg">{t.label}</b> · {t.hint}</span>
            </span>
          </motion.button>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented value={tab} onChange={v => { setTab(v); setFilter('all') }} label="Sección de usuarios" options={[
          { value: 'requests', label: `Solicitudes${requests.length ? ` (${requests.length})` : ''}`, icon: Inbox },
          { value: 'staff', label: 'Personal', icon: Users },
          { value: 'students', label: 'Estudiantes', icon: GraduationCap },
        ]} />
        {tab !== 'requests' && (
          <div className="flex flex-wrap items-center gap-2">
            <Segmented value={filter} onChange={setFilter} label="Filtrar por estado" options={[{ value: 'all', label: 'Todos' }, { value: 'active', label: 'Con acceso' }, { value: 'blocked', label: 'Bloqueados' }]} />
            <label className="relative">
              <span className="sr-only">Buscar por nombre, correo o código</span>
              <Search size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted" />
              <input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Buscar nombre o correo" className={cn(inputCls, 'w-60 pl-9')} />
            </label>
          </div>
        )}
      </div>

      {tab === 'requests' && (
        <section aria-label="Solicitudes de acceso" className="space-y-3">
          <p className="text-sm text-muted">Estas personas confirmaron su correo y crearon su contraseña. No pueden entrar hasta que apruebes su solicitud y elijas su rol.</p>
          <AnimatePresence initial={false}>
            {requests.map(u => <RequestCard key={u.id} user={u}
              onApprove={async role => { const r = await actions.approveRequest(u.id, role); if (r.ok) toast.success(`${u.name} ya puede entrar como ${STAFF_ROLES[role].label}. Le avisamos por correo.`); else toast.error(r.error) }}
              onReject={() => setConfirm({ title: `¿Rechazar la solicitud de ${u.name}?`, description: <>No podrá entrar a BiblioQR y le avisaremos por correo. Si fue un error, podrá enviar una nueva solicitud.</>, confirmLabel: 'Rechazar solicitud', danger: true, run: () => actions.rejectRequest(u.id), success: 'Solicitud rechazada.' })} />)}
          </AnimatePresence>
          {!requests.length && <Card><EmptyState icon={Inbox} title="No hay solicitudes pendientes." description="Cuando alguien del personal pida acceso desde la pestaña «Personal → Solicitar acceso», aparecerá aquí para que lo apruebes." /></Card>}
        </section>
      )}

      {tab !== 'requests' && (
        <section aria-label={tab === 'staff' ? 'Personal' : 'Estudiantes'} className="space-y-2">
          <AnimatePresence initial={false}>
            {list.map(u => {
              const self = u.id === me?.id
              const activeLoans = loans.filter(l => l.userId === u.id && !l.returnedAt).length
              const owed = fines.filter(f => f.userId === u.id && f.status === 'pending').reduce((sum, f) => sum + f.amount, 0)
              const blockedNow = u.status === 'blocked'
              return (
                <motion.div key={u.id} layout initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                  <Card className={cn('flex flex-wrap items-center gap-4 p-4', blockedNow && 'opacity-80')}>
                    <Avatar name={u.name} size={42} />
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-2 font-medium">{u.name}{self && <Badge tone="primary">Tú</Badge>}
                        {u.role !== 'student' && <Badge tone={u.role === 'admin' ? 'primary' : 'neutral'}>{STAFF_ROLES[u.role].label}</Badge>}
                        <Badge tone={blockedNow ? 'bad' : 'ok'} dot>{blockedNow ? 'Sin acceso' : 'Con acceso'}</Badge></p>
                      <p className="truncate text-sm text-muted">{u.email}</p>
                      <p className="mt-0.5 text-xs text-muted">Último ingreso {ago(u.lastAccess)}{u.role === 'student' && <> · {activeLoans} préstamo{activeLoans === 1 ? '' : 's'} activo{activeLoans === 1 ? '' : 's'}{owed > 0 && <span className="text-bad"> · debe {money(owed)}</span>}</>}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {u.role !== 'student' && !self && (
                        <Button size="sm" variant="secondary" onClick={() => {
                          const next: StaffRole = u.role === 'admin' ? 'librarian' : 'admin'
                          setConfirm({ title: `¿Cambiar a ${u.name} a ${STAFF_ROLES[next].label}?`, description: <>{STAFF_ROLES[next].description} El cambio se aplica en su próximo ingreso.</>, confirmLabel: `Sí, hacerlo ${STAFF_ROLES[next].label}`, run: () => bulk(u, { type: 'role', role: next }), success: `${u.name} ahora es ${STAFF_ROLES[next].label}.` })
                        }}>{u.role === 'admin' ? <BookOpenCheck size={15} /> : <ShieldCheck size={15} />}Hacer {u.role === 'admin' ? 'bibliotecario' : 'administrador'}</Button>
                      )}
                      <Button size="sm" variant="ghost" title="La persona deberá crear una nueva contraseña con un código enviado a su correo." onClick={() => setConfirm({ title: `¿Pedir a ${u.name} una nueva contraseña?`, description: <>Su contraseña actual dejará de funcionar. Para volver a entrar deberá usar «¿Olvidaste tu contraseña?» y recibirá un código en <b>{u.email}</b>.</>, confirmLabel: 'Sí, pedir nueva contraseña', run: () => bulk(u, { type: 'reset' }), success: 'Listo. Deberá crear una nueva contraseña al ingresar.' })}><KeyRound size={15} />Nueva contraseña</Button>
                      {!self && (blockedNow
                        ? <Button size="sm" variant="secondary" onClick={() => setConfirm({ title: `¿Devolver el acceso a ${u.name}?`, description: 'Podrá volver a entrar a BiblioQR con su correo y contraseña.', confirmLabel: 'Devolver acceso', run: () => bulk(u, { type: 'activate' }), success: `${u.name} vuelve a tener acceso.` })}><LockOpen size={15} />Devolver acceso</Button>
                        : <Button size="sm" variant="danger" onClick={() => setConfirm({ title: `¿Quitar el acceso a ${u.name}?`, description: <>Se cerrará su sesión y no podrá entrar hasta que le devuelvas el acceso. Su historial de préstamos se conserva.</>, confirmLabel: 'Quitar acceso', danger: true, run: () => bulk(u, { type: 'block' }), success: `${u.name} ya no puede entrar.` })}><Lock size={15} />Quitar acceso</Button>)}
                    </div>
                  </Card>
                </motion.div>
              )
            })}
          </AnimatePresence>
          {!list.length && <Card><EmptyState icon={tab === 'staff' ? Users : GraduationCap} title={term || filter !== 'all' ? 'Nadie coincide con la búsqueda.' : tab === 'staff' ? 'Aún no hay personal.' : 'Aún no hay estudiantes.'}
            description={tab === 'staff' ? 'El personal se une pidiendo acceso desde la pantalla de inicio; tú lo apruebas en «Solicitudes».' : 'Los estudiantes se registran solos con su correo institucional.'} /></Card>}
        </section>
      )}

      <section className="space-y-3">
        <div><h2 className="text-lg font-semibold">Multas por cobrar</h2><p className="text-sm text-muted">Puedes perdonar una multa si hubo un error o una justificación válida. El cobro lo registra el bibliotecario en el mostrador.</p></div>
        {pendingFines.map(f => {
          const owner = users.find(u => u.id === f.userId)
          return (
            <Card key={f.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
              <span className="flex items-center gap-3">{owner && <Avatar name={owner.name} size={34} />}<span><b className="font-medium">{owner?.name ?? 'Usuario'}</b><span className="block text-xs text-muted">{f.days} día{f.days === 1 ? '' : 's'} de atraso</span></span></span>
              <span className="flex items-center gap-3"><span className="tabular font-semibold text-bad">{money(f.amount)}</span>
                <Button size="sm" variant="secondary" onClick={() => setConfirm({ title: `¿Perdonar la multa de ${owner?.name ?? 'este usuario'}?`, description: `Se anulará la deuda de ${money(f.amount)} y quedará registrado en la auditoría.`, confirmLabel: 'Perdonar multa', run: () => actions.waiveFine(f.id), success: 'Multa perdonada.' })}>Perdonar multa</Button></span>
            </Card>
          )
        })}
        {!pendingFines.length && <p className="flex items-center gap-2 text-sm text-muted"><Check size={16} className="text-ok" /> No hay multas pendientes.</p>}
      </section>

      <Dialog open={!!confirm} onOpenChange={open => { if (!open && !busy) setConfirm(null) }} title={confirm?.title ?? ''}>
        {confirm && <div className="space-y-5">
          <p className="text-sm text-muted">{confirm.description}</p>
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="secondary" disabled={busy} onClick={() => setConfirm(null)}>Cancelar</Button>
            <Button variant={confirm.danger ? 'danger' : 'primary'} disabled={busy} onClick={() => run(confirm)}>{confirm.confirmLabel}</Button>
          </div>
        </div>}
      </Dialog>
    </div>
  )

}

function RequestCard({ user, onApprove, onReject }: { user: User; onApprove: (role: StaffRole) => Promise<void>; onReject: () => void }) {
  const [role, setRole] = useState<StaffRole>(user.requestedRole === 'admin' ? 'admin' : 'librarian')
  const [busy, setBusy] = useState(false)
  const requested = user.requestedRole && user.requestedRole !== 'student' ? STAFF_ROLES[user.requestedRole].label : null
  const roles = useMemo(() => Object.entries(STAFF_ROLES) as [StaffRole, typeof STAFF_ROLES[StaffRole]][], [])
  return (
    <motion.div layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 40, transition: { duration: 0.25 } }}>
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-4 border-b border-line bg-warn/5 p-4">
          <Avatar name={user.name} size={46} />
          <div className="min-w-0 flex-1">
            <p className="font-semibold">{user.name}</p>
            <p className="truncate text-sm text-muted">{user.email}</p>
          </div>
          <div className="text-right text-xs text-muted">
            <Badge tone="warn"><Clock size={12} aria-hidden /> Pendiente</Badge>
            <p className="mt-1">Enviada {ago(user.requestedAt)}{requested && <> · pidió ser <b className="text-fg">{requested}</b></>}</p>
          </div>
        </div>
        <div className="space-y-4 p-4">
          <fieldset>
            <legend className="mb-2 text-sm font-medium">¿Qué rol le das?</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {roles.map(([value, r]) => (
                <label key={value} className={cn('flex cursor-pointer gap-3 rounded-xl border p-3 transition-colors', role === value ? 'border-primary bg-primary/5 ring-1 ring-primary' : 'border-line hover:border-line-strong')}>
                  <input type="radio" name={`role-${user.id}`} className="sr-only" checked={role === value} onChange={() => setRole(value)} />
                  <span className={cn('grid h-9 w-9 shrink-0 place-items-center rounded-lg', role === value ? 'bg-primary text-white' : 'bg-surface-2 text-muted')}><r.icon size={18} aria-hidden /></span>
                  <span><span className="block text-sm font-semibold">{r.label}</span><span className="block text-xs text-muted">{r.description}</span></span>
                </label>
              ))}
            </div>
          </fieldset>
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="ghost" disabled={busy} onClick={onReject}><UserX size={16} />Rechazar</Button>
            <Button disabled={busy} onClick={async () => { setBusy(true); await onApprove(role); setBusy(false) }}><UserCheck size={16} />Aprobar como {STAFF_ROLES[role].label}</Button>
          </div>
        </div>
      </Card>
    </motion.div>
  )
}
