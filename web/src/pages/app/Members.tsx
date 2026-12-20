import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, Copy, Phone, Search, UserPlus, X } from 'lucide-react'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase'
import { useSociety, type Role } from '@/lib/society'
import { useFlatOptions, useLive } from '@/lib/data'
import { errMsg, fmtDate, flatLabel } from '@/lib/utils'
import { Avatar, Badge, Button, Card, Empty, Field, Input, Loading, Modal, PageHeader, Select, Table, Tabs } from '@/components/ui'

type Member = {
  id: string; user_id: string; role: Role; status: string; flat_id: string | null; resident_type: string | null
  full_name: string; phone: string | null; flat_number: string | null; block_name: string | null; created_at: string
}

export default function Members() {
  const { sid, isManager, isAdmin, society } = useSociety()
  const qc = useQueryClient()
  useLive('memberships')
  const [tab, setTab] = useState<'active' | 'pending'>('active')
  const [q, setQ] = useState('')
  const [edit, setEdit] = useState<Member | null>(null)
  const [invite, setInvite] = useState(false)
  const flats = useFlatOptions()

  const members = useQuery({
    queryKey: ['memberships', 'dir', sid],
    queryFn: async () => {
      const { data, error } = await supabase.from('member_directory').select('*').eq('society_id', sid).order('full_name')
      if (error) throw error
      return data as Member[]
    },
  })

  async function update(id: string, patch: Partial<Member>, msg = 'Updated') {
    const { error } = await supabase.from('memberships').update(patch).eq('id', id)
    if (error) return toast.error(errMsg(error))
    toast.success(msg)
    qc.invalidateQueries({ queryKey: ['memberships'] })
  }
  async function remove(id: string) {
    if (!confirm('Remove this person from the society?')) return
    const { error } = await supabase.from('memberships').delete().eq('id', id)
    if (error) return toast.error(errMsg(error))
    toast.success('Removed')
    setEdit(null)
    qc.invalidateQueries({ queryKey: ['memberships'] })
  }

  if (members.isLoading) return <Loading />
  const all = members.data ?? []
  const pending = all.filter((m) => m.status === 'pending')
  const rows = all
    .filter((m) => m.status === tab)
    .filter((m) => !q || `${m.full_name} ${m.phone} ${m.block_name}-${m.flat_number}`.toLowerCase().includes(q.toLowerCase()))

  return (
    <>
      <PageHeader
        title="Residents & team"
        subtitle={`${all.filter((m) => m.status === 'active').length} members`}
        actions={isManager && <Button onClick={() => setInvite(true)}><UserPlus className="size-4" /> Invite</Button>}
      />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Tabs value={tab} onChange={setTab} items={[{ value: 'active', label: 'Members' }, ...(isManager ? [{ value: 'pending' as const, label: 'Requests', count: pending.length }] : [])]} />
        <div className="relative ml-auto w-full sm:w-64">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 muted" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, phone, flat" className="pl-9" />
        </div>
      </div>
      <Card className="p-0">
        <Table
          rows={rows}
          onRow={isManager && tab === 'active' ? setEdit : undefined}
          empty={<Empty title={tab === 'pending' ? 'No pending requests' : 'No members found'} />}
          cols={[
            { key: 'name', label: 'Name', render: (m) => <div className="flex items-center gap-3"><Avatar name={m.full_name} /><span className="font-medium">{m.full_name}</span></div> },
            { key: 'flat', label: 'Flat', render: (m) => (m.flat_number ? `${m.block_name ? m.block_name + '-' : ''}${m.flat_number}` : '—') },
            { key: 'type', label: 'Type', className: 'hidden md:table-cell', render: (m) => (m.flat_id ? <span className="capitalize">{m.resident_type}</span> : '—') },
            { key: 'role', label: 'Role', render: (m) => <Badge>{m.role}</Badge> },
            { key: 'phone', label: 'Phone', className: 'hidden md:table-cell', render: (m) => (m.phone ? <a href={`tel:${m.phone}`} onClick={(e) => e.stopPropagation()} className="flex items-center gap-1.5 hover:text-brand-500"><Phone className="size-3" />{m.phone}</a> : '—') },
            ...(tab === 'pending'
              ? [{
                  key: 'actions', label: '', className: 'text-right',
                  render: (m: Member) => (
                    <div className="flex justify-end gap-2">
                      <Button size="sm" variant="danger" onClick={() => update(m.id, { status: 'rejected' }, 'Request rejected')}><X className="size-3.5" /></Button>
                      <Button size="sm" onClick={() => update(m.id, { status: 'active' }, `${m.full_name} approved`)}><Check className="size-3.5" /> Approve</Button>
                    </div>
                  ),
                }]
              : [{ key: 'since', label: 'Since', className: 'hidden lg:table-cell', render: (m: Member) => fmtDate(m.created_at) }]),
          ]}
        />
      </Card>

      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.full_name ?? ''}>
        {edit && (
          <div className="space-y-4">
            <Field label="Role" hint={isAdmin ? 'Committee can manage billing, notices and complaints. Guards run the gate.' : 'Only admins can make someone admin or committee.'}>
              <Select
                defaultValue={edit.role}
                onChange={(e) => update(edit.id, { role: e.target.value as Role }, 'Role updated')}
                options={(isAdmin ? ['admin', 'committee', 'resident', 'guard', 'staff'] : ['resident', 'guard', 'staff'])}
              />
            </Field>
            <Field label="Flat">
              <Select
                defaultValue={edit.flat_id ?? ''}
                placeholder="No flat"
                onChange={(e) => update(edit.id, { flat_id: e.target.value || null }, 'Flat updated')}
                options={(flats.data ?? []).map((f) => ({ value: f.id, label: flatLabel(f) }))}
              />
            </Field>
            <Field label="Resident type">
              <Select defaultValue={edit.resident_type ?? 'owner'} onChange={(e) => update(edit.id, { resident_type: e.target.value })} options={['owner', 'tenant', 'family']} />
            </Field>
            <div className="flex justify-between border-t hairline pt-4">
              <Button variant="danger" onClick={() => remove(edit.id)}>Remove from society</Button>
              <Button variant="secondary" onClick={() => setEdit(null)}>Done</Button>
            </div>
          </div>
        )}
      </Modal>

      <Modal open={invite} onClose={() => setInvite(false)} title="Invite residents">
        <p className="text-sm muted">Share this code. People sign up on the web or Android app, choose “Join with invite code”, pick their flat, and you approve them here.</p>
        <div className="mt-5 flex items-center justify-between rounded-2xl border border-dashed border-brand-500/40 bg-brand-500/5 p-5">
          <span className="font-mono text-3xl font-semibold tracking-[0.3em] text-brand-500">{society?.invite_code}</span>
          <Button variant="secondary" onClick={() => { navigator.clipboard.writeText(society?.invite_code ?? ''); toast.success('Copied') }}><Copy className="size-4" /></Button>
        </div>
        <Button
          className="mt-4 w-full"
          onClick={() => {
            const text = `Join ${society?.name} on SocioHub. Sign up at ${location.origin}/login and use invite code ${society?.invite_code}`
            window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank')
          }}
        >
          Share on WhatsApp
        </Button>
      </Modal>
    </>
  )
}
