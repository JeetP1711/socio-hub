import { useEffect, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Loader2, X } from 'lucide-react'
import { cn, initials, titleCase } from '@/lib/utils'

/* ───────── Button ───────── */
type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger'
  size?: 'sm' | 'md' | 'lg'
  loading?: boolean
}
export function Button({ variant = 'primary', size = 'md', loading, className, children, disabled, ...p }: BtnProps) {
  return (
    <button
      {...p}
      disabled={disabled || loading}
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-xl font-medium transition active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50',
        size === 'sm' && 'h-8 px-3 text-xs',
        size === 'md' && 'h-10 px-4 text-sm',
        size === 'lg' && 'h-12 px-6 text-[15px]',
        variant === 'primary' && 'bg-brand-500 text-ink-950 shadow-[0_0_0_1px_rgba(16,185,129,.4),0_8px_24px_-8px_rgba(16,185,129,.6)] hover:bg-brand-400',
        variant === 'secondary' && 'border border-zinc-200 bg-white hover:bg-zinc-50 dark:border-white/10 dark:bg-white/[0.04] dark:hover:bg-white/[0.08]',
        variant === 'ghost' && 'hover:bg-zinc-100 dark:hover:bg-white/[0.06]',
        variant === 'danger' && 'bg-red-500/10 text-red-600 hover:bg-red-500/20 dark:text-red-400',
        className,
      )}
    >
      {loading && <Loader2 className="size-4 animate-spin" />}
      {children}
    </button>
  )
}

/* ───────── Form fields ───────── */
export function Field({ label, hint, children, className }: { label: string; hint?: string; children: ReactNode; className?: string }) {
  return (
    <label className={cn('block space-y-1.5', className)}>
      <span className="text-xs font-medium text-zinc-600 dark:text-zinc-400">{label}</span>
      {children}
      {hint && <span className="block text-xs muted">{hint}</span>}
    </label>
  )
}
export const Input = ({ className, ...p }: InputHTMLAttributes<HTMLInputElement>) => <input {...p} className={cn('input', className)} />
export const Textarea = ({ className, ...p }: TextareaHTMLAttributes<HTMLTextAreaElement>) => (
  <textarea rows={3} {...p} className={cn('input resize-none', className)} />
)
export function Select({ className, options, placeholder, ...p }: SelectHTMLAttributes<HTMLSelectElement> & { options: (string | { value: string; label: string })[]; placeholder?: string }) {
  return (
    <select {...p} className={cn('input appearance-none pr-8', className)}>
      {placeholder !== undefined && <option value="">{placeholder}</option>}
      {options.map((o) =>
        typeof o === 'string' ? (
          <option key={o} value={o}>{titleCase(o)}</option>
        ) : (
          <option key={o.value} value={o.value}>{o.label}</option>
        ),
      )}
    </select>
  )
}

/** Read a <form> into a plain object; empty strings become null. */
export function formData(e: React.FormEvent<HTMLFormElement>) {
  e.preventDefault()
  const fd = new FormData(e.currentTarget)
  const out: Record<string, string | null> = {}
  fd.forEach((v, k) => (out[k] = String(v).trim() === '' ? null : String(v).trim()))
  return out
}

/* ───────── Layout bits ───────── */
export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {subtitle && <p className="mt-1 text-sm muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn('surface p-5', className)}>{children}</div>
}

const tones: Record<string, string> = {
  green: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 ring-emerald-500/20',
  amber: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 ring-amber-500/20',
  red: 'bg-red-500/10 text-red-600 dark:text-red-400 ring-red-500/20',
  blue: 'bg-sky-500/10 text-sky-600 dark:text-sky-400 ring-sky-500/20',
  violet: 'bg-violet-500/10 text-violet-600 dark:text-violet-400 ring-violet-500/20',
  zinc: 'bg-zinc-500/10 text-zinc-600 dark:text-zinc-400 ring-zinc-500/20',
}
const statusTone: Record<string, keyof typeof tones> = {
  paid: 'green', active: 'green', resolved: 'green', closed: 'zinc', inside: 'green', confirmed: 'green', left: 'zinc',
  pending: 'amber', partial: 'amber', expected: 'blue', waiting: 'amber', open: 'amber', assigned: 'blue', in_progress: 'violet',
  overdue: 'red', rejected: 'red', denied: 'red', cancelled: 'zinc', waived: 'zinc', critical: 'red', high: 'amber', medium: 'blue', low: 'zinc',
  admin: 'violet', committee: 'blue', resident: 'zinc', guard: 'amber', staff: 'zinc',
  owner_occupied: 'green', rented: 'blue', vacant: 'zinc',
}
export function Badge({ children, tone, className }: { children: ReactNode; tone?: keyof typeof tones; className?: string }) {
  const t = tone ?? statusTone[String(children)] ?? 'zinc'
  return (
    <span className={cn('inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset', tones[t], className)}>
      {typeof children === 'string' ? titleCase(children) : children}
    </span>
  )
}

export function Avatar({ name, className }: { name?: string | null; className?: string }) {
  return (
    <div className={cn('grid size-8 shrink-0 place-items-center rounded-full bg-gradient-to-br from-brand-400/30 to-brand-700/30 text-xs font-semibold text-brand-700 dark:text-brand-300', className)}>
      {initials(name)}
    </div>
  )
}

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cn('size-5 animate-spin text-brand-500', className)} />
}

export function Empty({ icon, title, text, action }: { icon?: ReactNode; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-6 py-14 text-center">
      {icon && <div className="mb-2 grid size-12 place-items-center rounded-2xl bg-brand-500/10 text-brand-500">{icon}</div>}
      <p className="font-medium">{title}</p>
      {text && <p className="max-w-sm text-sm muted">{text}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  )
}

export function Loading() {
  return (
    <div className="grid place-items-center py-20">
      <Spinner className="size-6" />
    </div>
  )
}

/* ───────── Table ───────── */
export type Col<T> = { key: string; label: string; render?: (row: T) => ReactNode; className?: string }
export function Table<T extends { id: string }>({ rows, cols, onRow, empty }: { rows: T[]; cols: Col<T>[]; onRow?: (r: T) => void; empty?: ReactNode }) {
  if (!rows.length) return <>{empty ?? <Empty title="Nothing here yet" />}</>
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b hairline text-left text-xs muted">
            {cols.map((c) => (
              <th key={c.key} className={cn('px-4 py-3 font-medium', c.className)}>{c.label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr
              key={r.id}
              onClick={onRow ? () => onRow(r) : undefined}
              className={cn('border-b hairline last:border-0 transition', onRow && 'cursor-pointer hover:bg-zinc-50 dark:hover:bg-white/[0.03]')}
            >
              {cols.map((c) => (
                <td key={c.key} className={cn('px-4 py-3 align-middle', c.className)}>
                  {c.render ? c.render(r) : String((r as Record<string, unknown>)[c.key] ?? '—')}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/* ───────── Modal / sheet ───────── */
export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [open, onClose])
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6">
          <motion.div
            className="absolute inset-0 bg-black/50 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.div
            role="dialog"
            aria-modal
            initial={{ opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 380, damping: 32 }}
            className={cn('surface relative max-h-[90vh] w-full overflow-y-auto rounded-b-none p-6 sm:rounded-2xl', wide ? 'sm:max-w-2xl' : 'sm:max-w-md')}
          >
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-lg font-semibold">{title}</h2>
              <button onClick={onClose} className="rounded-lg p-1.5 muted hover:bg-zinc-100 dark:hover:bg-white/[0.06]" aria-label="Close">
                <X className="size-4" />
              </button>
            </div>
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}

export function Tabs<T extends string>({ value, onChange, items }: { value: T; onChange: (v: T) => void; items: { value: T; label: string; count?: number }[] }) {
  return (
    <div className="inline-flex rounded-xl border hairline bg-white p-1 dark:bg-ink-900">
      {items.map((i) => (
        <button
          key={i.value}
          onClick={() => onChange(i.value)}
          className={cn('relative rounded-lg px-3 py-1.5 text-xs font-medium transition', value === i.value ? 'text-zinc-900 dark:text-white' : 'muted hover:text-zinc-900 dark:hover:text-white')}
        >
          {value === i.value && (
            <motion.span layoutId="tab-pill" className="absolute inset-0 rounded-lg bg-zinc-100 dark:bg-white/[0.08]" transition={{ type: 'spring', stiffness: 500, damping: 40 }} />
          )}
          <span className="relative">
            {i.label}
            {i.count !== undefined && <span className="ml-1.5 muted">{i.count}</span>}
          </span>
        </button>
      ))}
    </div>
  )
}
