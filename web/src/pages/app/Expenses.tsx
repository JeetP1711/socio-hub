import { useMemo } from 'react'
import { Wallet } from 'lucide-react'
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis } from 'recharts'
import CrudPage from '@/components/CrudPage'
import { Badge, Card } from '@/components/ui'
import { fmtDate, isDark, money, titleCase } from '@/lib/utils'

type Expense = { id: string; category: string; title: string; amount: number; vendor: string | null; spent_on: string; notes: string | null }
const CATS = ['electricity', 'water', 'security', 'cleaning', 'repairs', 'lift_maintenance', 'gardening', 'staff_salary', 'events', 'other']

function Breakdown({ rows }: { rows: Expense[] }) {
  const data = useMemo(() => {
    const since = new Date(); since.setMonth(since.getMonth() - 1)
    const m = new Map<string, number>()
    rows.filter((r) => new Date(r.spent_on) >= since).forEach((r) => m.set(r.category, (m.get(r.category) ?? 0) + Number(r.amount)))
    return [...m.entries()].map(([k, v]) => ({ name: titleCase(k), value: v })).sort((a, b) => b.value - a.value)
  }, [rows])
  if (!data.length) return null
  return (
    <Card className="mb-6">
      <p className="mb-3 text-sm font-medium">Last 30 days by category</p>
      <div className="h-44">
        <ResponsiveContainer>
          <BarChart data={data}>
            <XAxis dataKey="name" fontSize={11} tickLine={false} axisLine={false} stroke="#71717a" />
            <Tooltip cursor={{ fill: 'rgba(127,127,127,.08)' }} formatter={(v) => money(Number(v))} contentStyle={{ background: isDark() ? '#11151a' : '#fff', borderRadius: 12, border: '1px solid rgba(127,127,127,.2)', fontSize: 12 }} />
            <Bar dataKey="value" fill="#10b981" radius={[6, 6, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Card>
  )
}

export default function Expenses() {
  return (
    <CrudPage<Expense>
      table="expenses"
      title="Expenses"
      order="spent_on"
      subtitle={(r) => `${money(r.reduce((s, x) => s + Number(x.amount), 0))} recorded · visible to all members for transparency`}
      header={(r) => <Breakdown rows={r} />}
      searchKeys={(r) => `${r.title} ${r.vendor} ${r.category}`}
      csvName="expenses.csv"
      emptyIcon={<Wallet />}
      cols={[
        { key: 'spent_on', label: 'Date', render: (r) => fmtDate(r.spent_on) },
        { key: 'title', label: 'Title', render: (r) => <span className="font-medium">{r.title}</span> },
        { key: 'category', label: 'Category', render: (r) => <Badge tone="zinc">{r.category}</Badge> },
        { key: 'vendor', label: 'Vendor', className: 'hidden md:table-cell', render: (r) => r.vendor ?? '—' },
        { key: 'amount', label: 'Amount', className: 'text-right tabular-nums', render: (r) => money(r.amount) },
      ]}
      fields={[
        { name: 'title', label: 'Title', required: true, full: true },
        { name: 'amount', label: 'Amount (₹)', type: 'number', required: true },
        { name: 'category', label: 'Category', type: 'select', options: CATS, required: true },
        { name: 'vendor', label: 'Vendor' },
        { name: 'spent_on', label: 'Date', type: 'date', required: true },
        { name: 'notes', label: 'Notes', type: 'textarea' },
      ]}
    />
  )
}
