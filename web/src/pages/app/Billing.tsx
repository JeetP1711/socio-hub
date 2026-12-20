import { useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { format } from 'date-fns'
import { Download, IndianRupee, Plus, Receipt, Smartphone, Timer } from 'lucide-react'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase'
import { useSociety } from '@/lib/society'
import { useRows, useSave } from '@/lib/data'
import { downloadCsv, errMsg, fmtDate, fmtDateTime, flatLabel, money } from '@/lib/utils'
import { Badge, Button, Card, Empty, Field, Input, Loading, Modal, PageHeader, Select, Table, Tabs, formData } from '@/components/ui'
import CountUp from '@/components/reactbits/CountUp'

type Bill = {
  id: string; flat_id: string; period: string; amount: number; late_fee: number; paid_amount: number; due_date: string
  status: string; invoice_no: string; flats: { number: string; owner_name: string | null; blocks: { name: string } | null } | null
}
type Payment = {
  id: string; amount: number; method: string; reference: string | null; receipt_no: string; paid_at: string
  flats: { number: string; blocks: { name: string } | null } | null; maintenance_bills: { period: string } | null
}

const due = (b: Bill) => Number(b.amount) + Number(b.late_fee) - Number(b.paid_amount)

export default function Billing() {
  const { isManager, sid, society } = useSociety()
  const qc = useQueryClient()
  const [tab, setTab] = useState<'bills' | 'payments'>('bills')
  const [period, setPeriod] = useState(format(new Date(), 'yyyy-MM'))
  const [status, setStatus] = useState('all')
  const [pay, setPay] = useState<Bill | null>(null)
  const [busy, setBusy] = useState(false)

  const bills = useRows<Bill>('maintenance_bills', {
    select: '*, flats(number, owner_name, blocks(name))',
    order: 'period',
    extraKey: [isManager ? period : 'mine'],
    filter: (q) => (isManager ? q.eq('period', `${period}-01`) : q),
  })
  const payments = useRows<Payment>('payments', { select: '*, flats(number, blocks(name)), maintenance_bills(period)', order: 'paid_at' })
  const savePay = useSave('payments', 'Payment recorded')

  const list = useMemo(() => (bills.data ?? []).filter((b) => status === 'all' || b.status === status)
    .sort((a, b) => flatLabel(a.flats).localeCompare(flatLabel(b.flats), undefined, { numeric: true })), [bills.data, status])
  const totals = useMemo(() => {
    const b = bills.data ?? []
    return {
      billed: b.reduce((s, x) => s + Number(x.amount) + Number(x.late_fee), 0),
      collected: b.reduce((s, x) => s + Number(x.paid_amount), 0),
      due: b.reduce((s, x) => s + Math.max(due(x), 0), 0),
    }
  }, [bills.data])

  async function rpc(fn: string, args: Record<string, unknown>, ok: (n: number) => string) {
    setBusy(true)
    const { data, error } = await supabase.rpc(fn, args)
    setBusy(false)
    if (error) return toast.error(errMsg(error))
    toast.success(ok(Number(data)))
    qc.invalidateQueries({ queryKey: ['maintenance_bills'] })
    qc.invalidateQueries({ queryKey: ['stats'] })
  }

  if (bills.isLoading) return <Loading />

  return (
    <>
      <PageHeader
        title="Maintenance"
        subtitle={isManager ? 'Generate monthly bills, record payments, chase dues.' : 'Your bills and payment history.'}
        actions={
          isManager && (
            <>
              <Button variant="secondary" onClick={() => downloadCsv(`bills-${period}.csv`, list.map((b) => ({ invoice: b.invoice_no, flat: flatLabel(b.flats), owner: b.flats?.owner_name, amount: b.amount, late_fee: b.late_fee, paid: b.paid_amount, status: b.status, due_date: b.due_date })))}>
                <Download className="size-4" /> Export
              </Button>
              <Button variant="secondary" loading={busy} onClick={() => rpc('apply_late_fees', { p_society: sid }, (n) => `Late fee added to ${n} bills`)}>
                <Timer className="size-4" /> Apply late fees
              </Button>
              <Button loading={busy} onClick={() => rpc('generate_bills', { p_society: sid, p_period: `${period}-01` }, (n) => (n ? `Generated ${n} bills` : 'Bills already exist for this month'))}>
                <Plus className="size-4" /> Generate {format(new Date(`${period}-01`), 'MMM')} bills
              </Button>
            </>
          )
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        {[
          { l: isManager ? 'Billed' : 'Total billed', v: totals.billed },
          { l: isManager ? 'Collected' : 'Paid', v: totals.collected },
          { l: 'Outstanding', v: totals.due },
        ].map((t, i) => (
          <Card key={t.l}>
            <p className="text-xs muted">{t.l}</p>
            <p className={`mt-1 text-2xl font-semibold tabular-nums ${i === 2 && t.v > 0 ? 'text-red-500' : ''}`}>₹<CountUp to={t.v} separator="," duration={0.8} /></p>
          </Card>
        ))}
      </div>

      {!isManager && society?.upi_id && totals.due > 0 && (
        <Card className="mb-6 flex flex-wrap items-center justify-between gap-3 border-brand-500/30">
          <div className="flex items-center gap-3"><Smartphone className="size-5 text-brand-500" /><span className="text-sm">Pay {money(totals.due)} to <b>{society.upi_id}</b>. The committee will mark it paid once received.</span></div>
          <a href={`upi://pay?pa=${encodeURIComponent(society.upi_id)}&pn=${encodeURIComponent(society.name)}&am=${totals.due}&cu=INR&tn=Maintenance`}>
            <Button>Pay with UPI</Button>
          </a>
        </Card>
      )}

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Tabs value={tab} onChange={setTab} items={[{ value: 'bills', label: 'Bills' }, { value: 'payments', label: 'Payments' }]} />
        {tab === 'bills' && isManager && (
          <>
            <Input type="month" value={period} onChange={(e) => setPeriod(e.target.value)} className="w-44" />
            <Select value={status} onChange={(e) => setStatus(e.target.value)} options={['all', 'pending', 'partial', 'overdue', 'paid', 'waived']} className="w-36" />
          </>
        )}
      </div>

      <Card className="p-0">
        {tab === 'bills' ? (
          <Table
            rows={list}
            empty={<Empty icon={<Receipt />} title="No bills" text={isManager ? 'Generate this month’s bills to get started. Vacant flats are skipped.' : 'You have no bills yet.'} />}
            cols={[
              { key: 'flat', label: 'Flat', render: (b) => <span className="font-medium">{flatLabel(b.flats)}</span> },
              { key: 'period', label: 'Month', render: (b) => fmtDate(b.period, 'MMM yyyy') },
              { key: 'owner', label: 'Owner', className: 'hidden md:table-cell', render: (b) => b.flats?.owner_name ?? '—' },
              { key: 'amount', label: 'Amount', className: 'tabular-nums', render: (b) => <>{money(Number(b.amount) + Number(b.late_fee))}{Number(b.late_fee) > 0 && <span className="ml-1 text-xs text-red-500">incl. late fee</span>}</> },
              { key: 'paid', label: 'Paid', className: 'tabular-nums hidden sm:table-cell', render: (b) => money(b.paid_amount) },
              { key: 'due', label: 'Due by', className: 'hidden lg:table-cell', render: (b) => fmtDate(b.due_date) },
              { key: 'status', label: 'Status', render: (b) => <Badge>{b.status}</Badge> },
              ...(isManager ? [{ key: 'act', label: '', className: 'text-right', render: (b: Bill) => due(b) > 0 && b.status !== 'waived' && <Button size="sm" variant="secondary" onClick={() => setPay(b)}><IndianRupee className="size-3.5" /> Record</Button> }] : []),
            ]}
          />
        ) : (
          <Table
            rows={payments.data ?? []}
            empty={<Empty title="No payments yet" />}
            cols={[
              { key: 'receipt', label: 'Receipt', render: (p) => <span className="font-mono text-xs">{p.receipt_no}</span> },
              { key: 'flat', label: 'Flat', render: (p) => flatLabel(p.flats) },
              { key: 'for', label: 'For', className: 'hidden md:table-cell', render: (p) => fmtDate(p.maintenance_bills?.period, 'MMM yyyy') },
              { key: 'amount', label: 'Amount', className: 'tabular-nums', render: (p) => money(p.amount) },
              { key: 'method', label: 'Method', render: (p) => <Badge tone="zinc">{p.method}</Badge> },
              { key: 'ref', label: 'Reference', className: 'hidden lg:table-cell', render: (p) => p.reference ?? '—' },
              { key: 'date', label: 'Date', render: (p) => fmtDateTime(p.paid_at) },
            ]}
          />
        )}
      </Card>

      <Modal open={!!pay} onClose={() => setPay(null)} title={`Record payment · ${flatLabel(pay?.flats)}`}>
        {pay && (
          <form
            onSubmit={(e) => {
              const f = formData(e)
              savePay.mutate(
                { bill_id: pay.id, flat_id: pay.flat_id, amount: Number(f.amount), method: f.method, reference: f.reference, paid_at: f.paid_at ? new Date(f.paid_at).toISOString() : undefined },
                { onSuccess: () => setPay(null) },
              )
            }}
            className="space-y-4"
          >
            <p className="text-sm muted">{fmtDate(pay.period, 'MMMM yyyy')} · outstanding {money(due(pay))}</p>
            <Field label="Amount (₹)"><Input name="amount" type="number" min={1} step="0.01" defaultValue={due(pay)} required /></Field>
            <Field label="Method"><Select name="method" options={['upi', 'cash', 'cheque', 'bank_transfer', 'card', 'other']} /></Field>
            <Field label="Reference / UTR / cheque no."><Input name="reference" /></Field>
            <Field label="Paid on"><Input name="paid_at" type="date" defaultValue={format(new Date(), 'yyyy-MM-dd')} /></Field>
            <Button type="submit" className="w-full" loading={savePay.isPending}>Save payment</Button>
          </form>
        )}
      </Modal>
    </>
  )
}
