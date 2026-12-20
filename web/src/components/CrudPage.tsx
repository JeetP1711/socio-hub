import { useMemo, useState, type ReactNode } from 'react'
import { Download, Plus, Search, Trash2 } from 'lucide-react'
import { useSociety } from '@/lib/society'
import { useDelete, useRows, useSave } from '@/lib/data'
import { downloadCsv } from '@/lib/utils'
import { Button, Card, Empty, Field, Input, Loading, Modal, PageHeader, Select, Table, Textarea, formData, type Col } from './ui'

export type FieldDef = {
  name: string
  label: string
  type?: 'text' | 'number' | 'date' | 'time' | 'textarea' | 'select' | 'tel'
  options?: (string | { value: string; label: string })[]
  required?: boolean
  placeholder?: string
  full?: boolean
}

type Props<T> = {
  table: string
  title: string
  subtitle?: (rows: T[]) => string
  select?: string
  order?: string
  ascending?: boolean
  cols: Col<T>[]
  fields: FieldDef[]
  searchKeys?: (r: T) => string
  canWrite?: boolean
  emptyIcon?: ReactNode
  emptyText?: string
  header?: (rows: T[]) => ReactNode
  csvName?: string
}

export default function CrudPage<T extends { id: string } & Record<string, any>>(p: Props<T>) {
  const { isManager } = useSociety()
  const canWrite = p.canWrite ?? isManager
  const rows = useRows<T>(p.table, { select: p.select, order: p.order ?? 'created_at', ascending: p.ascending })
  const save = useSave(p.table)
  const del = useDelete(p.table)
  const [edit, setEdit] = useState<Partial<T> | null>(null)
  const [q, setQ] = useState('')
  const list = useMemo(
    () => (rows.data ?? []).filter((r) => !q || !p.searchKeys || p.searchKeys(r).toLowerCase().includes(q.toLowerCase())),
    [rows.data, q, p],
  )

  if (rows.isLoading) return <Loading />

  return (
    <>
      <PageHeader
        title={p.title}
        subtitle={p.subtitle?.(rows.data ?? [])}
        actions={
          <>
            {p.csvName && (
              <Button variant="secondary" onClick={() => downloadCsv(p.csvName!, list.map(({ id: _id, society_id: _s, ...r }) => r))}>
                <Download className="size-4" /> Export
              </Button>
            )}
            {canWrite && <Button onClick={() => setEdit({} as Partial<T>)}><Plus className="size-4" /> Add</Button>}
          </>
        }
      />
      {p.header?.(rows.data ?? [])}
      {p.searchKeys && (
        <div className="relative mb-4 w-full sm:w-72">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 muted" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" className="pl-9" />
        </div>
      )}
      <Card className="p-0">
        <Table
          rows={list}
          cols={p.cols}
          onRow={canWrite ? (r) => setEdit(r) : undefined}
          empty={<Empty icon={p.emptyIcon} title="Nothing here yet" text={p.emptyText} />}
        />
      </Card>

      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? 'Edit' : 'Add'} wide={p.fields.length > 5}>
        {edit && (
          <form
            onSubmit={(e) => {
              const f = formData(e)
              const row: Record<string, unknown> = { ...(edit.id ? { id: edit.id } : {}) }
              for (const d of p.fields) row[d.name] = d.type === 'number' && f[d.name] != null ? Number(f[d.name]) : f[d.name]
              save.mutate(row, { onSuccess: () => setEdit(null) })
            }}
            className="grid gap-4 sm:grid-cols-2"
          >
            {p.fields.map((d) => {
              const val = (edit as Record<string, unknown>)[d.name]
              const dv = val == null ? undefined : String(val)
              return (
                <Field key={d.name} label={d.label} className={d.full || d.type === 'textarea' ? 'sm:col-span-2' : ''}>
                  {d.type === 'textarea' ? (
                    <Textarea name={d.name} defaultValue={dv} required={d.required} placeholder={d.placeholder} />
                  ) : d.type === 'select' ? (
                    <Select name={d.name} defaultValue={dv} options={d.options ?? []} required={d.required} placeholder={d.required ? undefined : '—'} />
                  ) : (
                    <Input name={d.name} type={d.type ?? 'text'} defaultValue={dv} required={d.required} placeholder={d.placeholder} step={d.type === 'number' ? 'any' : undefined} />
                  )}
                </Field>
              )
            })}
            <div className="flex justify-between gap-2 sm:col-span-2">
              {edit.id ? (
                <Button type="button" variant="danger" onClick={() => confirm('Delete this?') && del.mutate(edit.id as string, { onSuccess: () => setEdit(null) })}>
                  <Trash2 className="size-4" /> Delete
                </Button>
              ) : <span />}
              <Button type="submit" loading={save.isPending}>Save</Button>
            </div>
          </form>
        )}
      </Modal>
    </>
  )
}
