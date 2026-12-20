import { useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Building2, Car, Layers, Plus, Search, Trash2, Users } from 'lucide-react'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase'
import { useSociety } from '@/lib/society'
import { useDelete, useRows, useSave } from '@/lib/data'
import { cn, errMsg, fmtDate, money, flatLabel } from '@/lib/utils'
import { Badge, Button, Card, Empty, Field, Input, Loading, Modal, PageHeader, Select, Tabs, formData } from '@/components/ui'

type Flat = {
  id: string; number: string; floor: number; type: string | null; area_sqft: number | null; occupancy: string
  owner_name: string | null; owner_phone: string | null; maintenance_override: number | null; block_id: string | null
  blocks: { name: string } | null
}
type Block = { id: string; name: string; floors: number }

export default function Flats() {
  const { isManager, sid } = useSociety()
  const flats = useRows<Flat>('flats', { select: '*, blocks(name)', order: 'number', ascending: true })
  const blocks = useRows<Block>('blocks', { order: 'name', ascending: true })
  const qc = useQueryClient()
  const [block, setBlock] = useState('all')
  const [q, setQ] = useState('')
  const [bulk, setBulk] = useState(false)
  const [edit, setEdit] = useState<Partial<Flat> | null>(null)
  const [view, setView] = useState<Flat | null>(null)
  const save = useSave('flats')
  const del = useDelete('flats')

  const list = useMemo(
    () =>
      (flats.data ?? [])
        .filter((f) => block === 'all' || f.block_id === block)
        .filter((f) => !q || `${flatLabel(f)} ${f.owner_name ?? ''}`.toLowerCase().includes(q.toLowerCase()))
        .sort((a, b) => (a.blocks?.name ?? '').localeCompare(b.blocks?.name ?? '') || a.floor - b.floor || a.number.localeCompare(b.number, undefined, { numeric: true })),
    [flats.data, block, q],
  )

  async function bulkCreate(e: React.FormEvent<HTMLFormElement>) {
    const f = formData(e)
    const { data, error } = await supabase.rpc('bulk_create_flats', {
      p_society: sid, p_block: f.block, p_floors: Number(f.floors), p_per_floor: Number(f.per_floor), p_type: f.type ?? '2BHK',
    })
    if (error) return toast.error(errMsg(error))
    toast.success(`Created ${data} flats in block ${f.block}`)
    setBulk(false)
    qc.invalidateQueries({ queryKey: ['flats'] })
    qc.invalidateQueries({ queryKey: ['blocks'] })
  }

  if (flats.isLoading) return <Loading />
  const counts = { all: flats.data?.length ?? 0 }

  return (
    <>
      <PageHeader
        title="Flats"
        subtitle={`${counts.all} flats across ${blocks.data?.length ?? 0} blocks`}
        actions={
          isManager && (
            <>
              <Button variant="secondary" onClick={() => setBulk(true)}><Layers className="size-4" /> Add block</Button>
              <Button onClick={() => setEdit({ occupancy: 'vacant', floor: 1, type: '2BHK' })}><Plus className="size-4" /> Add flat</Button>
            </>
          )
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Tabs value={block} onChange={setBlock} items={[{ value: 'all', label: 'All' }, ...(blocks.data ?? []).map((b) => ({ value: b.id, label: `Block ${b.name}` }))]} />
        <div className="relative ml-auto w-full sm:w-64">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 muted" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search flat or owner" className="pl-9" />
        </div>
      </div>

      {list.length === 0 ? (
        <Card><Empty icon={<Building2 />} title="No flats yet" text="Add a block to create all its flats at once, e.g. Block A with 6 floors and 4 flats per floor." action={isManager && <Button onClick={() => setBulk(true)}>Add block</Button>} /></Card>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-6">
          {list.map((f) => (
            <button key={f.id} onClick={() => setView(f)} className="surface group p-4 text-left transition hover:-translate-y-0.5 hover:border-brand-500/40">
              <div className="flex items-center justify-between">
                <span className="text-lg font-semibold tracking-tight">{flatLabel(f)}</span>
                <span className={cn('size-2 rounded-full', f.occupancy === 'vacant' ? 'bg-zinc-400' : f.occupancy === 'rented' ? 'bg-sky-500' : 'bg-brand-500')} />
              </div>
              <p className="mt-1 truncate text-xs muted">{f.owner_name ?? 'No owner set'}</p>
              <p className="mt-3 text-[11px] muted">{f.type} · Floor {f.floor}</p>
            </button>
          ))}
        </div>
      )}

      <Modal open={bulk} onClose={() => setBulk(false)} title="Add a block">
        <form onSubmit={bulkCreate} className="grid grid-cols-2 gap-4">
          <Field label="Block name" className="col-span-2"><Input name="block" required placeholder="A" /></Field>
          <Field label="Floors"><Input name="floors" type="number" min={1} max={60} defaultValue={4} required /></Field>
          <Field label="Flats per floor"><Input name="per_floor" type="number" min={1} max={20} defaultValue={4} required /></Field>
          <Field label="Default type" className="col-span-2"><Select name="type" options={['1BHK', '2BHK', '3BHK', '4BHK', 'Shop', 'Penthouse'].map((v) => ({ value: v, label: v }))} defaultValue="2BHK" /></Field>
          <p className="col-span-2 text-xs muted">Flats are numbered floor-wise: 101, 102 … 401, 402. Existing flats are skipped.</p>
          <Button type="submit" className="col-span-2">Create flats</Button>
        </form>
      </Modal>

      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? `Edit ${flatLabel(edit as Flat)}` : 'Add flat'}>
        {edit && (
          <form
            onSubmit={(e) => {
              const f = formData(e)
              save.mutate(
                { ...(edit.id ? { id: edit.id } : {}), ...f, floor: Number(f.floor ?? 0), area_sqft: f.area_sqft ? Number(f.area_sqft) : null, maintenance_override: f.maintenance_override ? Number(f.maintenance_override) : null },
                { onSuccess: () => setEdit(null) },
              )
            }}
            className="grid grid-cols-2 gap-4"
          >
            <Field label="Block"><Select name="block_id" defaultValue={edit.block_id ?? ''} placeholder="No block" options={(blocks.data ?? []).map((b) => ({ value: b.id, label: b.name }))} /></Field>
            <Field label="Flat number"><Input name="number" required defaultValue={edit.number} /></Field>
            <Field label="Floor"><Input name="floor" type="number" defaultValue={edit.floor} /></Field>
            <Field label="Type"><Input name="type" defaultValue={edit.type ?? ''} /></Field>
            <Field label="Area (sq ft)"><Input name="area_sqft" type="number" defaultValue={edit.area_sqft ?? ''} /></Field>
            <Field label="Occupancy"><Select name="occupancy" defaultValue={edit.occupancy} options={['owner_occupied', 'rented', 'vacant']} /></Field>
            <Field label="Owner name"><Input name="owner_name" defaultValue={edit.owner_name ?? ''} /></Field>
            <Field label="Owner phone"><Input name="owner_phone" defaultValue={edit.owner_phone ?? ''} /></Field>
            <Field label="Custom maintenance (₹)" hint="Leave empty to use the society default" className="col-span-2"><Input name="maintenance_override" type="number" defaultValue={edit.maintenance_override ?? ''} /></Field>
            <Button type="submit" loading={save.isPending} className="col-span-2">Save</Button>
          </form>
        )}
      </Modal>

      <Modal open={!!view} onClose={() => setView(null)} title={`Flat ${flatLabel(view)}`} wide>
        {view && (
          <FlatDetail
            flat={view}
            onEdit={() => { setEdit(view); setView(null) }}
            onDelete={() => { if (confirm('Delete this flat and its bills?')) del.mutate(view.id, { onSuccess: () => setView(null) }) }}
          />
        )}
      </Modal>
    </>
  )
}

function FlatDetail({ flat, onEdit, onDelete }: { flat: Flat; onEdit: () => void; onDelete: () => void }) {
  const { isManager, current } = useSociety()
  const canEdit = isManager || current?.flat_id === flat.id
  const residents = useQuery({
    queryKey: ['memberships', 'flat', flat.id],
    queryFn: async () => (await supabase.from('member_directory').select('*').eq('flat_id', flat.id).eq('status', 'active')).data ?? [],
  })
  const family = useRows<{ id: string; name: string; relation: string | null; phone: string | null }>('family_members', { filter: (q) => q.eq('flat_id', flat.id), extraKey: [flat.id] })
  const vehicles = useRows<{ id: string; number: string; kind: string; model: string | null }>('vehicles', { filter: (q) => q.eq('flat_id', flat.id), extraKey: [flat.id] })
  const bills = useRows<{ id: string; period: string; amount: number; late_fee: number; paid_amount: number; status: string }>('maintenance_bills', {
    filter: (q) => q.eq('flat_id', flat.id).limit(6), order: 'period', extraKey: [flat.id],
  })
  const saveFam = useSave('family_members', 'Family member added')
  const saveVeh = useSave('vehicles', 'Vehicle added')
  const delFam = useDelete('family_members')
  const delVeh = useDelete('vehicles')

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        <Badge>{flat.occupancy}</Badge>
        <Badge tone="zinc">{flat.type ?? '—'}</Badge>
        {flat.area_sqft && <Badge tone="zinc">{flat.area_sqft} sq ft</Badge>}
        <span className="text-sm muted">Owner: {flat.owner_name ?? '—'} {flat.owner_phone && `· ${flat.owner_phone}`}</span>
      </div>

      <section>
        <h3 className="mb-2 flex items-center gap-2 text-sm font-medium"><Users className="size-4" /> Residents on SocioHub</h3>
        {residents.data?.length ? residents.data.map((r: any) => (
          <div key={r.id} className="flex justify-between py-1.5 text-sm"><span>{r.full_name}</span><span className="muted">{r.resident_type} · {r.phone ?? ''}</span></div>
        )) : <p className="text-sm muted">Nobody from this flat has joined yet.</p>}
      </section>

      <section>
        <h3 className="mb-2 text-sm font-medium">Family members</h3>
        {family.data?.map((m) => (
          <div key={m.id} className="flex items-center justify-between py-1.5 text-sm">
            <span>{m.name} <span className="muted">{m.relation && `· ${m.relation}`}</span></span>
            {canEdit && <button onClick={() => delFam.mutate(m.id)} className="muted hover:text-red-500"><Trash2 className="size-3.5" /></button>}
          </div>
        ))}
        {canEdit && (
          <form onSubmit={(e) => { const f = formData(e); saveFam.mutate({ ...f, flat_id: flat.id }); e.currentTarget.reset() }} className="mt-2 flex gap-2">
            <Input name="name" required placeholder="Name" />
            <Input name="relation" placeholder="Relation" className="w-32" />
            <Button type="submit" variant="secondary"><Plus className="size-4" /></Button>
          </form>
        )}
      </section>

      <section>
        <h3 className="mb-2 flex items-center gap-2 text-sm font-medium"><Car className="size-4" /> Vehicles</h3>
        {vehicles.data?.map((v) => (
          <div key={v.id} className="flex items-center justify-between py-1.5 text-sm">
            <span className="font-mono">{v.number} <span className="font-sans muted">· {v.kind} {v.model}</span></span>
            {canEdit && <button onClick={() => delVeh.mutate(v.id)} className="muted hover:text-red-500"><Trash2 className="size-3.5" /></button>}
          </div>
        ))}
        {canEdit && (
          <form onSubmit={(e) => { const f = formData(e); saveVeh.mutate({ ...f, number: f.number?.toUpperCase(), flat_id: flat.id }); e.currentTarget.reset() }} className="mt-2 flex gap-2">
            <Input name="number" required placeholder="GJ01AB1234" className="font-mono uppercase" />
            <Select name="kind" options={['car', 'bike', 'ev', 'other']} className="w-28" />
            <Button type="submit" variant="secondary"><Plus className="size-4" /></Button>
          </form>
        )}
      </section>

      <section>
        <h3 className="mb-2 text-sm font-medium">Recent bills</h3>
        {bills.data?.length ? bills.data.map((b) => (
          <div key={b.id} className="flex items-center justify-between py-1.5 text-sm">
            <span>{fmtDate(b.period, 'MMM yyyy')}</span>
            <span className="flex items-center gap-3 tabular-nums">{money(Number(b.amount) + Number(b.late_fee))}<Badge>{b.status}</Badge></span>
          </div>
        )) : <p className="text-sm muted">No bills.</p>}
      </section>

      {isManager && (
        <div className="flex justify-between border-t hairline pt-4">
          <Button variant="danger" onClick={onDelete}><Trash2 className="size-4" /> Delete</Button>
          <Button variant="secondary" onClick={onEdit}>Edit flat</Button>
        </div>
      )}
    </div>
  )
}
