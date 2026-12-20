import { useEffect } from 'react'
import { useMutation, useQuery, useQueryClient, type QueryKey } from '@tanstack/react-query'
import { toast } from 'sonner'
import { supabase } from './supabase'
import { useSociety } from './society'
import { errMsg } from './utils'

/** Re-fetch queries whose key starts with `table` whenever that table changes for this society. */
export function useLive(table: string | string[]) {
  const { sid } = useSociety()
  const qc = useQueryClient()
  const tables = Array.isArray(table) ? table : [table]
  const key = tables.join(',')
  useEffect(() => {
    if (!sid) return
    let ch = supabase.channel(`live:${key}:${sid}`)
    for (const t of tables) {
      ch = ch.on('postgres_changes', { event: '*', schema: 'public', table: t, filter: `society_id=eq.${sid}` }, () => {
        qc.invalidateQueries({ queryKey: [t] })
        qc.invalidateQueries({ queryKey: ['stats'] })
      })
    }
    ch.subscribe()
    return () => void supabase.removeChannel(ch)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sid, key, qc])
}

/** Query rows from a society-scoped table; `build` adds selects / filters / ordering. */
export function useRows<T>(
  table: string,
  opts: { select?: string; order?: string; ascending?: boolean; extraKey?: unknown[]; filter?: (q: any) => any; live?: boolean } = {},
) {
  const { sid } = useSociety()
  useLive(opts.live === false ? [] : table)
  return useQuery({
    queryKey: [table, sid, opts.select, opts.order, ...(opts.extraKey ?? [])] as QueryKey,
    enabled: !!sid,
    queryFn: async () => {
      let q = supabase.from(table).select(opts.select ?? '*').eq('society_id', sid)
      if (opts.filter) q = opts.filter(q)
      if (opts.order) q = q.order(opts.order, { ascending: opts.ascending ?? false })
      const { data, error } = await q.limit(1000)
      if (error) throw error
      return (data ?? []) as T[]
    },
  })
}

/** Insert / update / delete helpers with toasts and cache refresh. */
export function useSave(table: string, success = 'Saved') {
  const { sid } = useSociety()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (row: Record<string, unknown> & { id?: string }) => {
      const { id, ...rest } = row
      const res = id
        ? await supabase.from(table).update(rest).eq('id', id)
        : await supabase.from(table).insert({ society_id: sid, ...rest })
      if (res.error) throw res.error
    },
    onSuccess: () => {
      toast.success(success)
      qc.invalidateQueries({ queryKey: [table] })
      qc.invalidateQueries({ queryKey: ['stats'] })
    },
    onError: (e) => toast.error(errMsg(e)),
  })
}

export function useDelete(table: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from(table).delete().eq('id', id)
      if (error) throw error
    },
    onSuccess: () => {
      toast.success('Deleted')
      qc.invalidateQueries({ queryKey: [table] })
      qc.invalidateQueries({ queryKey: ['stats'] })
    },
    onError: (e) => toast.error(errMsg(e)),
  })
}

export type FlatOption = { id: string; number: string; blocks: { name: string } | null }
export function useFlatOptions() {
  return useRows<FlatOption>('flats', { select: 'id, number, blocks(name)', order: 'number', ascending: true, live: false })
}
