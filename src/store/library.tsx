import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { homeView } from '../lib/access'
import { api } from '../lib/api'
import { applyPolicy } from '../lib/rules'
import type { AccessState, AuditEntry, AuthOutcome, Book, CodePurpose, StaffRole, Condition, Faculty, Fine, Loan, Pavilion, PickupMethod, Reservation, Result, Role, User } from '../lib/types'

export interface State {
  users: User[]
  books: Book[]
  loans: Loan[]
  reservations: Reservation[]
  incidencias: { id: string; usuarioId: string; tipo: string; descripcion: string; estado: string }[]
  avisos: { id: string; usuarioId: string; asunto: string; mensaje: string; estado: string }[]
  fines: Fine[]
  audit: AuditEntry[]
  wishlist: Record<string, string[]>
  sessionUserId: string | null
  view: string
  /** Libro en foco: abre la ficha (estudiante), lo ubica en el mapa
   *  (bibliotecario) o abre su edición (admin). */
  focusBookId: string | null
  /** Reservation cart: books the student picked, confirmed together later. */
  cart: string[]
  cartOpen: boolean
}

export interface BookInput {
  isbn: string
  title: string
  editorial?: string
  author: string
  year: number
  genre: string
  faculties: Faculty[]
  synopsis: string
  pages: number
  pavilion: Pavilion
  copies: number
  coverUrl?: string
}

export interface Receipt {
  receipts?: Receipt[]
  kind: 'loan' | 'return'
  loan: Loan
  user: User
  book: Book
  fine: Fine | null
  at: number
}

export type UserBulkOp = { type: 'activate' } | { type: 'block' } | { type: 'reset' } | { type: 'role'; role: StaffRole }


const emptyState: State = { users: [], books: [], loans: [], reservations: [], fines: [], incidencias: [], avisos: [], audit: [], wishlist: {}, sessionUserId: null, view: 'inicio', focusBookId: null, cart: [], cartOpen: false }
const cartKey = (userId: string) => 'biblioqr-cart-' + userId
const loadCart = (userId: string): string[] => { try { const v = JSON.parse(localStorage.getItem(cartKey(userId)) ?? '[]'); return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [] } catch { return [] } }
const saveCart = (userId: string | null, cart: string[]) => { if (userId) try { localStorage.setItem(cartKey(userId), JSON.stringify(cart)) } catch { /* storage full or blocked: cart lives in memory */ } }

export function createActions(get: () => State, set: (next: State) => void, onRefresh?: (session: string | null, status: 'loading' | 'ready' | 'error') => void) {
  const refresh = async () => {
    const session = get().sessionUserId
    onRefresh?.(session, 'loading')
    try {
      const [state, configuration] = await Promise.all([api<Omit<State, 'wishlist' | 'sessionUserId' | 'view' | 'focusBookId'>>('/state'), api<{policy: Parameters<typeof applyPolicy>[0]}>('/policy')])
      if (get().sessionUserId !== session) return
      applyPolicy(configuration.policy)
      set({ ...get(), ...state })
      onRefresh?.(session, 'ready')
    } catch (error) {
      if (get().sessionUserId === session) onRefresh?.(session, 'error')
      throw error
    }
  }
  const mutate = async <T,>(path: string, method: string, body: unknown, extract: (response: any) => T): Promise<Result<T>> => {
    try {
      const response = await api(path, { method, body })
      const data = extract(response)
      try { await refresh() } catch { toast.error('Operación guardada; no se pudo actualizar la vista. Recarga la página.') }
      return { ok: true, data }
    } catch (error) { return { ok: false, error: error instanceof Error ? error.message : 'No se pudo completar la operación.' } }
  }
  const nothing = () => undefined
  const fail = (error: unknown, fallback: string) => ({ ok: false as const, error: error instanceof Error ? error.message : fallback })
  /** Calls any sign-in endpoint: opens the session, or reports the status of a pending staff request. */
  const signIn = async (path: string, body: Record<string, string>): Promise<Result<AuthOutcome>> => {
    try {
      const response = await api<{ user?: User; status?: AccessState; name?: string; email?: string; requestedAt?: number | null }>(path, { method: 'POST', body })
      if (!response.user) return { ok: true, data: { kind: 'status', status: response.status ?? 'pendiente', name: response.name ?? '', email: response.email ?? '', requestedAt: response.requestedAt ?? null } }
      const user = response.user
      set({ ...emptyState, users: [user], sessionUserId: user.id, view: homeView(user.role), cart: loadCart(user.id) })
      try { await refresh() } catch { toast.error('Sesión iniciada; no se pudieron cargar los datos. Recarga la página.') }
      return { ok: true, data: { kind: 'session', user } }
    } catch (error) { return fail(error, 'No se pudo iniciar sesión.') }
  }
  const post = async <T,>(path: string, body: unknown, fallback: string): Promise<Result<T>> => {
    try { return { ok: true, data: await api<T>(path, { method: 'POST', body }) } } catch (error) { return fail(error, fallback) }
  }
  return {
    refresh,
    async restore() {
      try {
        const { user } = await api<{user: User}>('/me')
        set({ ...get(), users: [user], sessionUserId: user.id, view: homeView(user.role), cart: loadCart(user.id) })
        try { await refresh() } catch (error) { if (user.role !== 'librarian') throw error; toast.error('No se pudieron actualizar los datos.') }
      } catch { set({ ...emptyState }) }
    },
    login: (identifier: string, password: string) => signIn('/auth/login', { identifier, password }),
    /** Student: «password» when the account is active, «code» when the first-time code was sent. */
    studentStart: (email: string) => post<{ next: 'password' | 'code'; resendInSeconds?: number }>('/auth/student/start', { email }, 'No se pudo continuar.'),
    studentActivate: (email: string, otp: string, password: string) => signIn('/auth/student/activate', { email, otp, password }),
    checkCode: (email: string, purpose: CodePurpose, otp: string) => post<{ ok: true }>('/auth/code/check', { email, purpose, otp }, 'No se pudo validar el código.'),
    sendPasswordCode: (email: string) => post<{ resendInSeconds: number }>('/auth/password/send-code', { email }, 'No se pudo enviar el código.'),
    resetPassword: (email: string, otp: string, password: string) => signIn('/auth/password/reset', { email, otp, password }),
    staffRequestStart: (email: string, name: string, role: StaffRole) => post<{ resendInSeconds: number }>('/auth/staff/request/start', { email, name, role }, 'No se pudo enviar el código.'),
    staffRequest: (email: string, otp: string, name: string, role: StaffRole, password: string) => signIn('/auth/staff/request', { email, otp, name, role, password }),
    async logout() {
      try { await api('/auth/logout', { method: 'POST', body: {} }); set({ ...emptyState }) }
      catch (error) { toast.error(error instanceof Error ? error.message : 'No se pudo cerrar sesión.') }
    },
    async switchRole(_role: Role) {
      if (import.meta.env.VITE_DEMO_MODE !== 'true') return
      try { await api('/auth/logout', { method: 'POST', body: {} }) } catch { /* A missing session already requires authentication. */ }
      set({ ...emptyState })
      toast('Ingresa las credenciales de la cuenta del rol que deseas probar.')
    },
    setCart(cart: string[]) { const s = get(); const next = [...new Set(cart)]; saveCart(s.sessionUserId, next); set({ ...s, cart: next }) },
    openCart(open: boolean) { set({ ...get(), cartOpen: open, focusBookId: open ? null : get().focusBookId }) },
    navigate(view: string) { set({ ...get(), view, focusBookId: null }) },
    focusBook(bookId: string | null, view?: string) { set({ ...get(), focusBookId: bookId, view: view ?? get().view }) },
    toggleWishlist(bookId: string) {
      const s = get(); const id = s.sessionUserId
      if (!id) return false
      const list = s.wishlist[id] ?? []; const added = !list.includes(bookId)
      set({ ...s, wishlist: { ...s.wishlist, [id]: added ? [bookId, ...list] : list.filter(b => b !== bookId) } })
      return added
    },
    reserve: (bookIds: string[], pickupAt: number, method: PickupMethod) => mutate<Reservation>('/reservations', 'POST', { bookIds, pickupAt, method }, r => ({ ...r.reservation, qrToken: r.qrToken })),
    cancelReservation: (id: string) => mutate('/reservations/'+encodeURIComponent(id), 'DELETE', {}, nothing),
    renewLoan: (id: string) => mutate<Loan>('/loans/'+encodeURIComponent(id)+'/renew', 'POST', {}, r => r.loan),
    checkout: (userId: string, copyId: string) => mutate<Receipt>('/circulation/checkout', 'POST', { userCode: get().users.find(u => u.id === userId)?.code ?? userId, copyId }, r => r),
    deliverReservation: (qrToken: string) => mutate<Receipt>('/circulation/scan', 'POST', { qrToken }, r => r),
    checkin: (copyId: string) => mutate<Receipt>('/circulation/checkin', 'POST', { copyId }, r => r),
    markReservationReady: (id: string) => mutate('/reservations/'+encodeURIComponent(id)+'/ready', 'POST', {}, nothing),
    reportIncident: (loanId: string, tipo: string, descripcion: string) => mutate('/incidencias', 'POST', { loanId, tipo, descripcion }, nothing),
    readNotice: (id: string) => mutate('/avisos/'+id+'/leer', 'POST', {}, nothing),
    payFine: (id: string) => mutate('/fines/'+encodeURIComponent(id)+'/pay', 'POST', {}, nothing),
    waiveFine: (id: string) => mutate('/fines/'+encodeURIComponent(id)+'/waive', 'POST', {}, nothing),
    bulkUsers: (ids: string[], op: UserBulkOp) => mutate<number>('/admin/users/bulk', 'POST', { ids, op }, r => r.count),
    approveRequest: (id: string, role: StaffRole) => mutate<User>('/admin/requests/'+encodeURIComponent(id)+'/approve', 'POST', { role }, r => r.user),
    rejectRequest: (id: string) => mutate<User>('/admin/requests/'+encodeURIComponent(id)+'/reject', 'POST', {}, r => r.user),
    saveBook: (input: BookInput, id?: string) => mutate<Book>('/admin/books'+(id ? '/'+encodeURIComponent(id) : ''), id ? 'PUT' : 'POST', input, r => r.book),
    importBooks: (books: BookInput[]) => mutate<{created: number; skipped: number}>('/admin/books/import', 'POST', { books }, r => r),
    deleteBook: (id: string) => mutate('/admin/books/'+encodeURIComponent(id), 'DELETE', {}, nothing),
    addCopy: (id: string) => mutate('/admin/books/'+encodeURIComponent(id)+'/copies', 'POST', {}, nothing),
    setCopyCondition: (id: string, condition: Condition) => mutate('/admin/copies/'+encodeURIComponent(id), 'PATCH', { condition }, nothing),
  }
}
export type Actions = ReturnType<typeof createActions>
interface LibraryContext extends State { loading: boolean; refreshError: boolean; user: User | null; actions: Actions }
const Ctx = createContext<LibraryContext | null>(null)
export function LibraryProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>(() => ({ ...emptyState }))
  const [sync, setSync] = useState({ session: null as string | null, loaded: false, error: false })
  const ref = useRef(state)
  const actions = useMemo(() => createActions(() => ref.current, next => { ref.current = next; setState(next) }, (session, status) => {
    setSync(last => ({ session, loaded: status === 'ready' || (last.session === session && last.loaded), error: status === 'error' }))
  }), [])
  useEffect(() => { void actions.restore() }, [actions])
  useEffect(() => {
    if (!state.sessionUserId) return
    const timer = setInterval(() => { void actions.refresh().catch(() => {}) }, 20000)
    return () => clearInterval(timer)
  }, [actions, state.sessionUserId])
  const value = useMemo<LibraryContext>(() => ({ ...state, loading: !sync.error && (!sync.loaded || sync.session !== state.sessionUserId), refreshError: sync.error, user: state.users.find(u => u.id === state.sessionUserId) ?? null, actions }), [state, actions, sync])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
export function useLibrary() {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useLibrary debe usarse dentro de <LibraryProvider>')
  return ctx
}
export function useNow(intervalMs = 1000) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), intervalMs); return () => clearInterval(timer) }, [intervalMs])
  return now
}
