import { createContext, useContext, useSyncExternalStore } from 'react'
const mobileQuery = '(max-width: 767px)'
function subscribeMobile(update: () => void) {
  const media = window.matchMedia(mobileQuery)
  media.addEventListener('change', update)
  return () => media.removeEventListener('change', update)
}
export const useMobile = () => useSyncExternalStore(subscribeMobile, () => window.matchMedia(mobileQuery).matches, () => false)
export const bottomSheet = 'top-auto! bottom-0! left-0! w-full! max-w-none! translate-x-0! translate-y-0! rounded-b-none!'
export type ScanMode = 'loan' | 'return' | 'reservation'
/** El QR del ticket es un token firmado «datos.firma» (base64url); nunca coincide con
 *  un código de ejemplar ni de carnet, así que se reconoce en cualquier modo. */
export const isTicketToken = (code: string) => /^[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}$/.test(code)
export type ReservationGroup = 'pending' | 'ready' | 'closed'
export const modes = [
  { value: 'loan', label: 'Prestar libro', short: 'Prestar', key: 'F1', description: 'Un estudiante se lleva un libro en este momento.',
    steps: ['Escanea o escribe el carnet del estudiante y pulsa Enter.', 'Escanea el código de barras del libro.', 'Entrega el libro: la fecha de devolución aparece a la derecha.'] },
  { value: 'return', label: 'Recibir devolución', short: 'Devolver', key: 'F2', description: 'Un estudiante trae de vuelta un libro.',
    steps: ['Escanea el código de barras del libro que te entregan.', 'Si llegó tarde, el sistema calcula la multa automáticamente.', 'Deja el libro en el carrito para ponerlo en su estante.'] },
  { value: 'reservation', label: 'Entregar reserva', short: 'Entregar', key: 'F3', description: 'Un estudiante viene a recoger lo que reservó.',
    steps: ['Pide al estudiante que muestre el QR de su ticket.', 'Escanéalo con la cámara o con la pistola lectora.', 'Entrega los libros que aparecen en pantalla.'] },
] as const
export interface DeskRequest { mode?: ScanMode; group?: ReservationGroup; reservationId?: string }
export const DeskContext = createContext({ request: {} as DeskRequest, go: (_view: string, _request?: DeskRequest, _book?: string) => {} })
export const useDesk = () => useContext(DeskContext)
export function Shortcut({ children }: { children: string }) {
  return <kbd className="rounded-lg border border-current/25 px-1 font-mono text-xs max-md:hidden [@media(pointer:coarse)]:hidden">{children}</kbd>
}
