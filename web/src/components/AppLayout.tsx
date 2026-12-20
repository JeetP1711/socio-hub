import { useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import {
  Bell, Building2, Car, CalendarDays, ChevronsUpDown, FileText, LayoutDashboard, LogOut, Megaphone, Menu, Moon,
  Receipt, Settings, ShieldCheck, Sun, UserCog, Users, Vote, Wallet, Wrench, X, Plus,
} from 'lucide-react'
import { useAuth } from '@/lib/auth'
import { useSociety, type Role } from '@/lib/society'
import { cn, titleCase } from '@/lib/utils'
import { Avatar } from './ui'
import ClickSpark from './reactbits/ClickSpark'

type NavItem = { to: string; label: string; icon: typeof Bell; roles?: Role[] }
const NAV: { group: string; items: NavItem[] }[] = [
  { group: 'Overview', items: [{ to: '/app', label: 'Dashboard', icon: LayoutDashboard }] },
  {
    group: 'Community',
    items: [
      { to: '/app/notices', label: 'Notices', icon: Megaphone },
      { to: '/app/complaints', label: 'Helpdesk', icon: Wrench },
      { to: '/app/visitors', label: 'Visitors', icon: ShieldCheck },
      { to: '/app/amenities', label: 'Amenities', icon: CalendarDays },
      { to: '/app/polls', label: 'Polls', icon: Vote },
    ],
  },
  {
    group: 'Finance',
    items: [
      { to: '/app/billing', label: 'Maintenance', icon: Receipt },
      { to: '/app/expenses', label: 'Expenses', icon: Wallet },
    ],
  },
  {
    group: 'Society',
    items: [
      { to: '/app/flats', label: 'Flats', icon: Building2 },
      { to: '/app/members', label: 'Residents', icon: Users },
      { to: '/app/parking', label: 'Parking', icon: Car },
      { to: '/app/staff', label: 'Staff', icon: UserCog, roles: ['admin', 'committee', 'guard', 'staff'] },
      { to: '/app/documents', label: 'Documents', icon: FileText },
      { to: '/app/settings', label: 'Settings', icon: Settings },
    ],
  },
]

function ThemeToggle() {
  const [dark, setDark] = useState(document.documentElement.classList.contains('dark'))
  return (
    <button
      aria-label="Toggle theme"
      className="rounded-lg p-2 muted hover:bg-zinc-100 dark:hover:bg-white/[0.06]"
      onClick={() => {
        const next = !dark
        document.documentElement.classList.toggle('dark', next)
        localStorage.setItem('sociohub.theme', next ? 'dark' : 'light')
        setDark(next)
      }}
    >
      {dark ? <Sun className="size-4" /> : <Moon className="size-4" />}
    </button>
  )
}

function SocietySwitcher() {
  const { memberships, current, select } = useSociety()
  const [open, setOpen] = useState(false)
  const nav = useNavigate()
  const active = memberships.filter((m) => m.status === 'active')
  return (
    <div className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center gap-3 rounded-xl border hairline px-3 py-2.5 text-left transition hover:bg-zinc-50 dark:hover:bg-white/[0.04]"
      >
        <div className="grid size-8 place-items-center rounded-lg bg-brand-500/15 text-sm font-semibold text-brand-500">
          {current?.societies.name[0]}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{current?.societies.name}</p>
          <p className="text-xs muted">{titleCase(current?.role)}</p>
        </div>
        <ChevronsUpDown className="size-4 muted" />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            className="surface absolute inset-x-0 top-full z-30 mt-2 p-1.5 shadow-xl"
          >
            {active.map((m) => (
              <button
                key={m.id}
                onClick={() => {
                  select(m.society_id)
                  setOpen(false)
                  nav('/app')
                }}
                className={cn('flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm hover:bg-zinc-100 dark:hover:bg-white/[0.06]', m.id === current?.id && 'text-brand-500')}
              >
                <span className="truncate">{m.societies.name}</span>
                <span className="text-xs muted">{titleCase(m.role)}</span>
              </button>
            ))}
            <button
              onClick={() => nav('/welcome?add=1')}
              className="mt-1 flex w-full items-center gap-2 rounded-lg border-t hairline px-3 py-2 text-left text-sm muted hover:text-zinc-900 dark:hover:text-white"
            >
              <Plus className="size-4" /> Create or join another
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { role } = useSociety()
  return (
    <div className="flex h-full flex-col gap-6 p-4">
      <div className="flex items-center gap-2 px-2 pt-1">
        <img src="/logo.svg" className="size-7" alt="" />
        <span className="font-semibold tracking-tight">SocioHub</span>
      </div>
      <SocietySwitcher />
      <nav className="flex-1 space-y-5 overflow-y-auto">
        {NAV.map((g) => (
          <div key={g.group}>
            <p className="mb-1.5 px-3 text-[11px] font-medium uppercase tracking-wider muted">{g.group}</p>
            {g.items
              .filter((i) => !i.roles || (role && i.roles.includes(role)))
              .map((i) => (
                <NavLink
                  key={i.to}
                  to={i.to}
                  end={i.to === '/app'}
                  onClick={onNavigate}
                  className={({ isActive }) =>
                    cn(
                      'relative flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition',
                      isActive ? 'text-zinc-900 dark:text-white' : 'muted hover:text-zinc-900 dark:hover:text-white',
                    )
                  }
                >
                  {({ isActive }) => (
                    <>
                      {isActive && (
                        <motion.span
                          layoutId="nav-active"
                          className="absolute inset-0 rounded-xl bg-zinc-100 dark:bg-white/[0.06]"
                          transition={{ type: 'spring', stiffness: 500, damping: 40 }}
                        />
                      )}
                      <i.icon className={cn('relative size-4', isActive && 'text-brand-500')} />
                      <span className="relative">{i.label}</span>
                    </>
                  )}
                </NavLink>
              ))}
          </div>
        ))}
      </nav>
    </div>
  )
}

export default function AppLayout() {
  const { profile, signOut, session } = useAuth()
  const [mobileOpen, setMobileOpen] = useState(false)
  const loc = useLocation()
  const nav = useNavigate()
  return (
    <ClickSpark sparkColor="#34d399" sparkCount={8} sparkRadius={18} duration={420}>
      <div className="min-h-screen lg:grid lg:grid-cols-[264px_1fr]">
        <aside className="sticky top-0 hidden h-screen border-r hairline bg-white/60 backdrop-blur dark:bg-ink-900/60 lg:block">
          <Sidebar />
        </aside>

        <AnimatePresence>
          {mobileOpen && (
            <div className="fixed inset-0 z-40 lg:hidden">
              <motion.div className="absolute inset-0 bg-black/50" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setMobileOpen(false)} />
              <motion.aside
                initial={{ x: -300 }}
                animate={{ x: 0 }}
                exit={{ x: -300 }}
                transition={{ type: 'spring', stiffness: 400, damping: 40 }}
                className="absolute inset-y-0 left-0 w-72 border-r hairline bg-white dark:bg-ink-900"
              >
                <button className="absolute right-3 top-4 p-2 muted" onClick={() => setMobileOpen(false)} aria-label="Close menu">
                  <X className="size-4" />
                </button>
                <Sidebar onNavigate={() => setMobileOpen(false)} />
              </motion.aside>
            </div>
          )}
        </AnimatePresence>

        <div className="min-w-0">
          <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b hairline bg-zinc-50/80 px-4 backdrop-blur-xl dark:bg-ink-950/70 sm:px-6">
            <button className="rounded-lg p-2 lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Open menu">
              <Menu className="size-5" />
            </button>
            <div className="flex-1" />
            <ThemeToggle />
            <button
              onClick={() => nav('/app/settings')}
              className="flex items-center gap-2 rounded-xl px-2 py-1.5 hover:bg-zinc-100 dark:hover:bg-white/[0.06]"
            >
              <Avatar name={profile?.full_name || session?.user.email} className="size-7" />
              <span className="hidden text-sm sm:inline">{profile?.full_name || session?.user.email}</span>
            </button>
            <button onClick={signOut} className="rounded-lg p-2 muted hover:bg-zinc-100 dark:hover:bg-white/[0.06]" aria-label="Sign out">
              <LogOut className="size-4" />
            </button>
          </header>
          <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
            <AnimatePresence mode="wait">
              <motion.div
                key={loc.pathname}
                initial={{ opacity: 0, y: 8, filter: 'blur(4px)' }}
                animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
              >
                <Outlet />
              </motion.div>
            </AnimatePresence>
          </main>
        </div>
      </div>
    </ClickSpark>
  )
}
