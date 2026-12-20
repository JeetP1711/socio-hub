import { lazy, Suspense, useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import {
  ArrowRight, Bell, Building2, CalendarDays, Check, ChevronDown, IndianRupee, Lock, Megaphone, ShieldCheck, Smartphone, Users, Vote, Wallet, Wrench, Zap,
} from 'lucide-react'
import BlurText from '@/components/reactbits/BlurText'
import ShinyText from '@/components/reactbits/ShinyText'
import GradientText from '@/components/reactbits/GradientText'
import SpotlightCard from '@/components/reactbits/SpotlightCard'
import CountUp from '@/components/reactbits/CountUp'
import Magnet from '@/components/reactbits/Magnet'
import StarBorder from '@/components/reactbits/StarBorder'
import AnimatedContent from '@/components/reactbits/AnimatedContent'
import Aurora from '@/components/reactbits/Aurora'
import { useAuth } from '@/lib/auth'
import { cn } from '@/lib/utils'

const Scene = lazy(() => import('@/landing/Scene'))

const FEATURES = [
  { icon: IndianRupee, t: 'Maintenance billing', d: 'Generate every flat’s bill in one tap. Late fees, partial payments, UPI links and receipts built in.', span: 'md:col-span-2' },
  { icon: ShieldCheck, t: 'Gate & visitors', d: 'Guards log entries, residents pre-approve guests with a 6-digit pass.' },
  { icon: Wrench, t: 'Helpdesk', d: 'Complaints with priority, assignment, updates and ratings.' },
  { icon: Megaphone, t: 'Notice board', d: 'Pinned announcements that reach every phone instantly.' },
  { icon: CalendarDays, t: 'Amenity booking', d: 'Clubhouse, gym, courts. Double bookings are impossible.', span: 'md:col-span-2' },
  { icon: Wallet, t: 'Expenses', d: 'Every rupee spent, visible to members. Export to Excel.' },
  { icon: Vote, t: 'Polls', d: 'One member, one vote. Results update live.' },
  { icon: Building2, t: 'Flats & residents', d: 'Blocks, flats, owners, tenants, family, vehicles and parking.', span: 'md:col-span-2' },
]

const FAQ = [
  { q: 'Does it work on Android and the web together?', a: 'Yes. Both apps use the same live database. A notice posted on the web shows up on every Android phone in a second, and a visitor logged at the gate appears in the resident’s app right away.' },
  { q: 'Who can see our society’s data?', a: 'Only approved members. Every table is protected with row-level security in Postgres, so residents see their own bills and complaints, guards see the gate, and the committee sees everything.' },
  { q: 'How do residents join?', a: 'The admin shares an invite code. Residents sign up, enter the code, pick their flat and the committee approves them.' },
  { q: 'Can we collect maintenance online?', a: 'Add your society’s UPI ID and residents get a Pay with UPI button for their dues. The committee records the payment and a receipt is generated.' },
]

function Nav() {
  const { session } = useAuth()
  return (
    <header className="fixed inset-x-0 top-0 z-40">
      <div className="mx-auto mt-4 flex max-w-6xl items-center justify-between rounded-2xl border border-white/10 bg-ink-950/60 px-4 py-2.5 backdrop-blur-xl sm:px-5">
        <Link to="/" className="flex items-center gap-2">
          <img src="/logo.svg" className="size-7" alt="" />
          <span className="font-semibold tracking-tight">SocioHub</span>
        </Link>
        <nav className="hidden items-center gap-7 text-sm text-zinc-400 md:flex">
          <a href="#features" className="hover:text-white">Features</a>
          <a href="#roles" className="hover:text-white">For everyone</a>
          <a href="#app" className="hover:text-white">Android app</a>
          <a href="#pricing" className="hover:text-white">Pricing</a>
        </nav>
        <Link to={session ? '/app' : '/login'} className="rounded-xl bg-white px-4 py-2 text-sm font-medium text-ink-950 transition hover:bg-zinc-200">
          {session ? 'Open app' : 'Sign in'}
        </Link>
      </div>
    </header>
  )
}

function Hero() {
  return (
    <section className="relative h-[100svh] min-h-[640px] overflow-hidden">
      <div className="absolute inset-0">
        <Suspense fallback={<div className="size-full bg-ink-950" />}>
          <Scene />
        </Suspense>
      </div>
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-ink-950/70 via-transparent to-ink-950" />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[62%] bg-gradient-to-b from-ink-950 via-ink-950/75 to-transparent" />
      <div className="relative mx-auto flex h-full max-w-6xl flex-col items-center px-5 pt-32 text-center sm:pt-36">
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}
          className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-xs backdrop-blur">
          <span className="size-1.5 animate-pulse rounded-full bg-brand-400" />
          <ShinyText text="Live on web and Android" speed={3} color="#a1a1aa" shineColor="#ffffff" />
        </motion.div>
        <BlurText
          text="Your whole society, in one calm place."
          className="max-w-3xl justify-center text-4xl font-semibold leading-[1.05] tracking-tight sm:text-6xl md:text-7xl"
          delay={90}
          animateBy="words"
          direction="top"
        />
        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.9, duration: 0.8 }} className="mt-6 max-w-xl text-base text-zinc-400 sm:text-lg">
          Billing, residents, visitors, complaints, amenities and polls. One real-time database behind a website and an Android app.
        </motion.p>
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.1 }} className="pointer-events-auto mt-9 flex flex-wrap items-center justify-center gap-3">
          <Magnet padding={60} magnetStrength={4}>
            <Link to="/login">
              <StarBorder as="span" color="#34d399" duration={5} backgroundColor="#10b981" textColor="#07090c" className="text-sm font-semibold">
                Start your society free <ArrowRight className="size-4" />
              </StarBorder>
            </Link>
          </Magnet>
          <a href="#app" className="flex items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.04] px-5 py-3.5 text-sm font-medium backdrop-blur transition hover:bg-white/[0.08]">
            <Smartphone className="size-4" /> Get the Android app
          </a>
        </motion.div>
        <a href="#features" className="absolute bottom-8 text-zinc-500 transition hover:text-white" aria-label="Scroll">
          <ChevronDown className="size-5 animate-bounce" />
        </a>
      </div>
    </section>
  )
}

function Stats() {
  const items = [
    { n: 12, s: '+', l: 'modules in one app' },
    { n: 1, s: 's', l: 'to sync web and phone', p: '<' },
    { n: 5, s: '', l: 'roles with the right access' },
    { n: 0, s: '', l: 'spreadsheets needed', p: '₹' },
  ]
  return (
    <section className="mx-auto grid max-w-6xl grid-cols-2 gap-px overflow-hidden rounded-3xl border border-white/10 bg-white/10 md:grid-cols-4">
      {items.map((i, k) => (
        <div key={k} className="bg-ink-950 px-6 py-8 text-center">
          <p className="text-4xl font-semibold tracking-tight">
            {i.p === '<' && '<'}
            {i.p === '₹' ? '0' : <CountUp to={i.n} duration={1.4} />}
            {i.s}
          </p>
          <p className="mt-2 text-sm text-zinc-500">{i.l}</p>
        </div>
      ))}
    </section>
  )
}

function Features() {
  return (
    <section id="features" className="mx-auto max-w-6xl scroll-mt-24 px-5 py-28">
      <AnimatedContent distance={30} duration={0.8}>
        <p className="text-sm font-medium text-brand-400">Everything a committee needs</p>
        <h2 className="mt-3 max-w-2xl text-3xl font-semibold tracking-tight sm:text-5xl">
          Built for how Indian societies <GradientText colors={['#34d399', '#a7f3d0', '#10b981']} animationSpeed={6}>actually run</GradientText>.
        </h2>
      </AnimatedContent>
      <AnimatedContent distance={40} stagger={0.07} duration={0.7}>
        <div className="mt-14 grid gap-4 md:grid-cols-4">
          {FEATURES.map((f) => (
            <SpotlightCard key={f.t} theme="dark" spotlightColor="rgba(16,185,129,0.22)" className={cn('rounded-3xl border border-white/[0.06] p-7', f.span)}>
              <div className="grid size-10 place-items-center rounded-xl bg-brand-500/10 text-brand-400"><f.icon className="size-5" /></div>
              <h3 className="mt-6 font-semibold">{f.t}</h3>
              <p className="mt-2 text-sm leading-relaxed text-zinc-400">{f.d}</p>
            </SpotlightCard>
          ))}
        </div>
      </AnimatedContent>
    </section>
  )
}

function Roles() {
  const roles = [
    { t: 'Committee & admin', d: ['One-tap monthly billing', 'Collections dashboard', 'Approve residents', 'Expense ledger & exports'] },
    { t: 'Residents', d: ['See and pay dues by UPI', 'Raise and track complaints', 'Pre-approve guests', 'Book amenities, vote in polls'] },
    { t: 'Security guards', d: ['Log entries and exits', 'Check in by guest pass code', 'Ask residents to approve', 'Live list of who is inside'] },
  ]
  return (
    <section id="roles" className="mx-auto max-w-6xl scroll-mt-24 px-5 pb-28">
      <AnimatedContent distance={30}>
        <h2 className="text-3xl font-semibold tracking-tight sm:text-5xl">One app. Three very different days.</h2>
        <p className="mt-4 max-w-xl text-zinc-400">Everyone signs in to the same app and sees only what their role needs.</p>
      </AnimatedContent>
      <AnimatedContent distance={40} stagger={0.1}>
        <div className="mt-12 grid gap-4 md:grid-cols-3">
          {roles.map((r, i) => (
            <div key={r.t} className="rounded-3xl border border-white/[0.07] bg-gradient-to-b from-white/[0.04] to-transparent p-7">
              <p className="text-xs text-zinc-500">0{i + 1}</p>
              <h3 className="mt-3 text-xl font-semibold">{r.t}</h3>
              <ul className="mt-6 space-y-3 text-sm text-zinc-300">
                {r.d.map((x) => <li key={x} className="flex items-center gap-2.5"><Check className="size-4 text-brand-400" />{x}</li>)}
              </ul>
            </div>
          ))}
        </div>
      </AnimatedContent>
    </section>
  )
}

function Phone() {
  return (
    <div className="relative mx-auto h-[560px] w-[280px] rounded-[44px] border border-white/15 bg-ink-900 p-3 shadow-[0_40px_120px_-20px_rgba(16,185,129,.35)]">
      <div className="absolute left-1/2 top-3 h-6 w-24 -translate-x-1/2 rounded-full bg-black" />
      <div className="flex h-full flex-col overflow-hidden rounded-[34px] bg-ink-950 px-4 pt-12">
        <p className="text-xs text-zinc-500">Good evening, Priya</p>
        <p className="text-lg font-semibold">Green Park Residency</p>
        <div className="mt-4 rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 p-4 text-ink-950">
          <p className="text-xs font-medium opacity-70">December dues</p>
          <p className="mt-1 text-3xl font-semibold">₹2,500</p>
          <div className="mt-3 inline-flex rounded-full bg-ink-950 px-3 py-1 text-xs font-medium text-white">Pay with UPI</div>
        </div>
        <div className="mt-4 grid grid-cols-4 gap-2 text-center text-[10px] text-zinc-400">
          {[ShieldCheck, Wrench, CalendarDays, Vote].map((I, i) => (
            <div key={i} className="rounded-xl bg-white/[0.04] py-3"><I className="mx-auto size-4 text-brand-400" /></div>
          ))}
        </div>
        <p className="mt-5 text-xs font-medium text-zinc-400">Live</p>
        {[
          { i: ShieldCheck, t: 'Amazon delivery at gate', s: 'Allow entry?' },
          { i: Megaphone, t: 'Water off Sunday 10–2', s: 'Pinned notice' },
          { i: Wrench, t: 'Tap leak · In progress', s: 'Ramesh assigned' },
        ].map((r, k) => (
          <motion.div key={k} initial={{ opacity: 0, x: -10 }} whileInView={{ opacity: 1, x: 0 }} transition={{ delay: 0.3 + k * 0.15 }} viewport={{ once: true }}
            className="mt-2 flex items-center gap-3 rounded-2xl bg-white/[0.04] p-3">
            <r.i className="size-4 text-brand-400" />
            <div><p className="text-xs font-medium">{r.t}</p><p className="text-[10px] text-zinc-500">{r.s}</p></div>
          </motion.div>
        ))}
      </div>
    </div>
  )
}

function AppSection() {
  return (
    <section id="app" className="relative scroll-mt-24 overflow-hidden border-y border-white/[0.06] py-28">
      <div className="mx-auto grid max-w-6xl items-center gap-16 px-5 md:grid-cols-2">
        <AnimatedContent distance={40} direction="horizontal" reverse>
          <p className="text-sm font-medium text-brand-400">Android app</p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-5xl">In every resident’s pocket.</h2>
          <p className="mt-5 max-w-md text-zinc-400">A native Flutter app with the same account and the same live data as the website. Approve a guest from the sofa, get notices as they are posted, pay dues in two taps.</p>
          <ul className="mt-8 space-y-3 text-sm">
            {[
              { i: Zap, t: 'Real-time sync with the web dashboard' },
              { i: Bell, t: 'Gate approvals and notices the moment they happen' },
              { i: Lock, t: 'Same secure sign-in, your data stays private' },
            ].map((x) => <li key={x.t} className="flex items-center gap-3 text-zinc-300"><x.i className="size-4 text-brand-400" />{x.t}</li>)}
          </ul>
          <a href={import.meta.env.VITE_APK_URL ?? 'https://github.com/JeetP1711/socio-hub/releases/latest/download/SocioHub.apk'} className="mt-9 inline-flex items-center gap-2 rounded-2xl bg-white px-5 py-3.5 text-sm font-semibold text-ink-950 transition hover:bg-zinc-200">
            <Smartphone className="size-4" /> Download APK
          </a>
        </AnimatedContent>
        <AnimatedContent distance={60} duration={1}>
          <motion.div whileHover={{ rotateY: -8, rotateX: 4 }} transition={{ type: 'spring', stiffness: 120 }} style={{ perspective: 1000 }}>
            <Phone />
          </motion.div>
        </AnimatedContent>
      </div>
    </section>
  )
}

function Pricing() {
  const plans = [
    { n: 'Starter', p: 'Free', d: 'For small societies getting started', f: ['Up to 50 flats', 'All core modules', 'Web + Android app', 'Community support'], cta: 'Start free' },
    { n: 'Society Pro', p: '₹999', per: '/month', d: 'For large and multi-block societies', f: ['Unlimited flats', 'Priority support', 'Custom branding', 'Data import from Excel'], cta: 'Talk to us', hot: true },
  ]
  return (
    <section id="pricing" className="mx-auto max-w-4xl scroll-mt-24 px-5 py-28">
      <AnimatedContent distance={30}>
        <h2 className="text-center text-3xl font-semibold tracking-tight sm:text-5xl">Simple pricing</h2>
        <p className="mt-4 text-center text-zinc-400">Less than one flat’s maintenance.</p>
      </AnimatedContent>
      <div className="mt-12 grid gap-4 md:grid-cols-2">
        {plans.map((p) => (
          <div key={p.n} className={cn('rounded-3xl border p-8', p.hot ? 'border-brand-500/40 bg-brand-500/[0.05]' : 'border-white/[0.08]')}>
            <p className="font-medium">{p.n}</p>
            <p className="mt-4 text-4xl font-semibold">{p.p}<span className="text-base font-normal text-zinc-500">{p.per}</span></p>
            <p className="mt-2 text-sm text-zinc-400">{p.d}</p>
            <ul className="mt-6 space-y-2.5 text-sm">
              {p.f.map((x) => <li key={x} className="flex items-center gap-2.5"><Check className="size-4 text-brand-400" />{x}</li>)}
            </ul>
            <Link to="/login" className={cn('mt-8 block rounded-xl py-3 text-center text-sm font-semibold transition', p.hot ? 'bg-brand-500 text-ink-950 hover:bg-brand-400' : 'bg-white/[0.06] hover:bg-white/[0.1]')}>{p.cta}</Link>
          </div>
        ))}
      </div>
    </section>
  )
}

function Faq() {
  const [open, setOpen] = useState<number | null>(0)
  return (
    <section className="mx-auto max-w-3xl px-5 pb-28">
      <h2 className="mb-8 text-3xl font-semibold tracking-tight">Questions</h2>
      {FAQ.map((f, i) => (
        <div key={f.q} className="border-b border-white/[0.08]">
          <button onClick={() => setOpen(open === i ? null : i)} className="flex w-full items-center justify-between py-5 text-left font-medium">
            {f.q}
            <ChevronDown className={cn('size-4 text-zinc-500 transition', open === i && 'rotate-180')} />
          </button>
          <AnimatePresence initial={false}>
            {open === i && (
              <motion.p initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden pb-5 text-sm leading-relaxed text-zinc-400">
                {f.a}
              </motion.p>
            )}
          </AnimatePresence>
        </div>
      ))}
    </section>
  )
}

function Cta() {
  return (
    <section className="relative mx-5 mb-10 overflow-hidden rounded-[2rem] border border-white/[0.08] md:mx-auto md:max-w-6xl">
      <div className="absolute inset-0 opacity-70">
        <Aurora colorStops={['#064e3b', '#10b981', '#022c22']} amplitude={1} blend={0.5} speed={0.5} />
      </div>
      <div className="relative px-6 py-24 text-center">
        <h2 className="mx-auto max-w-2xl text-3xl font-semibold tracking-tight sm:text-5xl">Set up your society in five minutes.</h2>
        <p className="mx-auto mt-4 max-w-md text-zinc-300">Create the society, add blocks, share the invite code. That’s it.</p>
        <Link to="/login" className="mt-9 inline-flex items-center gap-2 rounded-2xl bg-white px-6 py-3.5 text-sm font-semibold text-ink-950 transition hover:bg-zinc-200">
          Get started <ArrowRight className="size-4" />
        </Link>
      </div>
    </section>
  )
}

export default function Landing() {
  return (
    <div className="dark min-h-screen bg-ink-950 text-zinc-100">
      <Nav />
      <Hero />
      <div className="px-5"><Stats /></div>
      <Features />
      <Roles />
      <AppSection />
      <Pricing />
      <Faq />
      <Cta />
      <footer className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-10 text-sm text-zinc-500">
        <div className="flex items-center gap-2"><img src="/logo.svg" className="size-5" alt="" /> SocioHub</div>
        <div className="flex items-center gap-1.5"><Users className="size-4" /> Made in Ahmedabad by RAGBOOMS</div>
      </footer>
    </div>
  )
}
