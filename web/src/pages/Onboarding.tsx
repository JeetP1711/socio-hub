import { useState } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { motion } from 'motion/react'
import { Building2, Clock, KeyRound, LogOut } from 'lucide-react'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/lib/auth'
import { useSociety } from '@/lib/society'
import { errMsg, isDark } from "@/lib/utils"
import { Button, Field, Input, Select, formData } from '@/components/ui'
import SpotlightCard from '@/components/reactbits/SpotlightCard'

type Preview = { id: string; name: string; city: string | null; flats: { id: string; label: string }[] }

export default function Onboarding() {
  const { memberships, current, loading, reload, select } = useSociety()
  const { signOut, profile } = useAuth()
  const [params] = useSearchParams()
  const nav = useNavigate()
  const [mode, setMode] = useState<'pick' | 'create' | 'join'>('pick')
  const [busy, setBusy] = useState(false)
  const [preview, setPreview] = useState<Preview | null>(null)
  const [code, setCode] = useState('')
  const pending = memberships.filter((m) => m.status === 'pending')

  if (!loading && current && !params.get('add')) return <Navigate to="/app" replace />

  async function create(e: React.FormEvent<HTMLFormElement>) {
    const f = formData(e)
    setBusy(true)
    const { data, error } = await supabase.rpc('create_society', {
      p_name: f.name, p_address: f.address, p_city: f.city, p_state: f.state, p_pincode: f.pincode,
      p_default_maintenance: Number(f.maintenance ?? 0), p_due_day: Number(f.due_day ?? 10), p_late_fee: Number(f.late_fee ?? 0),
    })
    setBusy(false)
    if (error) return toast.error(errMsg(error))
    toast.success('Society created')
    select(data as string)
    reload()
    nav('/app')
  }

  async function lookup() {
    setBusy(true)
    const { data, error } = await supabase.rpc('preview_society', { p_code: code })
    setBusy(false)
    if (error || !data) return toast.error('No society found for that code')
    setPreview(data as Preview)
  }

  async function join(e: React.FormEvent<HTMLFormElement>) {
    const f = formData(e)
    setBusy(true)
    const { error } = await supabase.rpc('join_society', { p_code: code, p_flat_id: f.flat_id, p_resident_type: f.resident_type ?? 'owner' })
    setBusy(false)
    if (error) return toast.error(errMsg(error))
    toast.success('Request sent. The society admin will approve you.')
    setPreview(null)
    setMode('pick')
    reload()
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-3xl flex-col justify-center px-5 py-16">
      <div className="mb-10 flex items-center justify-between">
        <div className="flex items-center gap-2"><img src="/logo.svg" className="size-7" alt="" /><span className="font-semibold">SocioHub</span></div>
        <button onClick={signOut} className="flex items-center gap-1.5 text-sm muted hover:text-zinc-900 dark:hover:text-white"><LogOut className="size-4" /> Sign out</button>
      </div>
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className="text-3xl font-semibold tracking-tight">Hi {profile?.full_name?.split(' ')[0] || 'there'}, let's get you set up</h1>
        <p className="mt-2 muted">Start a new society as its admin, or join yours with the invite code from your committee.</p>

        {pending.length > 0 && (
          <div className="surface mt-6 flex items-center gap-3 p-4 text-sm">
            <Clock className="size-5 text-amber-500" />
            <div>
              Waiting for approval from <b>{pending.map((p) => p.societies?.name ?? 'your society').join(', ')}</b>. This page updates on its own once you're approved.
            </div>
          </div>
        )}

        {mode === 'pick' && (
          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            {[
              { m: 'create' as const, icon: Building2, t: 'Create a society', d: 'For committee members and managers. You become the admin.' },
              { m: 'join' as const, icon: KeyRound, t: 'Join with invite code', d: 'For residents, guards and staff. An admin approves you.' },
            ].map((o) => (
              <button key={o.m} onClick={() => setMode(o.m)} className="text-left">
                <SpotlightCard theme={isDark() ? "dark" : "light"} className="h-full rounded-2xl p-6" spotlightColor="rgba(16,185,129,0.22)">
                  <o.icon className="size-6 text-brand-500" />
                  <p className="mt-4 font-semibold">{o.t}</p>
                  <p className="mt-1 text-sm muted">{o.d}</p>
                </SpotlightCard>
              </button>
            ))}
          </div>
        )}

        {mode === 'create' && (
          <form onSubmit={create} className="surface mt-8 grid gap-4 p-6 sm:grid-cols-2">
            <Field label="Society name" className="sm:col-span-2"><Input name="name" required placeholder="Green Park Residency" /></Field>
            <Field label="Address" className="sm:col-span-2"><Input name="address" placeholder="Near SG Highway" /></Field>
            <Field label="City"><Input name="city" placeholder="Ahmedabad" /></Field>
            <Field label="State"><Input name="state" placeholder="Gujarat" /></Field>
            <Field label="Pincode"><Input name="pincode" inputMode="numeric" /></Field>
            <Field label="Monthly maintenance (₹ per flat)"><Input name="maintenance" type="number" min={0} defaultValue={2500} /></Field>
            <Field label="Due day of month"><Input name="due_day" type="number" min={1} max={28} defaultValue={10} /></Field>
            <Field label="Late fee (₹)"><Input name="late_fee" type="number" min={0} defaultValue={100} /></Field>
            <div className="flex gap-2 sm:col-span-2">
              <Button type="button" variant="ghost" onClick={() => setMode('pick')}>Back</Button>
              <Button type="submit" loading={busy}>Create society</Button>
            </div>
          </form>
        )}

        {mode === 'join' && (
          <div className="surface mt-8 space-y-4 p-6">
            <Field label="Invite code" hint="Ask your society admin. It's in Settings in their app.">
              <div className="flex gap-2">
                <Input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="A1B2C3D4" className="font-mono tracking-widest" />
                <Button type="button" onClick={lookup} loading={busy && !preview} disabled={code.length < 4}>Find</Button>
              </div>
            </Field>
            {preview && (
              <form onSubmit={join} className="space-y-4 border-t hairline pt-4">
                <p className="text-sm">Joining <b>{preview.name}</b>{preview.city ? `, ${preview.city}` : ''}</p>
                <Field label="Your flat">
                  <Select name="flat_id" placeholder="Not a resident (guard / staff)" options={preview.flats.map((f) => ({ value: f.id, label: f.label }))} />
                </Field>
                <Field label="You are">
                  <Select name="resident_type" options={['owner', 'tenant', 'family']} />
                </Field>
                <Button type="submit" loading={busy}>Request to join</Button>
              </form>
            )}
            <Button type="button" variant="ghost" onClick={() => { setMode('pick'); setPreview(null) }}>Back</Button>
          </div>
        )}
        {current && (
          <Button variant="ghost" className="mt-6" onClick={() => nav('/app')}>← Back to {current.societies.name}</Button>
        )}
      </motion.div>
    </div>
  )
}
