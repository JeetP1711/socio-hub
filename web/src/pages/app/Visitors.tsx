import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { DoorOpen, KeyRound, LogIn, LogOut, Plus, ShieldCheck, X } from 'lucide-react'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase'
import { useSociety } from '@/lib/society'
import { useFlatOptions, useRows, useSave } from '@/lib/data'
import { errMsg, fmtDateTime, flatLabel } from '@/lib/utils'
import { Badge, Button, Card, Empty, Field, Input, Loading, Modal, PageHeader, Select, Table, Tabs, formData } from '@/components/ui'

type Visitor = {
  id: string; name: string; phone: string | null; purpose: string | null; kind: string; vehicle_no: string | null; status: string
  pass_code: string; expected_at: string | null; checked_in_at: string | null; checked_out_at: string | null; created_at: string
  flats: { number: string; blocks: { name: string } | null } | null
}

export default function Visitors() {
  const { sid, role, current } = useSociety()
  const gate = role === 'admin' || role === 'committee' || role === 'guard'
  const qc = useQueryClient()
  const list = useRows<Visitor>('visitors', { select: '*, flats(number, blocks(name))', order: 'created_at' })
  const flats = useFlatOptions()
  const save = useSave('visitors', gate ? 'Visitor logged' : 'Guest pre-approved')
  const [tab, setTab] = useState<'now' | 'expected' | 'history'>(gate ? 'now' : 'expected')
  const [add, setAdd] = useState(false)
  const [code, setCode] = useState('')
  const [pass, setPass] = useState<Visitor | null>(null)

  async function setStatus(v: Visitor, status: string) {
    const patch: Record<string, unknown> = { status }
    if (status === 'inside') patch.checked_in_at = new Date().toISOString()
    if (status === 'left') patch.checked_out_at = new Date().toISOString()
    const { error } = await supabase.from('visitors').update(patch).eq('id', v.id)
    if (error) return toast.error(errMsg(error))
    qc.invalidateQueries({ queryKey: ['visitors'] })
  }
  async function checkIn() {
    const { data, error } = await supabase.rpc('visitor_check_in', { p_society: sid, p_code: code })
    if (error) return toast.error(errMsg(error))
    toast.success(`${(data as Visitor).name} checked in`)
    setCode('')
    qc.invalidateQueries({ queryKey: ['visitors'] })
  }

  if (list.isLoading) return <Loading />
  const all = list.data ?? []
  const rows = all.filter((v) => (tab === 'now' ? ['inside', 'waiting'].includes(v.status) : tab === 'expected' ? v.status === 'expected' : ['left', 'denied', 'cancelled'].includes(v.status)))

  return (
    <>
      <PageHeader
        title="Visitors"
        subtitle={gate ? 'Gate log. Every entry and exit, live.' : 'Pre-approve guests and see who visited your flat.'}
        actions={<Button onClick={() => setAdd(true)}><Plus className="size-4" /> {gate ? 'Log entry' : 'Pre-approve guest'}</Button>}
      />

      {gate && (
        <Card className="mb-6 flex flex-wrap items-center gap-3">
          <KeyRound className="size-5 text-brand-500" />
          <span className="text-sm font-medium">Guest pass</span>
          <Input value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="6-digit code" inputMode="numeric" className="w-40 font-mono tracking-[0.3em]" />
          <Button onClick={checkIn} disabled={code.length !== 6}><LogIn className="size-4" /> Check in</Button>
        </Card>
      )}

      <div className="mb-4">
        <Tabs value={tab} onChange={setTab} items={[
          { value: 'now', label: 'Inside', count: all.filter((v) => ['inside', 'waiting'].includes(v.status)).length },
          { value: 'expected', label: 'Expected', count: all.filter((v) => v.status === 'expected').length },
          { value: 'history', label: 'History' },
        ]} />
      </div>

      <Card className="p-0">
        <Table
          rows={rows}
          empty={<Empty icon={<ShieldCheck />} title="No visitors here" />}
          cols={[
            { key: 'name', label: 'Visitor', render: (v) => <div><p className="font-medium">{v.name}</p><p className="text-xs muted">{v.phone ?? ''}</p></div> },
            { key: 'kind', label: 'Type', render: (v) => <Badge tone="zinc">{v.kind}</Badge> },
            { key: 'flat', label: 'Flat', render: (v) => flatLabel(v.flats) },
            { key: 'vehicle', label: 'Vehicle', className: 'hidden md:table-cell font-mono text-xs', render: (v) => v.vehicle_no ?? '—' },
            { key: 'time', label: tab === 'expected' ? 'Expected' : 'In / out', className: 'hidden sm:table-cell text-xs', render: (v) => (tab === 'expected' ? fmtDateTime(v.expected_at ?? v.created_at) : <>{fmtDateTime(v.checked_in_at)}{v.checked_out_at && <><br />{fmtDateTime(v.checked_out_at)}</>}</>) },
            { key: 'status', label: 'Status', render: (v) => <Badge>{v.status}</Badge> },
            {
              key: 'act', label: '', className: 'text-right',
              render: (v) => (
                <div className="flex justify-end gap-1.5">
                  {v.status === 'expected' && !gate && <Button size="sm" variant="secondary" onClick={() => setPass(v)}>Pass</Button>}
                  {gate && ['expected', 'waiting'].includes(v.status) && <Button size="sm" onClick={() => setStatus(v, 'inside')}><LogIn className="size-3.5" /> In</Button>}
                  {!gate && v.status === 'waiting' && <Button size="sm" onClick={() => setStatus(v, 'inside')}>Allow</Button>}
                  {['expected', 'waiting'].includes(v.status) && <Button size="sm" variant="danger" onClick={() => setStatus(v, gate ? 'denied' : 'cancelled')}><X className="size-3.5" /></Button>}
                  {gate && v.status === 'inside' && <Button size="sm" variant="secondary" onClick={() => setStatus(v, 'left')}><LogOut className="size-3.5" /> Out</Button>}
                </div>
              ),
            },
          ]}
        />
      </Card>

      <Modal open={add} onClose={() => setAdd(false)} title={gate ? 'Log visitor entry' : 'Pre-approve a guest'}>
        <form
          onSubmit={(e) => {
            const f = formData(e)
            save.mutate(
              { ...f, vehicle_no: f.vehicle_no?.toUpperCase() ?? null, expected_at: f.expected_at ? new Date(f.expected_at).toISOString() : null, status: gate ? (f.needs_approval === 'on' ? 'waiting' : 'inside') : 'expected', checked_in_at: gate && f.needs_approval !== 'on' ? new Date().toISOString() : null, needs_approval: undefined },
              { onSuccess: () => setAdd(false) },
            )
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-2 gap-3">
            <Field label="Name"><Input name="name" required /></Field>
            <Field label="Phone"><Input name="phone" type="tel" /></Field>
            <Field label="Type"><Select name="kind" options={['guest', 'delivery', 'cab', 'service', 'other']} /></Field>
            <Field label="Vehicle no."><Input name="vehicle_no" className="uppercase" /></Field>
          </div>
          <Field label="Flat">
            {gate ? (
              <Select name="flat_id" required placeholder="Select flat" options={(flats.data ?? []).map((f) => ({ value: f.id, label: flatLabel(f) }))} />
            ) : (
              <Select name="flat_id" required defaultValue={current?.flat_id ?? ''} options={(flats.data ?? []).filter((f) => f.id === current?.flat_id).map((f) => ({ value: f.id, label: flatLabel(f) }))} placeholder={current?.flat_id ? undefined : 'You have no flat assigned'} />
            )}
          </Field>
          <Field label="Purpose"><Input name="purpose" /></Field>
          {gate ? (
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="needs_approval" className="accent-emerald-500" /> Ask the resident to approve first</label>
          ) : (
            <Field label="Expected at"><Input name="expected_at" type="datetime-local" /></Field>
          )}
          <Button type="submit" className="w-full" loading={save.isPending}><DoorOpen className="size-4" /> {gate ? 'Save' : 'Create pass'}</Button>
        </form>
      </Modal>

      <Modal open={!!pass} onClose={() => setPass(null)} title="Guest pass">
        {pass && (
          <div className="text-center">
            <p className="text-sm muted">Share this code with {pass.name}. The guard enters it at the gate.</p>
            <p className="my-6 font-mono text-5xl font-semibold tracking-[0.3em] text-brand-500">{pass.pass_code}</p>
            <Button className="w-full" onClick={() => window.open(`https://wa.me/${pass.phone ? '91' + pass.phone.replace(/\D/g, '').slice(-10) : ''}?text=${encodeURIComponent(`Your entry code for ${flatLabel(pass.flats)} is ${pass.pass_code}. Show it at the gate.`)}`, '_blank')}>
              Send on WhatsApp
            </Button>
          </div>
        )}
      </Modal>
    </>
  )
}
