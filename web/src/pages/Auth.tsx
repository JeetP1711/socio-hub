import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { supabase, isConfigured } from '@/lib/supabase'
import { useAuth } from '@/lib/auth'
import { errMsg } from '@/lib/utils'
import { Button, Field, Input } from '@/components/ui'
import Aurora from '@/components/reactbits/Aurora'
import BlurText from '@/components/reactbits/BlurText'

export default function AuthPage() {
  const { session } = useAuth()
  const nav = useNavigate()
  const [mode, setMode] = useState<'in' | 'up' | 'reset'>('in')
  const [busy, setBusy] = useState(false)
  if (!isConfigured) return <Navigate to="/setup" replace />
  if (session) return <Navigate to="/app" replace />

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const email = String(f.get('email')).trim()
    const password = String(f.get('password') ?? '')
    setBusy(true)
    try {
      if (mode === 'in') {
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) throw error
        nav('/app')
      } else if (mode === 'up') {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { full_name: String(f.get('name')).trim(), phone: String(f.get('phone') ?? '') }, emailRedirectTo: `${location.origin}/app` },
        })
        if (error) throw error
        if (!data.session) toast.success('Check your email to confirm your account, then sign in.')
        else nav('/welcome')
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${location.origin}/app/settings` })
        if (error) throw error
        toast.success('Password reset link sent')
        setMode('in')
      }
    } catch (err) {
      toast.error(errMsg(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="relative grid min-h-screen place-items-center overflow-hidden bg-ink-950 px-4 text-zinc-100">
      <div className="pointer-events-none absolute inset-0 opacity-60">
        <Aurora colorStops={['#064e3b', '#10b981', '#0f172a']} amplitude={0.8} blend={0.6} speed={0.6} />
      </div>
      <div className="relative w-full max-w-sm">
        <Link to="/" className="mb-8 flex items-center justify-center gap-2">
          <img src="/logo.svg" className="size-8" alt="" />
          <span className="text-lg font-semibold">SocioHub</span>
        </Link>
        <div className="rounded-3xl border border-white/10 bg-ink-900/70 p-7 shadow-2xl backdrop-blur-xl">
          <BlurText
            key={mode}
            text={mode === 'in' ? 'Welcome back' : mode === 'up' ? 'Create your account' : 'Reset password'}
            className="text-2xl font-semibold tracking-tight"
            delay={60}
            animateBy="words"
          />
          <p className="mt-1 text-sm text-zinc-400">
            {mode === 'in' ? 'Sign in to your society.' : mode === 'up' ? 'Same account works on web and the Android app.' : 'We will email you a reset link.'}
          </p>
          <form onSubmit={submit} className="mt-6 space-y-4">
            {mode === 'up' && (
              <>
                <Field label="Full name"><Input name="name" required placeholder="Jeet Patel" autoComplete="name" /></Field>
                <Field label="Phone"><Input name="phone" type="tel" placeholder="98xxxxxx10" autoComplete="tel" /></Field>
              </>
            )}
            <Field label="Email"><Input name="email" type="email" required placeholder="you@example.com" autoComplete="email" /></Field>
            {mode !== 'reset' && (
              <Field label="Password">
                <Input name="password" type="password" required minLength={6} placeholder="••••••••" autoComplete={mode === 'in' ? 'current-password' : 'new-password'} />
              </Field>
            )}
            <Button type="submit" className="w-full" size="lg" loading={busy}>
              {mode === 'in' ? 'Sign in' : mode === 'up' ? 'Create account' : 'Send reset link'}
            </Button>
          </form>
          <div className="mt-5 flex justify-between text-sm text-zinc-400">
            {mode === 'in' ? (
              <>
                <button onClick={() => setMode('up')} className="hover:text-white">Create account</button>
                <button onClick={() => setMode('reset')} className="hover:text-white">Forgot password?</button>
              </>
            ) : (
              <button onClick={() => setMode('in')} className="hover:text-white">← Back to sign in</button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
