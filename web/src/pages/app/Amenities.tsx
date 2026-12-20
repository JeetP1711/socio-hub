import { useState } from 'react'
import { format } from 'date-fns'
import { CalendarDays, Clock, Plus, Users } from 'lucide-react'
import { useAuth } from '@/lib/auth'
import { useSociety } from '@/lib/society'
import { useRows, useSave } from '@/lib/data'
import { fmtDateTime, money } from '@/lib/utils'
import { Badge, Button, Card, Empty, Field, Input, Loading, Modal, PageHeader, Table, Textarea, formData } from '@/components/ui'
import SpotlightCard from '@/components/reactbits/SpotlightCard'
import { isDark } from '@/lib/utils'

type Amenity = { id: string; name: string; description: string | null; capacity: number | null; open_time: string; close_time: string; fee_per_hour: number; active: boolean }
type Booking = { id: string; amenity_id: string; starts_at: string; ends_at: string; status: string; note: string | null; booked_by: string; amenities: { name: string } | null; profiles: { full_name: string } | null }

export default function Amenities() {
  const { isManager, current } = useSociety()
  const { session } = useAuth()
  const amenities = useRows<Amenity>('amenities', { order: 'name', ascending: true, live: false })
  const bookings = useRows<Booking>('amenity_bookings', {
    select: '*, amenities(name), profiles:booked_by(full_name)', order: 'starts_at', ascending: true,
    filter: (q) => q.gte('ends_at', new Date().toISOString()).eq('status', 'confirmed'),
  })
  const saveAmenity = useSave('amenities')
  const book = useSave('amenity_bookings', 'Booked')
  const [edit, setEdit] = useState<Partial<Amenity> | null>(null)
  const [booking, setBooking] = useState<Amenity | null>(null)

  if (amenities.isLoading) return <Loading />
  return (
    <>
      <PageHeader title="Amenities" subtitle="Book the clubhouse, courts and more. Double bookings are blocked automatically." actions={isManager && <Button variant="secondary" onClick={() => setEdit({ open_time: '06:00', close_time: '22:00', fee_per_hour: 0 })}><Plus className="size-4" /> Add amenity</Button>} />
      {amenities.data?.length ? (
        <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {amenities.data.map((a) => (
            <SpotlightCard key={a.id} theme={isDark() ? 'dark' : 'light'} spotlightColor="rgba(16,185,129,0.2)" className="flex flex-col rounded-2xl p-5">
              <div className="flex items-start justify-between">
                <p className="font-semibold">{a.name}</p>
                {!a.active && <Badge tone="zinc">Closed</Badge>}
              </div>
              <p className="mt-1 flex-1 text-sm muted">{a.description}</p>
              <div className="mt-4 flex flex-wrap gap-3 text-xs muted">
                <span className="flex items-center gap-1"><Clock className="size-3" />{a.open_time.slice(0, 5)}–{a.close_time.slice(0, 5)}</span>
                {a.capacity && <span className="flex items-center gap-1"><Users className="size-3" />{a.capacity}</span>}
                <span>{Number(a.fee_per_hour) ? `${money(a.fee_per_hour)}/hr` : 'Free'}</span>
              </div>
              <div className="mt-4 flex gap-2">
                <Button size="sm" className="flex-1" disabled={!a.active} onClick={() => setBooking(a)}>Book</Button>
                {isManager && <Button size="sm" variant="ghost" onClick={() => setEdit(a)}>Edit</Button>}
              </div>
            </SpotlightCard>
          ))}
        </div>
      ) : (
        <Card className="mb-8"><Empty icon={<CalendarDays />} title="No amenities yet" text={isManager ? 'Add your clubhouse, gym, pool or courts.' : 'Your committee has not added amenities yet.'} /></Card>
      )}

      <h2 className="mb-3 font-medium">Upcoming bookings</h2>
      <Card className="p-0">
        <Table
          rows={bookings.data ?? []}
          empty={<Empty title="No upcoming bookings" />}
          cols={[
            { key: 'amenity', label: 'Amenity', render: (b) => <span className="font-medium">{b.amenities?.name}</span> },
            { key: 'when', label: 'When', render: (b) => `${fmtDateTime(b.starts_at)} – ${format(new Date(b.ends_at), 'h:mm a')}` },
            { key: 'by', label: 'Booked by', render: (b) => b.profiles?.full_name ?? '—' },
            { key: 'note', label: 'Note', className: 'hidden md:table-cell', render: (b) => b.note ?? '—' },
            { key: 'act', label: '', className: 'text-right', render: (b) => (b.booked_by === session?.user.id || isManager) && <Button size="sm" variant="ghost" onClick={() => book.mutate({ id: b.id, status: 'cancelled' })}>Cancel</Button> },
          ]}
        />
      </Card>

      <Modal open={!!booking} onClose={() => setBooking(null)} title={`Book ${booking?.name ?? ''}`}>
        {booking && (
          <form
            onSubmit={(e) => {
              const f = formData(e)
              book.mutate(
                { amenity_id: booking.id, flat_id: current?.flat_id, booked_by: session?.user.id, note: f.note, starts_at: new Date(`${f.date}T${f.start}`).toISOString(), ends_at: new Date(`${f.date}T${f.end}`).toISOString() },
                { onSuccess: () => setBooking(null) },
              )
            }}
            className="space-y-4"
          >
            <Field label="Date"><Input name="date" type="date" required min={format(new Date(), 'yyyy-MM-dd')} defaultValue={format(new Date(), 'yyyy-MM-dd')} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="From"><Input name="start" type="time" required min={booking.open_time.slice(0, 5)} max={booking.close_time.slice(0, 5)} defaultValue="18:00" /></Field>
              <Field label="To"><Input name="end" type="time" required min={booking.open_time.slice(0, 5)} max={booking.close_time.slice(0, 5)} defaultValue="19:00" /></Field>
            </div>
            <Field label="Note"><Input name="note" placeholder="Birthday party, practice…" /></Field>
            <Button type="submit" className="w-full" loading={book.isPending}>Confirm booking</Button>
          </form>
        )}
      </Modal>

      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? 'Edit amenity' : 'Add amenity'}>
        {edit && (
          <form onSubmit={(e) => { const f = formData(e); saveAmenity.mutate({ ...(edit.id ? { id: edit.id } : {}), ...f, capacity: f.capacity ? Number(f.capacity) : null, fee_per_hour: Number(f.fee_per_hour ?? 0), active: f.active === 'on' }, { onSuccess: () => setEdit(null) }) }} className="space-y-4">
            <Field label="Name"><Input name="name" required defaultValue={edit.name} /></Field>
            <Field label="Description"><Textarea name="description" defaultValue={edit.description ?? ''} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Opens"><Input name="open_time" type="time" defaultValue={edit.open_time?.slice(0, 5)} /></Field>
              <Field label="Closes"><Input name="close_time" type="time" defaultValue={edit.close_time?.slice(0, 5)} /></Field>
              <Field label="Capacity"><Input name="capacity" type="number" defaultValue={edit.capacity ?? ''} /></Field>
              <Field label="Fee per hour (₹)"><Input name="fee_per_hour" type="number" defaultValue={edit.fee_per_hour} /></Field>
            </div>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked={edit.active ?? true} className="accent-emerald-500" /> Open for booking</label>
            <Button type="submit" className="w-full" loading={saveAmenity.isPending}>Save</Button>
          </form>
        )}
      </Modal>
    </>
  )
}
