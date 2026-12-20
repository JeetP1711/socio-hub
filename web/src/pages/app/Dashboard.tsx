import { Link } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { AlertTriangle, ArrowUpRight, Building2, CalendarDays, IndianRupee, Megaphone, ShieldCheck, Sparkles, Users, Wrench } from 'lucide-react'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase'
import { useSociety } from '@/lib/society'
import { useAuth } from '@/lib/auth'
import { useLive, useRows } from '@/lib/data'
import { ago, cn, errMsg, isDark, money } from '@/lib/utils'
import { Badge, Button, Card, Empty, Loading } from '@/components/ui'
import CountUp from '@/components/reactbits/CountUp'
import SpotlightCard from '@/components/reactbits/SpotlightCard'
import AnimatedContent from '@/components/reactbits/AnimatedContent'
import ShinyText from '@/components/reactbits/ShinyText'

type Stats = {
  is_manager: boolean
  flats_total: number
  flats_occupied: number
  members: number
  pending_members: number
  billed_this_month: number
  collected_this_month: number
  outstanding: number
  overdue_bills: number
  expenses_this_month: number
  open_complaints: number
  visitors_today: number
  visitors_inside: number
  bookings_upcoming: number
  monthly: { label: string; collected: number; spent: number }[]
}

function Stat({ label, value, prefix, icon: Icon, sub, to, tone = 'brand' }: { label: string; value: number; prefix?: string; icon: typeof Users; sub?: string; to: string; tone?: 'brand' | 'amber' | 'red' | 'sky' }) {
  const toneCls = { brand: 'text-brand-500 bg-brand-500/10', amber: 'text-amber-500 bg-amber-500/10', red: 'text-red-500 bg-red-500/10', sky: 'text-sky-500 bg-sky-500/10' }[tone]
  return (
    <Link to={to} className="group block">
      <SpotlightCard theme={isDark() ? 'dark' : 'light'} spotlightColor="rgba(16,185,129,0.18)" className="h-full rounded-2xl p-5">
        <div className="flex items-start justify-between">
          <div className={cn('grid size-9 place-items-center rounded-xl', toneCls)}><Icon className="size-4" /></div>
          <ArrowUpRight className="size-4 opacity-0 transition group-hover:opacity-60" />
        </div>
        <p className="mt-4 text-xs muted">{label}</p>
        <p className="mt-1 text-2xl font-semibold tracking-tight tabular-nums">
          {prefix}
          <CountUp to={Number(value)} duration={1.2} separator="," />
        </p>
        {sub && <p className="mt-1 text-xs muted">{sub}</p>}
      </SpotlightCard>
    </Link>
  )
}

export default function Dashboard() {
  const { sid, society, isManager, isAdmin, role } = useSociety()
  const { profile } = useAuth()
  const qc = useQueryClient()
  useLive(['maintenance_bills', 'payments', 'complaints', 'visitors', 'expenses', 'memberships', 'notices', 'amenity_bookings'])

  const stats = useQuery({
    queryKey: ['stats', sid],
    enabled: !!sid,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('dashboard_stats', { p_society: sid })
      if (error) throw error
      return data as Stats
    },
  })
  const notices = useRows<{ id: string; title: string; category: string; pinned: boolean; created_at: string }>('notices', {
    order: 'created_at', extraKey: ['dash'], filter: (q) => q.limit(4),
  })
  const complaints = useRows<{ id: string; title: string; status: string; priority: string; created_at: string }>('complaints', {
    order: 'created_at', extraKey: ['dash'], filter: (q) => q.in('status', ['open', 'assigned', 'in_progress']).limit(5),
  })

  async function seed() {
    const t = toast.loading('Loading demo data…')
    const { error } = await supabase.rpc('seed_demo', { p_society: sid })
    toast.dismiss(t)
    if (error) return toast.error(errMsg(error))
    toast.success('Demo data loaded')
    qc.invalidateQueries()
  }

  if (stats.isLoading || !stats.data) return <Loading />
  const s = stats.data
  const hour = new Date().getHours()
  const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'
  const collectionRate = s.billed_this_month ? Math.round((s.collected_this_month / s.billed_this_month) * 100) : 0

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm muted">{greet}, {profile?.full_name?.split(' ')[0]}</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight">
            <ShinyText text={society?.name ?? ''} speed={3} color={isDark() ? '#d4d4d8' : '#27272a'} shineColor="#34d399" />
          </h1>
        </div>
        {isManager && (
          <div className="flex gap-2">
            <Link to="/app/notices"><Button variant="secondary"><Megaphone className="size-4" /> Post notice</Button></Link>
            <Link to="/app/billing"><Button><IndianRupee className="size-4" /> Billing</Button></Link>
          </div>
        )}
      </div>

      {isAdmin && s.flats_total === 0 && (
        <Card className="flex flex-wrap items-center justify-between gap-4 border-brand-500/30 bg-brand-500/[0.04]">
          <div className="flex items-center gap-3">
            <Sparkles className="size-5 text-brand-500" />
            <div>
              <p className="font-medium">Your society is empty</p>
              <p className="text-sm muted">Add your blocks and flats, or load demo data to explore every feature.</p>
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={seed}>Load demo data</Button>
            <Link to="/app/flats"><Button>Add flats</Button></Link>
          </div>
        </Card>
      )}

      {isManager && s.pending_members > 0 && (
        <Link to="/app/members" className="surface flex items-center gap-3 border-amber-500/30 p-4 text-sm">
          <AlertTriangle className="size-4 text-amber-500" />
          {s.pending_members} {s.pending_members === 1 ? 'person is' : 'people are'} waiting for approval
          <ArrowUpRight className="ml-auto size-4 muted" />
        </Link>
      )}

      <AnimatedContent distance={24} duration={0.6} stagger={0.06} trigger="mount">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Stat label={isManager ? 'Collected this month' : 'Paid this month'} value={s.collected_this_month} prefix="₹" icon={IndianRupee} to="/app/billing"
            sub={s.billed_this_month ? `${collectionRate}% of ${money(s.billed_this_month)}` : 'No bills this month'} />
          <Stat label="Outstanding dues" value={s.outstanding} prefix="₹" icon={AlertTriangle} tone={s.overdue_bills ? 'red' : 'amber'} to="/app/billing"
            sub={`${s.overdue_bills} overdue ${s.overdue_bills === 1 ? 'bill' : 'bills'}`} />
          <Stat label="Open complaints" value={s.open_complaints} icon={Wrench} tone="amber" to="/app/complaints" />
          <Stat label="Visitors today" value={s.visitors_today} icon={ShieldCheck} tone="sky" to="/app/visitors" sub={`${s.visitors_inside} inside now`} />
        </div>
      </AnimatedContent>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <p className="font-medium">Collections vs expenses</p>
              <p className="text-xs muted">Last 6 months</p>
            </div>
            <div className="flex gap-4 text-xs muted">
              <span className="flex items-center gap-1.5"><i className="size-2 rounded-full bg-brand-500" /> Collected</span>
              <span className="flex items-center gap-1.5"><i className="size-2 rounded-full bg-zinc-400" /> Spent</span>
            </div>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={s.monthly} margin={{ left: -12, right: 4, top: 4 }}>
                <defs>
                  <linearGradient id="gc" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10b981" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="currentColor" className="text-zinc-200 dark:text-white/5" vertical={false} />
                <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={12} stroke="#71717a" />
                <YAxis tickLine={false} axisLine={false} fontSize={12} stroke="#71717a" tickFormatter={(v) => (v >= 1000 ? `${Math.round(v / 1000)}k` : v)} />
                <Tooltip
                  contentStyle={{ background: isDark() ? '#11151a' : '#fff', border: '1px solid rgba(127,127,127,.2)', borderRadius: 12, fontSize: 12 }}
                  formatter={(v) => money(Number(v))}
                />
                <Area type="monotone" dataKey="spent" stroke="#a1a1aa" strokeWidth={1.5} fill="transparent" name="Spent" />
                <Area type="monotone" dataKey="collected" stroke="#10b981" strokeWidth={2} fill="url(#gc)" name="Collected" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <p className="mb-4 font-medium">Society at a glance</p>
          <div className="space-y-4 text-sm">
            {[
              { icon: Building2, l: 'Flats occupied', v: `${s.flats_occupied} / ${s.flats_total}` },
              { icon: Users, l: 'Active members', v: s.members },
              { icon: CalendarDays, l: 'Upcoming bookings', v: s.bookings_upcoming },
              { icon: IndianRupee, l: 'Spent this month', v: money(s.expenses_this_month) },
            ].map((r) => (
              <div key={r.l} className="flex items-center gap-3">
                <r.icon className="size-4 muted" />
                <span className="flex-1 muted">{r.l}</span>
                <span className="font-medium tabular-nums">{r.v}</span>
              </div>
            ))}
            {s.flats_total > 0 && (
              <div>
                <div className="mb-1.5 flex justify-between text-xs muted"><span>Occupancy</span><span>{Math.round((s.flats_occupied / s.flats_total) * 100)}%</span></div>
                <div className="h-1.5 overflow-hidden rounded-full bg-zinc-100 dark:bg-white/5">
                  <div className="h-full rounded-full bg-brand-500 transition-all duration-1000" style={{ width: `${(s.flats_occupied / s.flats_total) * 100}%` }} />
                </div>
              </div>
            )}
            <p className="pt-2 text-xs muted">Signed in as {role}</p>
          </div>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-0">
          <div className="flex items-center justify-between border-b hairline px-5 py-4">
            <p className="font-medium">Latest notices</p>
            <Link to="/app/notices" className="text-xs text-brand-500">View all</Link>
          </div>
          {notices.data?.length ? (
            notices.data.map((n) => (
              <div key={n.id} className="flex items-center gap-3 border-b hairline px-5 py-3 last:border-0">
                <Megaphone className={cn('size-4', n.pinned ? 'text-brand-500' : 'muted')} />
                <span className="flex-1 truncate text-sm">{n.title}</span>
                <span className="text-xs muted">{ago(n.created_at)}</span>
              </div>
            ))
          ) : (
            <Empty title="No notices yet" />
          )}
        </Card>
        <Card className="p-0">
          <div className="flex items-center justify-between border-b hairline px-5 py-4">
            <p className="font-medium">Open complaints</p>
            <Link to="/app/complaints" className="text-xs text-brand-500">Helpdesk</Link>
          </div>
          {complaints.data?.length ? (
            complaints.data.map((c) => (
              <div key={c.id} className="flex items-center gap-3 border-b hairline px-5 py-3 last:border-0">
                <span className="flex-1 truncate text-sm">{c.title}</span>
                <Badge>{c.priority}</Badge>
                <Badge>{c.status}</Badge>
              </div>
            ))
          ) : (
            <Empty title="All clear" text="No open complaints right now." />
          )}
        </Card>
      </div>
    </div>
  )
}
