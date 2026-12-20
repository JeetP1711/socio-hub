import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { motion } from 'motion/react'
import { CheckCircle2, Plus, Trash2, Vote } from 'lucide-react'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/lib/auth'
import { useSociety } from '@/lib/society'
import { useDelete, useLive, useRows } from '@/lib/data'
import { ago, cn, errMsg, fmtDateTime } from '@/lib/utils'
import { Badge, Button, Card, Empty, Field, Input, Loading, Modal, PageHeader, Textarea, formData } from '@/components/ui'

type Poll = { id: string; question: string; description: string | null; closes_at: string | null; created_at: string }
type Result = { option_id: string; poll_id: string; label: string; position: number; votes: number }

export default function Polls() {
  const { sid, isManager } = useSociety()
  const { session } = useAuth()
  const qc = useQueryClient()
  useLive('poll_votes')
  const polls = useRows<Poll>('polls', { order: 'created_at' })
  const del = useDelete('polls')
  const ids = (polls.data ?? []).map((p) => p.id)
  const results = useQuery({
    queryKey: ['poll_votes', 'results', ids.join()],
    enabled: ids.length > 0,
    queryFn: async () => {
      const [r, mine] = await Promise.all([
        supabase.from('poll_results').select('*').in('poll_id', ids).order('position'),
        supabase.from('poll_votes').select('poll_id, option_id').in('poll_id', ids).eq('user_id', session!.user.id),
      ])
      return { results: (r.data ?? []) as Result[], mine: new Map((mine.data ?? []).map((v) => [v.poll_id, v.option_id])) }
    },
  })
  const [create, setCreate] = useState(false)
  const [options, setOptions] = useState(['Yes', 'No'])

  async function vote(poll: string, option: string) {
    const { error } = await supabase.from('poll_votes').insert({ poll_id: poll, option_id: option })
    if (error) return toast.error(error.code === '23505' ? 'You already voted' : errMsg(error))
    toast.success('Vote recorded')
    qc.invalidateQueries({ queryKey: ['poll_votes'] })
  }
  async function createPoll(e: React.FormEvent<HTMLFormElement>) {
    const f = formData(e)
    const { data, error } = await supabase.from('polls').insert({ society_id: sid, question: f.question, description: f.description, closes_at: f.closes_at ? new Date(f.closes_at).toISOString() : null }).select('id').single()
    if (error) return toast.error(errMsg(error))
    const opts = options.map((o) => o.trim()).filter(Boolean).map((label, position) => ({ poll_id: data.id, label, position }))
    const r = await supabase.from('poll_options').insert(opts)
    if (r.error) return toast.error(errMsg(r.error))
    toast.success('Poll published')
    setCreate(false)
    setOptions(['Yes', 'No'])
    qc.invalidateQueries({ queryKey: ['polls'] })
  }

  if (polls.isLoading) return <Loading />
  return (
    <>
      <PageHeader title="Polls" subtitle="Decide together. One vote per member, results update live." actions={isManager && <Button onClick={() => setCreate(true)}><Plus className="size-4" /> New poll</Button>} />
      {!polls.data?.length ? (
        <Card><Empty icon={<Vote />} title="No polls yet" /></Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {polls.data.map((p) => {
            const opts = results.data?.results.filter((r) => r.poll_id === p.id) ?? []
            const total = opts.reduce((s, o) => s + Number(o.votes), 0)
            const mine = results.data?.mine.get(p.id)
            const closed = !!p.closes_at && new Date(p.closes_at) < new Date()
            return (
              <Card key={p.id}>
                <div className="flex items-start justify-between gap-3">
                  <h3 className="font-semibold">{p.question}</h3>
                  <Badge tone={closed ? 'zinc' : 'green'}>{closed ? 'Closed' : 'Open'}</Badge>
                </div>
                {p.description && <p className="mt-1 text-sm muted">{p.description}</p>}
                <div className="mt-4 space-y-2">
                  {opts.map((o) => {
                    const pct = total ? Math.round((Number(o.votes) / total) * 100) : 0
                    const showResult = !!mine || closed
                    return (
                      <button
                        key={o.option_id}
                        disabled={!!mine || closed}
                        onClick={() => vote(p.id, o.option_id)}
                        className={cn('relative w-full overflow-hidden rounded-xl border hairline px-4 py-2.5 text-left text-sm transition', !mine && !closed && 'hover:border-brand-500/50', mine === o.option_id && 'border-brand-500/60')}
                      >
                        {showResult && (
                          <motion.div className="absolute inset-y-0 left-0 bg-brand-500/15" initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }} />
                        )}
                        <span className="relative flex items-center justify-between">
                          <span className="flex items-center gap-2">{mine === o.option_id && <CheckCircle2 className="size-4 text-brand-500" />}{o.label}</span>
                          {showResult && <span className="tabular-nums muted">{pct}%</span>}
                        </span>
                      </button>
                    )
                  })}
                </div>
                <div className="mt-4 flex items-center justify-between text-xs muted">
                  <span>{total} {total === 1 ? 'vote' : 'votes'} · {ago(p.created_at)}{p.closes_at && ` · closes ${fmtDateTime(p.closes_at)}`}</span>
                  {isManager && <button onClick={() => confirm('Delete poll?') && del.mutate(p.id)} className="hover:text-red-500"><Trash2 className="size-3.5" /></button>}
                </div>
              </Card>
            )
          })}
        </div>
      )}
      <Modal open={create} onClose={() => setCreate(false)} title="New poll">
        <form onSubmit={createPoll} className="space-y-4">
          <Field label="Question"><Input name="question" required /></Field>
          <Field label="Details"><Textarea name="description" /></Field>
          <div className="space-y-2">
            <span className="text-xs font-medium text-zinc-600 dark:text-zinc-400">Options</span>
            {options.map((o, i) => (
              <div key={i} className="flex gap-2">
                <Input value={o} required onChange={(e) => setOptions(options.map((x, j) => (j === i ? e.target.value : x)))} />
                {options.length > 2 && <Button type="button" variant="ghost" onClick={() => setOptions(options.filter((_, j) => j !== i))}><Trash2 className="size-4" /></Button>}
              </div>
            ))}
            <Button type="button" variant="ghost" size="sm" onClick={() => setOptions([...options, ''])}><Plus className="size-3.5" /> Add option</Button>
          </div>
          <Field label="Closes at (optional)"><Input name="closes_at" type="datetime-local" /></Field>
          <Button type="submit" className="w-full">Publish poll</Button>
        </form>
      </Modal>
    </>
  )
}
