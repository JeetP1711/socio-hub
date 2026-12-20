import { useRef, useState } from 'react'
import { Download, FileText, Trash2, Upload } from 'lucide-react'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase'
import { useSociety } from '@/lib/society'
import { useDelete, useRows, useSave } from '@/lib/data'
import { errMsg, fmtDate } from '@/lib/utils'
import { Badge, Button, Card, Empty, Loading, PageHeader, Select } from '@/components/ui'

type Doc = { id: string; title: string; category: string; file_path: string; created_at: string }

export default function Documents() {
  const { sid, isManager } = useSociety()
  const docs = useRows<Doc>('documents')
  const save = useSave('documents', 'Uploaded')
  const del = useDelete('documents')
  const input = useRef<HTMLInputElement>(null)
  const [cat, setCat] = useState('general')
  const [busy, setBusy] = useState(false)

  async function upload(file: File) {
    setBusy(true)
    const path = `${sid}/${Date.now()}-${file.name.replace(/[^\w.-]+/g, '_')}`
    const { error } = await supabase.storage.from('documents').upload(path, file)
    setBusy(false)
    if (error) return toast.error(errMsg(error))
    save.mutate({ title: file.name, category: cat, file_path: path })
  }
  async function open(d: Doc) {
    const { data, error } = await supabase.storage.from('documents').createSignedUrl(d.file_path, 60)
    if (error) return toast.error(errMsg(error))
    window.open(data.signedUrl, '_blank')
  }
  async function remove(d: Doc) {
    if (!confirm(`Delete ${d.title}?`)) return
    await supabase.storage.from('documents').remove([d.file_path])
    del.mutate(d.id)
  }

  if (docs.isLoading) return <Loading />
  return (
    <>
      <PageHeader
        title="Documents"
        subtitle="Bye-laws, minutes, audit reports, NOCs. Private to members."
        actions={isManager && (
          <>
            <Select value={cat} onChange={(e) => setCat(e.target.value)} options={['general', 'bye_laws', 'minutes', 'audit', 'noc', 'insurance', 'invoice']} className="w-36" />
            <Button loading={busy} onClick={() => input.current?.click()}><Upload className="size-4" /> Upload</Button>
            <input ref={input} type="file" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); e.target.value = '' }} />
          </>
        )}
      />
      {docs.data?.length ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {docs.data.map((d) => (
            <Card key={d.id} className="flex items-center gap-3 p-4">
              <div className="grid size-10 place-items-center rounded-xl bg-brand-500/10 text-brand-500"><FileText className="size-5" /></div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{d.title}</p>
                <p className="mt-0.5 flex items-center gap-2 text-xs muted"><Badge tone="zinc">{d.category}</Badge>{fmtDate(d.created_at)}</p>
              </div>
              <button onClick={() => open(d)} className="p-2 muted hover:text-brand-500" aria-label="Download"><Download className="size-4" /></button>
              {isManager && <button onClick={() => remove(d)} className="p-2 muted hover:text-red-500" aria-label="Delete"><Trash2 className="size-4" /></button>}
            </Card>
          ))}
        </div>
      ) : (
        <Card><Empty icon={<FileText />} title="No documents yet" text="Upload society bye-laws, AGM minutes, audit reports and more." /></Card>
      )}
    </>
  )
}
