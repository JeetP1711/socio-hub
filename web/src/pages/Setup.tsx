import { Link } from 'react-router-dom'
import { isConfigured } from '@/lib/supabase'

export default function Setup() {
  return (
    <div className="mx-auto max-w-2xl px-6 py-20">
      <Link to="/" className="text-sm muted">← Home</Link>
      <h1 className="mt-6 text-3xl font-semibold tracking-tight">Connect your database</h1>
      <p className="mt-3 muted">
        {isConfigured ? 'Supabase is configured. You are good to go.' : 'SocioHub needs a free Supabase project. It takes about five minutes.'}
      </p>
      <ol className="mt-8 list-decimal space-y-4 pl-5 text-sm leading-relaxed">
        <li>Create a project at <a className="text-brand-500 underline" href="https://supabase.com/dashboard" target="_blank" rel="noreferrer">supabase.com</a>.</li>
        <li>Open <b>SQL Editor</b> and run the three files in <code>supabase/migrations</code>, in order.</li>
        <li>Copy <b>Project URL</b> and <b>anon public key</b> from Project Settings → API.</li>
        <li>
          Put them in <code>web/.env</code> (and in Vercel → Environment Variables):
          <pre className="surface mt-2 overflow-x-auto p-4 text-xs">VITE_SUPABASE_URL=https://xxxx.supabase.co{'\n'}VITE_SUPABASE_ANON_KEY=eyJ...</pre>
        </li>
        <li>Restart <code>npm run dev</code> or redeploy.</li>
      </ol>
    </div>
  )
}
