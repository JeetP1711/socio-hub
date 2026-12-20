import { useState } from 'react'
import { Copy } from 'lucide-react'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/lib/auth'
import { useSociety } from '@/lib/society'
import { errMsg } from '@/lib/utils'
import { Button, Card, Field, Input, PageHeader, formData } from '@/components/ui'

export default function Settings() {
  const { society, isAdmin, reload, current } = useSociety()
  const { profile, refreshProfile, session } = useAuth()
  const [busy, setBusy] = useState('')

  async function saveSociety(e: React.FormEvent<HTMLFormElement>) {
    const f = formData(e)
    setBusy('society')
    const { error } = await supabase.from('societies').update({
      name: f.name, address: f.address, city: f.city, state: f.state, pincode: f.pincode, upi_id: f.upi_id,
      default_maintenance: Number(f.default_maintenance ?? 0), due_day: Number(f.due_day ?? 10), late_fee: Number(f.late_fee ?? 0),
    }).eq('id', society!.id)
    setBusy('')
    if (error) return toast.error(errMsg(error))
    toast.success('Society updated')
    reload()
  }
  async function saveProfile(e: React.FormEvent<HTMLFormElement>) {
    const f = formData(e)
    setBusy('profile')
    const { error } = await supabase.from('profiles').update({ full_name: f.full_name, phone: f.phone }).eq('id', session!.user.id)
    if (!error && f.password) {
      const r = await supabase.auth.updateUser({ password: f.password })
      if (r.error) toast.error(errMsg(r.error))
    }
    setBusy('')
    if (error) return toast.error(errMsg(error))
    toast.success('Profile updated')
    refreshProfile()
  }
  async function leave() {
    if (!confirm(`Leave ${society?.name}?`)) return
    const { error } = await supabase.from('memberships').delete().eq('id', current!.id)
    if (error) return toast.error(errMsg(error))
    localStorage.removeItem('sociohub.society')
    reload()
  }

  return (
    <>
      <PageHeader title="Settings" />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="mb-4 font-medium">Your profile</h2>
          <form onSubmit={saveProfile} className="space-y-4">
            <Field label="Full name"><Input name="full_name" defaultValue={profile?.full_name} required /></Field>
            <Field label="Phone"><Input name="phone" defaultValue={profile?.phone ?? ''} /></Field>
            <Field label="Email"><Input value={session?.user.email ?? ''} disabled /></Field>
            <Field label="New password" hint="Leave empty to keep your current password"><Input name="password" type="password" minLength={6} autoComplete="new-password" /></Field>
            <Button type="submit" loading={busy === 'profile'}>Save profile</Button>
          </form>
        </Card>

        <Card>
          <h2 className="mb-1 font-medium">Invite code</h2>
          <p className="mb-4 text-sm muted">Residents use this to join {society?.name}.</p>
          <div className="flex items-center justify-between rounded-2xl border border-dashed border-brand-500/40 bg-brand-500/5 p-4">
            <span className="font-mono text-2xl font-semibold tracking-[0.3em] text-brand-500">{society?.invite_code}</span>
            <Button variant="ghost" onClick={() => { navigator.clipboard.writeText(society?.invite_code ?? ''); toast.success('Copied') }}><Copy className="size-4" /></Button>
          </div>
          {!isAdmin && <Button variant="danger" className="mt-6" onClick={leave}>Leave society</Button>}
        </Card>

        {isAdmin && society && (
          <Card className="lg:col-span-2">
            <h2 className="mb-4 font-medium">Society details & billing rules</h2>
            <form onSubmit={saveSociety} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Field label="Name" className="sm:col-span-2 lg:col-span-3"><Input name="name" defaultValue={society.name} required /></Field>
              <Field label="Address" className="sm:col-span-2 lg:col-span-3"><Input name="address" defaultValue={society.address ?? ''} /></Field>
              <Field label="City"><Input name="city" defaultValue={society.city ?? ''} /></Field>
              <Field label="State"><Input name="state" defaultValue={society.state ?? ''} /></Field>
              <Field label="Pincode"><Input name="pincode" defaultValue={society.pincode ?? ''} /></Field>
              <Field label="Monthly maintenance (₹)"><Input name="default_maintenance" type="number" defaultValue={society.default_maintenance} /></Field>
              <Field label="Due day of month"><Input name="due_day" type="number" min={1} max={28} defaultValue={society.due_day} /></Field>
              <Field label="Late fee (₹)"><Input name="late_fee" type="number" defaultValue={society.late_fee} /></Field>
              <Field label="Society UPI ID" hint="Residents see a Pay with UPI button" className="sm:col-span-2 lg:col-span-3"><Input name="upi_id" placeholder="greenpark@okhdfcbank" defaultValue={society.upi_id ?? ''} /></Field>
              <div><Button type="submit" loading={busy === 'society'}>Save society</Button></div>
            </form>
          </Card>
        )}
      </div>
    </>
  )
}
