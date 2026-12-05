import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { AlertCircle, ArrowRight, Loader2 } from 'lucide-react'
import Navbar from '../components/Navbar'
import { useAuth } from '../context/auth-context'

export default function LoginPage() {
  const { login, isSupabaseConfigured } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setSubmitting(true)

    try {
      const { profile } = await login({ email, password })
      if (profile?.role === 'admin') {
        navigate('/admin', { replace: true })
        return
      }

      const isOnboarded = Boolean(profile?.id)
      if (!isOnboarded) {
        navigate('/onboarding', { replace: true })
      } else {
        const dest = location.state?.from?.pathname || '/profile'
        navigate(dest === '/onboarding' ? '/profile' : dest, { replace: true })
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in. Please check your credentials.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-black text-white">
      <div className="max-w-[1200px] mx-auto px-6">
        <Navbar />

        <div className="mx-auto max-w-md py-12 lg:py-20">
          <div className="mb-8">
            <p className="text-xs font-bold uppercase tracking-[.08em] text-red">Welcome back</p>
            <h1 className="mt-2 font-display text-4xl leading-tight">Sign in to BloodBridge</h1>
            <p className="mt-2 text-sm text-grey">
              Sign in with your account. New accounts complete a quick Karachi onboarding before accessing their profile.
            </p>
          </div>

          {!isSupabaseConfigured && (
            <div className="mb-6 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-xs leading-relaxed text-amber-200">
              <strong className="block font-bold text-amber-100">Supabase keys missing</strong>
              Add <code className="text-white">VITE_SUPABASE_URL</code> and{' '}
              <code className="text-white">VITE_SUPABASE_ANON_KEY</code> to <code className="text-white">.env</code> and run{' '}
              <code className="text-white">db1.sql</code> in Supabase SQL Editor.
            </div>
          )}

          {error && (
            <div className="mb-6 flex items-start gap-2.5 rounded-xl border border-red/40 bg-red/15 p-4 text-sm text-white">
              <AlertCircle className="size-4 shrink-0 text-red mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5 rounded-2xl border border-white/15 bg-card p-6 sm:p-8">
            <div>
              <label htmlFor="login-email" className="block text-xs font-bold uppercase tracking-[.08em] text-grey mb-2">
                Email address
              </label>
              <input
                id="login-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-white/15 bg-charcoal px-4 py-3 text-sm text-white placeholder:text-grey/50 focus:border-red focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="login-password" className="block text-xs font-bold uppercase tracking-[.08em] text-grey mb-2">
                Password
              </label>
              <input
                id="login-password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-white/15 bg-charcoal px-4 py-3 text-sm text-white placeholder:text-grey/50 focus:border-red focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-red px-6 py-3.5 text-sm font-bold text-white shadow-[0_0_0_1px_rgba(229,9,47,.35),0_0_24px_rgba(229,9,47,.16)] transition hover:bg-red-dark disabled:opacity-50 cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Signing in…
                </>
              ) : (
                <>
                  Sign in
                  <ArrowRight className="size-4" />
                </>
              )}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-grey">
            Don&rsquo;t have an account?{' '}
            <Link to="/register" className="font-bold text-white hover:text-red transition">
              Create one
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}
