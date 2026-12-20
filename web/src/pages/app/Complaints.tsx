import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { MessageSquare, Plus, Send, Star, Wrench } from 'lucide-react'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/lib/auth'
import { useSociety } from '@/lib/society'
import { useFlatOptions, useLive, useRows, useSave } from '@/lib/data'
import { ago, cn, errMsg, flatLabel } from '@/lib/utils'
import { Avatar, Badge, Button, Card, Empty, Field, Input, Loading, Modal, PageHeader, Select, Tabs, Textarea, formData } from '@/components/ui'
import AnimatedContent from '@/components/reactbits/AnimatedContent'

type Complaint = {
  id: string; title: string; description: string | null; category: string; priority: string; status: string
  assigned_to: string | null; rating: number | null; created_at: string; raised_by: string; flat_id: string | null
  flats: { number: string; blocks: { name: string } | null } | null
}
const CATS = ['plumbing', 'electrical', 'lift', 'cleaning', 'security', 'water', 'parking', 'noise', 'other']
const STATUSES = ['open', 'assigned', 'in_progress', 'resolved', 'closed', 'rejected']

export default function Complaints() {
  const { current, role } = useSociety()
  const team = role === 'admin' || role === 'committee' || role === 'staff'
  const list = useRows<Complaint>('complaints', { select: '*, flats(number, blocks(name))', order: 'created_at' })
  const flats = useFlatOptions()
  const save = useSave('complaints', 'Complaint raised')
  const { session } = useAuth()
  const [tab, setTab] = useState<'active' | 'done' | 'all'>('active')
  const [open, setOpen] = useState<Complaint | null>(null)
  const [create, setCreate] = useState(false)

  if (list.isLoading) return <Loading />
  const rows = (list.data ?? []).filter((c) =>
    tab === 'all' ? true : tab === 'active' ? ['open', 'assigned', 'in_progress'].includes(c.status) : ['resolved', 'closed', 'rejected'].includes(c.status),
  )

  return (
    <>
      <PageHeader
        title="Helpdesk"
        subtitle={team ? 'Every complaint in the society, live.' : 'Raise and track your complaints.'}
        actions={<Button onClick={() => setCreate(true)}><Plus className="size-4" /> New complaint</Button>}
      />
      <div className="mb-4">
        <Tabs value={tab} onChange={setTab} items={[
          { value: 'active', label: 'Active', count: (list.data ?? []).filter((c) => ['open', 'assigned', 'in_progress'].includes(c.status)).length },
          { value: 'done', label: 'Resolved' },
          { value: 'all', label: 'All' },
        ]} />
      </div>
      {rows.length === 0 ? (
        <Card><Empty icon={<Wrench />} title="No complaints here" text="Leaks, lifts, lights or noise: raise it here and track it to closure." /></Card>
      ) : (
        <AnimatedContent distance={16} stagger={0.04} trigger="mount" duration={0.45}>
          <div className="grid gap-3 md:grid-cols-2">
            {rows.map((c) => (
              <button key={c.id} onClick={() => setOpen(c)} className="surface p-4 text-left transition hover:border-brand-500/40">
                <div className="flex items-start justify-between gap-3">
                  <p className="font-medium">{c.title}</p>
                  <Badge>{c.status}</Badge>
                </div>
                <p className="mt-1 line-clamp-2 text-sm muted">{c.description}</p>
                <div className="mt-3 flex flex-wrap items-center gap-2 text-xs muted">
                  <Badge>{c.priority}</Badge>
                  <Badge tone="zinc">{c.category}</Badge>
                  <span>{flatLabel(c.flats)}</span>
                  <span>· {ago(c.created_at)}</span>
                  {c.assigned_to && <span>· {c.assigned_to}</span>}
                </div>
              </button>
            ))}
          </div>
        </AnimatedContent>
      )}

      <Modal open={create} onClose={() => setCreate(false)} title="New complaint">
        <form
          onSubmit={(e) => {
            const f = formData(e)
            save.mutate({ ...f, raised_by: session?.user.id }, { onSuccess: () => setCreate(false) })
          }}
          className="space-y-4"
        >
          <Field label="What's wrong?"><Input name="title" required placeholder="Bathroom tap leaking" /></Field>
          <Field label="Details"><Textarea name="description" placeholder="Since when, where exactly, best time to visit…" /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Category"><Select name="category" options={CATS} /></Field>
            <Field label="Priority"><Select name="priority" options={['low', 'medium', 'high', 'critical']} defaultValue="medium" /></Field>
          </div>
          <Field label="Flat / location">
            <Select name="flat_id" defaultValue={current?.flat_id ?? ''} placeholder="Common area" options={(flats.data ?? []).map((f) => ({ value: f.id, label: flatLabel(f) }))} />
          </Field>
          <Button type="submit" className="w-full" loading={save.isPending}>Submit</Button>
        </form>
      </Modal>

      <Modal open={!!open} onClose={() => setOpen(null)} title={open?.title ?? ''} wide>
        {open && <Detail c={(list.data ?? []).find((x) => x.id === open.id) ?? open} team={team} />}
      </Modal>
    </>
  )
}

function Detail({ c, team }: { c: Complaint; team: boolean }) {
  const { session } = useAuth()
  const qc = useQueryClient()
  useLive('complaint_comments')
  const comments = useQuery({
    queryKey: ['complaint_comments', c.id],
    queryFn: async () =>
      (await supabase.from('complaint_comments').select('*, profiles:author_id(full_name)').eq('complaint_id', c.id).order('created_at')).data as
        | { id: string; body: string; created_at: string; author_id: string; profiles: { full_name: string } | null }[]
        | null,
  })
  const [body, setBody] = useState('')

  async function patch(p: Partial<Complaint>) {
    const { error } = await supabase.from('complaints').update(p).eq('id', c.id)
    if (error) return toast.error(errMsg(error))
    qc.invalidateQueries({ queryKey: ['complaints'] })
  }
  async function send(e: React.FormEvent) {
    e.preventDefault()
    if (!body.trim()) return
    const { error } = await supabase.from('complaint_comments').insert({ complaint_id: c.id, society_id: (c as any).society_id, body })
    if (error) return toast.error(errMsg(error))
    setBody('')
    qc.invalidateQueries({ queryKey: ['complaint_comments', c.id] })
  }

  const mine = c.raised_by === session?.user.id
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2"><Badge>{c.status}</Badge><Badge>{c.priority}</Badge><Badge tone="zinc">{c.category}</Badge><span className="text-xs muted">{flatLabel(c.flats)} · {ago(c.created_at)}</span></div>
      {c.description && <p className="text-sm leading-relaxed">{c.description}</p>}

      {team && (
        <div className="grid gap-3 rounded-2xl border hairline p-4 sm:grid-cols-3">
          <Field label="Status"><Select value={c.status} onChange={(e) => patch({ status: e.target.value })} options={STATUSES} /></Field>
          <Field label="Priority"><Select value={c.priority} onChange={(e) => patch({ priority: e.target.value })} options={['low', 'medium', 'high', 'critical']} /></Field>
          <Field label="Assigned to"><Input defaultValue={c.assigned_to ?? ''} placeholder="Name of staff" onBlur={(e) => e.target.value !== (c.assigned_to ?? '') && patch({ assigned_to: e.target.value || null, status: c.status === 'open' ? 'assigned' : c.status })} /></Field>
        </div>
      )}

      {mine && ['resolved', 'closed'].includes(c.status) && (
        <div className="flex items-center gap-3 text-sm">
          <span className="muted">Rate the fix</span>
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} onClick={() => patch({ rating: n, status: 'closed' })} aria-label={`${n} stars`}>
              <Star className={cn('size-5', (c.rating ?? 0) >= n ? 'fill-amber-400 text-amber-400' : 'muted')} />
            </button>
          ))}
        </div>
      )}
      {mine && !team && ['open', 'assigned', 'in_progress'].includes(c.status) && (
        <Button variant="secondary" size="sm" onClick={() => patch({ status: 'closed' })}>Mark as solved</Button>
      )}

      <div>
        <p className="mb-3 flex items-center gap-2 text-sm font-medium"><MessageSquare className="size-4" /> Updates</p>
        <div className="space-y-3">
          {comments.data?.map((m) => (
            <div key={m.id} className="flex gap-3">
              <Avatar name={m.profiles?.full_name} className="size-7" />
              <div className="rounded-2xl bg-zinc-100 px-3.5 py-2 text-sm dark:bg-white/[0.05]">
                <p className="text-xs font-medium">{m.profiles?.full_name ?? 'Member'} <span className="font-normal muted">· {ago(m.created_at)}</span></p>
                <p className="mt-0.5">{m.body}</p>
              </div>
            </div>
          ))}
          {!comments.data?.length && <p className="text-sm muted">No updates yet.</p>}
        </div>
        <form onSubmit={send} className="mt-4 flex gap-2">
          <Input value={body} onChange={(e) => setBody(e.target.value)} placeholder="Write an update…" />
          <Button type="submit" aria-label="Send"><Send className="size-4" /></Button>
        </form>
      </div>
    </div>
  )
}
