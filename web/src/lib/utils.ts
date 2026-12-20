import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'
import { format, formatDistanceToNow } from 'date-fns'

export const cn = (...v: ClassValue[]) => twMerge(clsx(v))

const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })
export const money = (n: number | string | null | undefined) => inr.format(Number(n ?? 0))

export const fmtDate = (d?: string | null, f = 'd MMM yyyy') => (d ? format(new Date(d), f) : '—')
export const fmtDateTime = (d?: string | null) => (d ? format(new Date(d), 'd MMM, h:mm a') : '—')
export const ago = (d?: string | null) => (d ? formatDistanceToNow(new Date(d), { addSuffix: true }) : '—')
export const monthLabel = (d: string) => format(new Date(d), 'MMMM yyyy')

export const titleCase = (s?: string | null) =>
  (s ?? '').replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())

export const initials = (name?: string | null) =>
  (name ?? '?').split(' ').filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join('') || '?'

export function errMsg(e: unknown) {
  const code = (e as { code?: string } | null)?.code
  if (code === '23P01') return 'That time slot is already booked'
  if (code === '23505') return 'This already exists'
  if (e && typeof e === 'object' && 'message' in e) return String((e as { message: string }).message)
  return 'Something went wrong'
}

export type FlatRef = { number?: string | null; blocks?: { name?: string | null } | null } | null | undefined
export function flatLabel(f: FlatRef) {
  if (!f) return '—'
  return f.blocks?.name ? `${f.blocks.name}-${f.number}` : (f.number ?? '—')
}

export function toCsv(rows: Record<string, unknown>[]) {
  if (!rows.length) return ''
  const keys = Object.keys(rows[0])
  const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`
  return [keys.join(','), ...rows.map((r) => keys.map((k) => esc(r[k])).join(','))].join('\n')
}

export function downloadCsv(name: string, rows: Record<string, unknown>[]) {
  const blob = new Blob([toCsv(rows)], { type: 'text/csv' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  a.click()
  URL.revokeObjectURL(a.href)
}

export const isDark = () => document.documentElement.classList.contains('dark')
