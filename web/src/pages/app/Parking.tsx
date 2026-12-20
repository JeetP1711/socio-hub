import { Car } from 'lucide-react'
import CrudPage from '@/components/CrudPage'
import { Badge } from '@/components/ui'
import { useFlatOptions } from '@/lib/data'
import { flatLabel } from '@/lib/utils'

type Slot = { id: string; code: string; kind: string; flat_id: string | null; flats: { number: string; blocks: { name: string } | null } | null }

export default function Parking() {
  const flats = useFlatOptions()
  return (
    <CrudPage<Slot>
      table="parking_slots"
      title="Parking"
      select="*, flats(number, blocks(name))"
      order="code"
      ascending
      subtitle={(r) => `${r.length} slots · ${r.filter((s) => s.flat_id).length} allotted`}
      searchKeys={(r) => `${r.code} ${flatLabel(r.flats)}`}
      emptyIcon={<Car />}
      cols={[
        { key: 'code', label: 'Slot', render: (r) => <span className="font-mono font-medium">{r.code}</span> },
        { key: 'kind', label: 'Type', render: (r) => <Badge tone="zinc">{r.kind}</Badge> },
        { key: 'flat', label: 'Allotted to', render: (r) => (r.flats ? flatLabel(r.flats) : <span className="muted">Free</span>) },
      ]}
      fields={[
        { name: 'code', label: 'Slot code', required: true, placeholder: 'P-001' },
        { name: 'kind', label: 'Type', type: 'select', options: ['car', 'bike', 'ev', 'visitor'], required: true },
        { name: 'flat_id', label: 'Allot to flat', type: 'select', options: (flats.data ?? []).map((f) => ({ value: f.id, label: flatLabel(f) })), full: true },
      ]}
    />
  )
}
