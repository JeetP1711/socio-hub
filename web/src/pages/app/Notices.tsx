import { useState } from 'react'
import { Megaphone, Pin, Plus, Trash2 } from 'lucide-react'
import { useSociety } from '@/lib/society'
import { useDelete, useRows, useSave } from '@/lib/data'
import { ago, cn } from '@/lib/utils'
import { Badge, Button, Card, Empty, Field, Input, Loading, Modal, PageHeader, Select, Textarea, formData } from '@/components/ui'
import AnimatedContent from '@/components/reactbits/AnimatedContent'

type Notice = { id: string; title: string; body: string; category: string; pinned: boolean; expires_on: string | null; created_at: string }

export default function Notices() {
  const { isManager } = useSociety()
  const list = useRows<Notice>('notices', { order: 'created_at' })
  const save = useSave('notices', 'Notice published')
  const del = useDelete('notices')
  const [edit, setEdit] = useState<Partial<Notice> | null>(null)

  if (list.isLoading) return <Loading />
  const rows = [...(list.data ?? [])].sort((a, b) => Number(b.pinned) - Number(a.pinned))

  return (
    <>
      <PageHeader title="Notice board" subtitle="Announcements reach every member instantly on web and app." actions={isManager && <Button onClick={() => setEdit({ category: 'general' })}><Plus className="size-4" /> New notice</Button>} />
      {rows.length === 0 ? (
        <Card><Empty icon={<Megaphone />} title="No notices yet" /></Card>
      ) : (
        <AnimatedContent distance={20} stagger={0.05} trigger="mount" duration={0.5}>
          <div className="grid gap-4 md:grid-cols-2">
            {rows.map((n) => (
              <Card key={n.id} className={cn('relative', n.pinned && 'border-brand-500/40')}>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2">
                    {n.pinned && <Pin className="size-3.5 text-brand-500" />}
                    <Badge tone={n.category === 'emergency' ? 'red' : n.category === 'event' ? 'violet' : n.category === 'meeting' ? 'blue' : 'zinc'}>{n.category}</Badge>
                  </div>
                  <span className="text-xs muted">{ago(n.created_at)}</span>
                </div>
                <h3 className="mt-3 font-semibold">{n.title}</h3>
                <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed muted">{n.body}</p>
                {isManager && (
                  <div className="mt-4 flex gap-2">
                    <Button size="sm" variant="ghost" onClick={() => setEdit(n)}>Edit</Button>
                    <Button size="sm" variant="ghost" onClick={() => save.mutate({ id: n.id, pinned: !n.pinned })}>{n.pinned ? 'Unpin' : 'Pin'}</Button>
                    <Button size="sm" variant="ghost" className="ml-auto text-red-500" onClick={() => confirm('Delete notice?') && del.mutate(n.id)}><Trash2 className="size-3.5" /></Button>
                  </div>
                )}
              </Card>
            ))}
          </div>
        </AnimatedContent>
      )}
      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? 'Edit notice' : 'New notice'}>
        {edit && (
          <form onSubmit={(e) => { const f = formData(e); save.mutate({ ...(edit.id ? { id: edit.id } : {}), ...f, pinned: f.pinned === 'on' }, { onSuccess: () => setEdit(null) }) }} className="space-y-4">
            <Field label="Title"><Input name="title" required defaultValue={edit.title} /></Field>
            <Field label="Message"><Textarea name="body" rows={5} required defaultValue={edit.body} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Category"><Select name="category" defaultValue={edit.category} options={['general', 'maintenance', 'meeting', 'event', 'emergency', 'billing', 'rules']} /></Field>
              <Field label="Expires on"><Input name="expires_on" type="date" defaultValue={edit.expires_on ?? ''} /></Field>
            </div>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="pinned" defaultChecked={edit.pinned} className="accent-emerald-500" /> Pin to top</label>
            <Button type="submit" className="w-full" loading={save.isPending}>Publish</Button>
          </form>
        )}
      </Modal>
    </>
  )
}
