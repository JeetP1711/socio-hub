import { UserCog } from 'lucide-react'
import CrudPage from '@/components/CrudPage'
import { Badge } from '@/components/ui'
import { money } from '@/lib/utils'
import { useSociety } from '@/lib/society'

type Staff = { id: string; name: string; role: string; phone: string | null; salary: number | null; shift: string | null; joined_on: string | null; active: boolean }

export default function StaffPage() {
  const { isManager } = useSociety()
  return (
    <CrudPage<Staff>
      table="staff"
      title="Staff"
      order="name"
      ascending
      subtitle={(r) => `${r.filter((s) => s.active).length} active`}
      searchKeys={(r) => `${r.name} ${r.role} ${r.phone}`}
      emptyIcon={<UserCog />}
      cols={[
        { key: 'name', label: 'Name', render: (r) => <span className="font-medium">{r.name}</span> },
        { key: 'role', label: 'Role', render: (r) => <Badge tone="zinc">{r.role}</Badge> },
        { key: 'shift', label: 'Shift', className: 'hidden sm:table-cell', render: (r) => r.shift ?? '—' },
        { key: 'phone', label: 'Phone', render: (r) => (r.phone ? <a className="hover:text-brand-500" href={`tel:${r.phone}`} onClick={(e) => e.stopPropagation()}>{r.phone}</a> : '—') },
        ...(isManager ? [{ key: 'salary', label: 'Salary', className: 'hidden md:table-cell tabular-nums', render: (r: Staff) => (r.salary ? money(r.salary) : '—') }] : []),
        { key: 'active', label: 'Status', render: (r) => <Badge tone={r.active ? 'green' : 'zinc'}>{r.active ? 'Active' : 'Inactive'}</Badge> },
      ]}
      fields={[
        { name: 'name', label: 'Name', required: true },
        { name: 'role', label: 'Role', type: 'select', options: ['security', 'housekeeping', 'plumber', 'electrician', 'gardener', 'lift_operator', 'manager', 'driver', 'other'], required: true },
        { name: 'phone', label: 'Phone', type: 'tel' },
        { name: 'shift', label: 'Shift', placeholder: 'Day / Night / 9–6' },
        { name: 'salary', label: 'Monthly salary (₹)', type: 'number' },
        { name: 'joined_on', label: 'Joined on', type: 'date' },
        { name: 'active', label: 'Status', type: 'select', options: [{ value: 'true', label: 'Active' }, { value: 'false', label: 'Inactive' }], required: true },
      ]}
    />
  )
}
