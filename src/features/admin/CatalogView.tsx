import { useEffect, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { AlertTriangle, BookCopy, BookPlus, Download, FileUp, ImageIcon, Layers, MapPin, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { BookCover } from '../../components/BookCover'
import { Dialog } from '../../components/ui/overlays'
import { Badge, Button, Card, EmptyState, Segmented, cn, inputCls } from '../../components/ui/primitives'
import { FACULTIES, PAVILIONS } from '../../data/seed'
import { downloadCsv, parseCsv } from '../../lib/format'
import { availableCopies } from '../../lib/rules'
import type { Book, BookFormat, Condition, Copy, Faculty, Pavilion, Result } from '../../lib/types'
import { useLibrary, type BookInput } from '../../store/library'

const FORMATS: Record<BookFormat, string> = { fisico: 'Físico', digital: 'Digital', ambos: 'Físico y digital' }
const CONDITIONS: Record<Condition, { label: string; hint: string }> = {
  excelente: { label: 'Excelente', hint: 'Se puede prestar' },
  regular: { label: 'Regular', hint: 'Se puede prestar' },
  mantenimiento: { label: 'En reparación', hint: 'No se presta por ahora' },
  baja: { label: 'Dado de baja', hint: 'Retirado definitivamente' },
}
const COPY_STATUS: Record<Copy['status'], { label: string; tone: 'ok' | 'warn' | 'primary' }> = {
  available: { label: 'En estante', tone: 'ok' }, loaned: { label: 'Prestado', tone: 'warn' }, reserved: { label: 'Apartado para una reserva', tone: 'primary' },
}
const CSV_HEADERS = ['isbn', 'title', 'author', 'year', 'genre', 'faculties', 'synopsis', 'format', 'pages', 'pavilion', 'copies', 'coverUrl', 'editorial']
const emptyInput = (): BookInput => ({ isbn: '', title: '', author: '', editorial: '', year: new Date().getFullYear(), genre: '', faculties: [], synopsis: '', format: 'fisico', pages: 0, pavilion: 'A', copies: 1, coverUrl: '' })
type Filter = 'all' | 'available' | 'none'

function validate(input: BookInput): string | null {
  if (!input.title.trim()) return 'Escribe el título del libro.'
  if (!input.author.trim()) return 'Escribe el autor del libro.'
  if (!input.isbn.trim()) return 'Escribe el ISBN (está en la contraportada o en la página de créditos).'
  if (!Number.isInteger(input.year) || input.year < 1 || input.year > new Date().getFullYear() + 1) return 'El año de publicación no es válido.'
  if (!Number.isInteger(input.pages) || input.pages < 0) return 'El número de páginas no es válido.'
  if (!Number.isInteger(input.copies) || input.copies < 0 || input.copies > 1000 || (input.format !== 'digital' && input.copies < 1)) return 'Un libro físico necesita al menos 1 ejemplar (máximo 1000).'
  if (!(input.format in FORMATS) || !(input.pavilion in PAVILIONS)) return 'Formato o sala no válidos.'
  if (input.faculties.some((f) => !FACULTIES.includes(f))) return 'Facultad no reconocida.'
  if (input.coverUrl) { try { if (!['https:', 'http:'].includes(new URL(input.coverUrl).protocol)) return 'El enlace de la portada debe empezar con http o https.' } catch { return 'El enlace de la portada no es válido.' } }
  return null
}

export function CatalogView() {
  const { books, focusBookId, actions, user } = useLibrary()
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [input, setInput] = useState<BookInput | null>(null)
  const [editingId, setEditingId] = useState<string>()
  const [copiesOf, setCopiesOf] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<Book | null>(null)
  const [busy, setBusy] = useState(false)
  const [importing, setImporting] = useState(false)
  const file = useRef<HTMLInputElement>(null)
  const notify = async (pending: Promise<Result<unknown>>, text: string) => { const r = await pending; if (!r.ok) { toast.error(r.error); return false } toast.success(text); return true }
  const edit = (book: Book) => { setEditingId(book.id); setInput({ isbn: book.isbn, title: book.title, author: book.author, editorial: book.editorial ?? '', year: book.year, genre: book.genre, faculties: [...book.faculties], synopsis: book.synopsis, format: book.format, pages: book.pages, pavilion: book.location.pavilion, copies: book.copies.length, coverUrl: book.coverUrl ?? '' }) }
  useEffect(() => { if (focusBookId) { const b = books.find((b) => b.id === focusBookId); if (b) edit(b); actions.focusBook(null) } }, [focusBookId, books, actions])

  const importFile = async (source: File) => {
    setImporting(true)
    try {
      if (source.size > 5 * 1024 * 1024) throw new Error('El archivo debe pesar como máximo 5 MB.')
      const [headers, ...rows] = parseCsv(await source.text())
      if (!headers || !rows.length) throw new Error('El archivo no tiene libros.')
      if (CSV_HEADERS.slice(0, -2).some((h) => !headers.includes(h))) throw new Error(`Faltan columnas. Descarga la plantilla y úsala como base.`)
      const inputs = rows.map((cells, i) => {
        const get = (key: string) => cells[headers.indexOf(key)]?.trim() ?? ''
        const next: BookInput = { isbn: get('isbn'), title: get('title'), author: get('author'), editorial: get('editorial'), year: Number(get('year')), genre: get('genre'), faculties: get('faculties').split('|').filter(Boolean) as Faculty[], synopsis: get('synopsis'), format: get('format') as BookFormat, pages: Number(get('pages')), pavilion: get('pavilion') as Pavilion, copies: Number(get('copies')), coverUrl: get('coverUrl') }
        const error = validate(next)
        if (error) throw new Error(`Fila ${i + 2}: ${error}`)
        return next
      })
      const r = await actions.importBooks(inputs)
      if (r.ok) toast.success(`${r.data.created} libros añadidos${r.data.skipped ? `; ${r.data.skipped} ya existían` : ''}.`)
      else toast.error(r.error)
    } catch (error) { toast.error(error instanceof Error ? error.message : 'No se pudo leer el archivo.') }
    finally { setImporting(false); if (file.current) file.current.value = '' }
  }

  const term = query.trim().toLocaleLowerCase()
  const visible = books
    .filter((b) => !term || `${b.title} ${b.author} ${b.isbn} ${b.genre}`.toLocaleLowerCase().includes(term))
    .filter((b) => filter === 'all' || (filter === 'available' ? availableCopies(b).length > 0 : b.format !== 'digital' && availableCopies(b).length === 0))
    .sort((a, b) => a.title.localeCompare(b.title, 'es'))
  const copyBook = books.find(b => b.id === copiesOf) ?? null
  const totalCopies = books.reduce((n, b) => n + b.copies.length, 0)

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Libros</h1>
          <p className="mt-1 text-sm text-muted">{books.length} títulos · {totalCopies} ejemplares físicos. Añade, corrige o retira libros del catálogo{user?.role === 'librarian' ? ' de la biblioteca' : ''}.</p>
        </div>
        <Button size="lg" onClick={() => { setEditingId(undefined); setInput(emptyInput()) }}><BookPlus size={18} />Añadir libro</Button>
      </header>

      <div className="flex flex-wrap items-center gap-3">
        <label className="relative min-w-64 flex-1">
          <span className="sr-only">Buscar por título, autor o ISBN</span>
          <Search size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted" />
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar por título, autor o ISBN" className={cn(inputCls, 'pl-9')} />
        </label>
        <Segmented value={filter} onChange={setFilter} label="Filtrar libros" options={[{ value: 'all', label: 'Todos' }, { value: 'available', label: 'Con ejemplares libres' }, { value: 'none', label: 'Agotados' }]} />
        <details className="relative">
          <summary className="flex h-10 cursor-pointer list-none items-center gap-2 rounded-xl border border-line-strong bg-surface px-4 text-sm font-medium hover:bg-surface-2"><FileUp size={16} />Varios a la vez</summary>
          <div className="absolute right-0 z-20 mt-2 w-72 space-y-2 rounded-2xl border border-line bg-surface p-4 shadow-pop">
            <p className="text-sm text-muted">Para cargar muchos libros: descarga la plantilla, llénala en Excel y súbela como CSV.</p>
            <Button variant="secondary" className="w-full" onClick={() => downloadCsv('plantilla-libros.csv', [CSV_HEADERS])}><Download size={16} />Descargar plantilla</Button>
            <Button className="w-full" disabled={importing} onClick={() => file.current?.click()}><FileUp size={16} />{importing ? 'Cargando…' : 'Subir archivo CSV'}</Button>
          </div>
        </details>
        <input ref={file} type="file" accept=".csv,text/csv" className="sr-only" aria-label="Archivo CSV de libros" onChange={(e) => { const source = e.target.files?.[0]; if (source) void importFile(source) }} />
      </div>

      {visible.length ? (
        <motion.ul layout className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          <AnimatePresence initial={false}>
            {visible.map((book) => {
              const free = availableCopies(book).length
              const digital = book.format === 'digital'
              return (
                <motion.li key={book.id} layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95 }} className="group">
                  <button type="button" onClick={() => edit(book)} className="relative block w-full text-left" aria-label={`Editar ${book.title}`}>
                    <BookCover book={book} className="w-full transition-transform duration-300 group-hover:-translate-y-1 group-hover:shadow-[0_18px_30px_-12px_rgb(15_23_42/0.55)]" />
                    <span className={cn('absolute top-2 left-2 rounded-full px-2 py-0.5 text-[11px] font-semibold shadow-sm backdrop-blur', digital ? 'bg-sky-500/90 text-white' : free ? 'bg-emerald-500/90 text-white' : 'bg-rose-500/90 text-white')}>
                      {digital ? 'Digital' : free ? `${free} libre${free === 1 ? '' : 's'}` : 'Agotado'}
                    </span>
                    <span className="absolute inset-x-2 bottom-2 flex justify-center gap-1.5 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 max-md:hidden">
                      <span className="rounded-lg bg-black/70 px-2.5 py-1 text-xs font-medium text-white backdrop-blur"><Pencil size={12} className="mr-1 inline" />Editar</span>
                    </span>
                  </button>
                  <div className="mt-2.5 space-y-1">
                    <p className="line-clamp-2 text-[14px] leading-snug font-semibold">{book.title}</p>
                    <p className="truncate text-xs text-muted">{book.author} · {book.year}</p>
                    <div className="flex items-center gap-1 pt-1">
                      {!digital && <Button size="sm" variant="secondary" className="h-7 px-2 text-xs" onClick={() => setCopiesOf(book.id)}><Layers size={13} />{book.copies.length} ejemplar{book.copies.length === 1 ? '' : 'es'}</Button>}
                      <Button size="icon" variant="ghost" className="h-7 w-7" aria-label={`Editar ${book.title}`} onClick={() => edit(book)}><Pencil size={14} /></Button>
                      <Button size="icon" variant="ghost" className="h-7 w-7 hover:text-bad" aria-label={`Eliminar ${book.title}`} onClick={() => setDeleting(book)}><Trash2 size={14} /></Button>
                    </div>
                  </div>
                </motion.li>
              )
            })}
          </AnimatePresence>
        </motion.ul>
      ) : (
        <Card><EmptyState icon={BookCopy} title={books.length ? 'Ningún libro coincide.' : 'Aún no hay libros.'} description={books.length ? 'Prueba con otra palabra o quita el filtro.' : 'Pulsa «Añadir libro» para registrar el primero.'}
          action={!books.length && <Button onClick={() => { setEditingId(undefined); setInput(emptyInput()) }}><BookPlus size={16} />Añadir libro</Button>} /></Card>
      )}

      <BookEditor input={input} editing={editingId ? books.find(b => b.id === editingId) : undefined} busy={busy} onChange={setInput} onClose={() => setInput(null)}
        onSubmit={async (value) => {
          const error = validate(value)
          if (error) { toast.error(error); return }
          setBusy(true)
          const ok = await notify(actions.saveBook(value, editingId), editingId ? 'Cambios guardados.' : `«${value.title}» se añadió al catálogo.`)
          setBusy(false)
          if (ok) setInput(null)
        }} />

      <Dialog open={!!copyBook} onOpenChange={(open) => { if (!open) setCopiesOf(null) }} title={copyBook ? `Ejemplares de «${copyBook.title}»` : ''} description="Cada ejemplar es una copia física con su propio código. Marca su estado físico para que no se preste uno dañado." className="max-w-2xl">
        {copyBook && <div className="space-y-3">
          {copyBook.copies.map((copy, i) => (
            <div key={copy.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-line p-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-surface-2 text-sm font-semibold text-muted">{i + 1}</span>
              <div className="min-w-0 flex-1">
                <p className="font-mono text-[13px]">{copy.id}</p>
                <Badge tone={COPY_STATUS[copy.status].tone} dot>{COPY_STATUS[copy.status].label}</Badge>
              </div>
              <label className="text-xs text-muted">Estado físico
                <select className={cn(inputCls, 'mt-1 h-9 w-48')} value={copy.condition} disabled={copy.status !== 'available'}
                  title={copy.status !== 'available' ? 'Espera a que vuelva al estante para cambiar su estado.' : undefined}
                  onChange={(e) => notify(actions.setCopyCondition(copy.id, e.target.value as Condition), 'Estado del ejemplar actualizado.')}>
                  {Object.entries(CONDITIONS).map(([value, c]) => <option key={value} value={value}>{c.label} — {c.hint}</option>)}
                </select>
              </label>
            </div>
          ))}
          <Button variant="secondary" className="w-full" onClick={() => notify(actions.addCopy(copyBook.id), 'Se añadió un ejemplar nuevo.')}><Plus size={16} />Añadir otro ejemplar</Button>
        </div>}
      </Dialog>

      <Dialog open={!!deleting} onOpenChange={(open) => { if (!open) setDeleting(null) }} title="¿Eliminar este libro del catálogo?">
        {deleting && <div className="space-y-5">
          <div className="flex gap-4">
            <BookCover book={deleting} className="w-20 shrink-0" />
            <div className="text-sm"><p className="font-semibold">{deleting.title}</p><p className="text-muted">{deleting.author}</p>
              <p className="mt-2 text-muted">Se quitarán la ficha y sus {deleting.copies.length} ejemplar{deleting.copies.length === 1 ? '' : 'es'}. Esta acción no se puede deshacer.</p></div>
          </div>
          <p className="flex gap-2 rounded-xl bg-warn/12 p-3 text-xs text-warn"><AlertTriangle size={16} className="shrink-0" />Si el libro ya se prestó o reservó alguna vez, no se puede eliminar porque su historial debe conservarse. En ese caso, marca sus ejemplares como «Dado de baja».</p>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setDeleting(null)}>Cancelar</Button>
            <Button variant="danger" onClick={async () => { if (await notify(actions.deleteBook(deleting.id), 'Libro eliminado del catálogo.')) setDeleting(null) }}><Trash2 size={16} />Eliminar libro</Button>
          </div>
        </div>}
      </Dialog>
    </div>
  )
}

function Labeled({ label, hint, children, className }: { label: string; hint?: string; children: ReactNode; className?: string }) {
  return <label className={cn('block', className)}><span className="mb-1.5 block text-[13px] font-medium">{label}</span>{children}{hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}</label>
}

function BookEditor({ input, editing, busy, onChange, onClose, onSubmit }: { input: BookInput | null; editing?: Book; busy: boolean; onChange: (i: BookInput) => void; onClose: () => void; onSubmit: (i: BookInput) => void }) {
  const set = <K extends keyof BookInput>(key: K, value: BookInput[K]) => { if (input) onChange({ ...input, [key]: value }) }
  // The preview only changes when the ISBN/link look complete, so it does not flicker while typing.
  const [preview, setPreview] = useState({ isbn: '', coverUrl: '' })
  useEffect(() => {
    if (!input) return
    const t = setTimeout(() => setPreview({ isbn: input.isbn.replace(/[^0-9Xx]/g, ''), coverUrl: input.coverUrl ?? '' }), 500)
    return () => clearTimeout(t)
  }, [input?.isbn, input?.coverUrl]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Dialog open={!!input} onOpenChange={(open) => { if (!open && !busy) onClose() }} title={editing ? 'Editar libro' : 'Añadir libro'} description={editing ? 'Corrige los datos y pulsa «Guardar cambios».' : 'Completa la ficha. La portada aparece sola cuando escribes un ISBN conocido.'} className="max-w-3xl">
      {input && <form className="grid gap-6 md:grid-cols-[200px_1fr]" onSubmit={(e) => { e.preventDefault(); onSubmit(input) }}>
        <div className="space-y-3">
          <BookCover key={preview.isbn + preview.coverUrl} book={{ title: input.title || 'Título del libro', author: input.author || 'Autor', isbn: preview.isbn, coverUrl: preview.coverUrl || undefined }} className="mx-auto w-40 md:w-full" />
          <p className="flex gap-1.5 text-xs text-muted"><ImageIcon size={14} className="mt-0.5 shrink-0" />Si la portada no aparece, busca la imagen en internet, cópiala con «Copiar dirección de imagen» y pégala abajo.</p>
          <input className={cn(inputCls, 'h-9 text-xs')} placeholder="Enlace de la portada (opcional)" value={input.coverUrl ?? ''} onChange={(e) => set('coverUrl', e.target.value.trim())} aria-label="Enlace de la portada" />
        </div>
        <div className="space-y-4">
          <Labeled label="Título *"><input className={inputCls} required autoFocus value={input.title} onChange={(e) => set('title', e.target.value)} /></Labeled>
          <div className="grid gap-4 sm:grid-cols-2">
            <Labeled label="Autor *"><input className={inputCls} required value={input.author} onChange={(e) => set('author', e.target.value)} /></Labeled>
            <Labeled label="Editorial"><input className={inputCls} maxLength={150} value={input.editorial ?? ''} onChange={(e) => set('editorial', e.target.value)} /></Labeled>
            <Labeled label="ISBN *" hint="Código de 10 o 13 dígitos del libro."><input className={inputCls} required inputMode="numeric" value={input.isbn} onChange={(e) => set('isbn', e.target.value)} /></Labeled>
            <Labeled label="Tema o género" hint="Ej.: Matemática, Novela, Derecho."><input className={inputCls} value={input.genre} onChange={(e) => set('genre', e.target.value)} /></Labeled>
            <Labeled label="Año de publicación"><input type="number" className={inputCls} min={1} max={new Date().getFullYear() + 1} value={input.year} onChange={(e) => set('year', e.target.valueAsNumber)} /></Labeled>
            <Labeled label="Páginas"><input type="number" className={inputCls} min={0} value={input.pages} onChange={(e) => set('pages', e.target.valueAsNumber)} /></Labeled>
          </div>
          <div>
            <span className="mb-1.5 block text-[13px] font-medium">Formato</span>
            <Segmented value={input.format} onChange={(v) => set('format', v)} label="Formato" options={Object.entries(FORMATS).map(([value, label]) => ({ value: value as BookFormat, label }))} />
          </div>
          {input.format !== 'digital' && <div className="grid gap-4 sm:grid-cols-2">
            <Labeled label="¿En qué sala va?"><select className={inputCls} value={input.pavilion} onChange={(e) => set('pavilion', e.target.value as Pavilion)}>{Object.entries(PAVILIONS).map(([key, p]) => <option key={key} value={key}>{p.name} · {p.area}</option>)}</select></Labeled>
            <Labeled label="Ejemplares físicos" hint={editing ? 'Para añadir más, usa el botón «ejemplares» del libro.' : '¿Cuántas copias tiene la biblioteca?'}>
              <input type="number" className={inputCls} min={1} max={1000} disabled={!!editing} value={input.copies} onChange={(e) => set('copies', e.target.valueAsNumber)} />
            </Labeled>
          </div>}
          <div>
            <span className="mb-1.5 flex items-center gap-1.5 text-[13px] font-medium"><MapPin size={14} />¿Para qué facultades es útil?</span>
            <div className="flex flex-wrap gap-2">{FACULTIES.map((f) => {
              const on = input.faculties.includes(f)
              return <button key={f} type="button" aria-pressed={on} onClick={() => set('faculties', on ? input.faculties.filter((v) => v !== f) : [...input.faculties, f])}
                className={cn('rounded-full border px-3 py-1.5 text-xs font-medium transition-colors', on ? 'border-primary bg-primary text-white' : 'border-line-strong text-muted hover:text-fg')}>{f}</button>
            })}</div>
          </div>
          <Labeled label="Resumen" hint="Unas líneas sobre de qué trata. Lo verán los estudiantes."><textarea className={cn(inputCls, 'h-24 py-2')} value={input.synopsis} onChange={(e) => set('synopsis', e.target.value)} /></Labeled>
          <div className="flex justify-end gap-2 border-t border-line pt-4">
            <Button variant="secondary" disabled={busy} onClick={onClose}>Cancelar</Button>
            <Button type="submit" disabled={busy}>{editing ? 'Guardar cambios' : 'Añadir al catálogo'}</Button>
          </div>
        </div>
      </form>}
    </Dialog>
  )
}
