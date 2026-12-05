import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../context/auth-context'

function FullPageLoader({ message = 'Checking BloodBridge session…' }) {
  return (
    <div className="min-h-screen bg-black text-white flex flex-col items-center justify-center gap-4 px-6">
      <div className="relative flex items-center justify-center">
        <span className="size-6 bg-red rounded-[0_50%_50%_50%] -rotate-45 animate-pulse" />
        <span className="absolute size-12 rounded-full border border-red/30 animate-ping" />
      </div>
      <p className="text-sm text-grey tracking-wide">{message}</p>
    </div>
  )
}

function ProfileErrorScreen({ error, onRetry, onLogout }) {
  return (
    <div className="min-h-screen bg-black text-white flex items-center justify-center px-6">
      <div className="max-w-md w-full rounded-2xl border border-red/35 bg-card p-8 text-center space-y-4">
        <p className="text-xs font-bold uppercase tracking-[.08em] text-red">Profile Load Error</p>
        <h1 className="font-display text-2xl">Unable to verify your profile</h1>
        <p className="text-sm text-grey">{error}</p>
        <div className="pt-2 flex justify-center gap-3">
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center rounded-full bg-red px-5 py-2.5 text-sm font-bold text-white transition hover:bg-red-dark cursor-pointer"
          >
            Retry
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center rounded-full border border-white/15 px-5 py-2.5 text-sm font-bold transition hover:border-red cursor-pointer"
          >
            Sign out
          </button>
        </div>
      </div>
    </div>
  )
}

export function RequireAuth() {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) {
    return <FullPageLoader />
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  return <Outlet />
}

export function RequireOnboarding() {
  const {
    user,
    profile,
    loading,
    profileLoading,
    profileReady,
    profileError,
    isOnboarded,
    refreshProfile,
    logout,
  } = useAuth()
  const location = useLocation()

  if (loading || (user && !profileReady && profileLoading)) {
    return <FullPageLoader message="Loading your BloodBridge profile…" />
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  if (!profileReady && !profileError) {
    return <FullPageLoader message="Loading your BloodBridge profile…" />
  }

  if (profileError && !profile) {
    return <ProfileErrorScreen error={profileError} onRetry={refreshProfile} onLogout={logout} />
  }

  if (!isOnboarded) {
    return <Navigate to="/onboarding" state={{ from: location }} replace />
  }

  return <Outlet />
}

export function RequireAdmin() {
  const {
    user,
    profile,
    loading,
    profileLoading,
    profileReady,
    profileError,
    refreshProfile,
    logout,
  } = useAuth()
  const location = useLocation()

  if (loading || (user && !profileReady && profileLoading)) {
    return <FullPageLoader message="Loading the admin workspace…" />
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  if (!profileReady && !profileError) {
    return <FullPageLoader message="Loading the admin workspace…" />
  }

  if (profileError && !profile) {
    return <ProfileErrorScreen error={profileError} onRetry={refreshProfile} onLogout={logout} />
  }

  if (profile?.role !== 'admin') {
    return <Navigate to={profile ? '/profile' : '/onboarding'} replace />
  }

  return <Outlet />
}

export function RequireNonAdmin() {
  const { profile, profileLoading, profileReady } = useAuth()

  if (!profileReady && profileLoading) {
    return <FullPageLoader message="Loading your BloodBridge profile…" />
  }

  if (profile?.role === 'admin') {
    return <Navigate to="/admin" replace />
  }

  return <Outlet />
}

export function RequireNotDonor() {
  const { profile, profileLoading, profileReady } = useAuth()

  if (!profileReady && profileLoading) {
    return <FullPageLoader message="Loading your BloodBridge profile…" />
  }

  if (profile?.role === 'donor') {
    return <Navigate to="/profile" replace />
  }

  return <Outlet />
}

export function RequireNotOnboarded() {
  const {
    user,
    profile,
    loading,
    profileLoading,
    profileReady,
    profileError,
    isOnboarded,
    refreshProfile,
    logout,
  } = useAuth()
  const location = useLocation()

  if (loading || (user && !profileReady && profileLoading)) {
    return <FullPageLoader message="Preparing onboarding…" />
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  if (!profileReady && !profileError) {
    return <FullPageLoader message="Preparing onboarding…" />
  }

  if (profileError && !profile) {
    return <ProfileErrorScreen error={profileError} onRetry={refreshProfile} onLogout={logout} />
  }

  if (profile?.role === 'admin') {
    return <Navigate to="/admin" replace />
  }

  if (isOnboarded) {
    const dest = location.state?.from?.pathname || '/profile'
    return <Navigate to={dest === '/onboarding' ? '/profile' : dest} replace />
  }

  return <Outlet />
}

export function GuestOnly() {
  const { user, profile, loading, profileLoading, profileReady, profileError, isOnboarded } =
    useAuth()
  const location = useLocation()

  if (loading || (user && !profileReady && profileLoading)) {
    return <FullPageLoader />
  }

  if (user && !profileReady && !profileError) {
    return <FullPageLoader />
  }

  if (user) {
    const fromPath = location.state?.from?.pathname
    const destination =
      profile?.role === 'admin'
        ? '/admin'
        : isOnboarded
          ? fromPath && fromPath !== '/login' && fromPath !== '/register' && fromPath !== '/onboarding'
            ? fromPath
            : '/profile'
          : '/onboarding'
    return <Navigate to={destination} replace />
  }

  return <Outlet />
}
