import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from './supabase'
import { useAuth } from './auth'

export type Role = 'admin' | 'committee' | 'resident' | 'guard' | 'staff'

export type Society = {
  id: string
  name: string
  address: string | null
  city: string | null
  state: string | null
  pincode: string | null
  invite_code: string
  default_maintenance: number
  due_day: number
  late_fee: number
  upi_id: string | null
}

export type Membership = {
  id: string
  society_id: string
  role: Role
  status: 'pending' | 'active' | 'rejected'
  flat_id: string | null
  societies: Society
}

type SocietyCtx = {
  memberships: Membership[]
  loading: boolean
  current: Membership | null
  society: Society | null
  sid: string
  role: Role | null
  isManager: boolean
  isAdmin: boolean
  isGuard: boolean
  select: (societyId: string) => void
  reload: () => void
}

const Ctx = createContext<SocietyCtx>(null as unknown as SocietyCtx)
const KEY = 'sociohub.society'

export function SocietyProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth()
  const qc = useQueryClient()
  const uid = session?.user.id
  const [selected, setSelected] = useState<string | null>(() => localStorage.getItem(KEY))

  const q = useQuery({
    queryKey: ['memberships', uid],
    enabled: !!uid,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('memberships')
        .select('id, society_id, role, status, flat_id, societies(*)')
        .eq('user_id', uid!)
        .order('created_at')
      if (error) throw error
      return (data ?? []) as unknown as Membership[]
    },
  })

  // live: approval of a pending membership shows up instantly
  useEffect(() => {
    if (!uid) return
    const ch = supabase
      .channel('my-memberships')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'memberships', filter: `user_id=eq.${uid}` }, () =>
        qc.invalidateQueries({ queryKey: ['memberships', uid] }),
      )
      .subscribe()
    return () => void supabase.removeChannel(ch)
  }, [uid, qc])

  const memberships = useMemo(() => q.data ?? [], [q.data])
  const active = memberships.filter((m) => m.status === 'active')
  const current = active.find((m) => m.society_id === selected) ?? active[0] ?? null

  const value: SocietyCtx = {
    memberships,
    loading: q.isLoading,
    current,
    society: current?.societies ?? null,
    sid: current?.society_id ?? '',
    role: current?.role ?? null,
    isManager: current?.role === 'admin' || current?.role === 'committee',
    isAdmin: current?.role === 'admin',
    isGuard: current?.role === 'guard',
    select: (id) => {
      localStorage.setItem(KEY, id)
      setSelected(id)
    },
    reload: () => void q.refetch(),
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export const useSociety = () => useContext(Ctx)
