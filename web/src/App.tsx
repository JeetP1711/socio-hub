import { lazy, Suspense, type ReactNode } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from './lib/auth'
import { useSociety } from './lib/society'
import { isConfigured } from './lib/supabase'
import { Loading } from './components/ui'
import AppLayout from './components/AppLayout'

const Landing = lazy(() => import('./pages/Landing'))
const AuthPage = lazy(() => import('./pages/Auth'))
const Onboarding = lazy(() => import('./pages/Onboarding'))
const Setup = lazy(() => import('./pages/Setup'))
const Dashboard = lazy(() => import('./pages/app/Dashboard'))
const Flats = lazy(() => import('./pages/app/Flats'))
const Members = lazy(() => import('./pages/app/Members'))
const Billing = lazy(() => import('./pages/app/Billing'))
const Expenses = lazy(() => import('./pages/app/Expenses'))
const Complaints = lazy(() => import('./pages/app/Complaints'))
const Notices = lazy(() => import('./pages/app/Notices'))
const Visitors = lazy(() => import('./pages/app/Visitors'))
const Amenities = lazy(() => import('./pages/app/Amenities'))
const Polls = lazy(() => import('./pages/app/Polls'))
const Staff = lazy(() => import('./pages/app/Staff'))
const Parking = lazy(() => import('./pages/app/Parking'))
const Documents = lazy(() => import('./pages/app/Documents'))
const Settings = lazy(() => import('./pages/app/Settings'))

function RequireAuth({ children }: { children: ReactNode }) {
  const { session, loading } = useAuth()
  if (!isConfigured) return <Navigate to="/setup" replace />
  if (loading) return <Loading />
  if (!session) return <Navigate to="/login" replace />
  return <>{children}</>
}

function RequireSociety({ children }: { children: ReactNode }) {
  const { current, loading } = useSociety()
  if (loading) return <Loading />
  if (!current) return <Navigate to="/welcome" replace />
  return <>{children}</>
}

export default function App() {
  return (
    <Suspense fallback={<Loading />}>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/setup" element={<Setup />} />
        <Route path="/login" element={<AuthPage />} />
        <Route path="/welcome" element={<RequireAuth><Onboarding /></RequireAuth>} />
        <Route
          path="/app"
          element={
            <RequireAuth>
              <RequireSociety>
                <AppLayout />
              </RequireSociety>
            </RequireAuth>
          }
        >
          <Route index element={<Dashboard />} />
          <Route path="flats" element={<Flats />} />
          <Route path="members" element={<Members />} />
          <Route path="billing" element={<Billing />} />
          <Route path="expenses" element={<Expenses />} />
          <Route path="complaints" element={<Complaints />} />
          <Route path="notices" element={<Notices />} />
          <Route path="visitors" element={<Visitors />} />
          <Route path="amenities" element={<Amenities />} />
          <Route path="polls" element={<Polls />} />
          <Route path="staff" element={<Staff />} />
          <Route path="parking" element={<Parking />} />
          <Route path="documents" element={<Documents />} />
          <Route path="settings" element={<Settings />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  )
}
