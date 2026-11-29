import { useState } from 'react'
import type { Reservation } from './types'

/** Orden de las listas de reservas. Por defecto, las más recientes primero. */
export type ReservationSort = 'recent' | 'oldest' | 'pickup'
export const RESERVATION_SORTS: { value: ReservationSort; label: string }[] = [
  { value: 'recent', label: 'Más recientes' },
  { value: 'oldest', label: 'Más antiguas' },
  { value: 'pickup', label: 'Hora de recojo' },
]
export function sortReservations(list: Reservation[], by: ReservationSort) {
  const created = (r: Reservation) => r.createdAt ?? Number(r.id) ?? 0
  return [...list].sort((a, b) => by === 'pickup' ? a.pickupAt - b.pickupAt : by === 'oldest' ? created(a) - created(b) : created(b) - created(a))
}
/** Recuerda en el dispositivo el orden elegido por cada pantalla. */
export function useReservationSort(key: string) {
  const storageKey = 'biblioqr-sort-' + key
  const [sort, setSortState] = useState<ReservationSort>(() => {
    try { const v = localStorage.getItem(storageKey); return RESERVATION_SORTS.some(s => s.value === v) ? v as ReservationSort : 'recent' } catch { return 'recent' }
  })
  const setSort = (v: ReservationSort) => { setSortState(v); try { localStorage.setItem(storageKey, v) } catch { /* sin almacenamiento: solo en memoria */ } }
  return [sort, setSort] as const
}
