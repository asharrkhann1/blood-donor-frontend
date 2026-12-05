import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AlertCircle, ArrowRight, CheckCircle2, Loader2 } from 'lucide-react'
import Navbar from '../components/Navbar'
import { useAuth } from '../context/auth-context'

export default function RegisterPage() {
  const { register, isSupabaseConfigured } = useAuth()
  const navigate = useNavigate()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [confirmationSent, setConfirmationSent] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')

    if (password.length < 6) {
      setError('Password must be at least 6 characters.')
      return
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }

    setSubmitting(true)
    try {
      const data = await register({ email, password })
      if (data?.session) {
        navigate('/onboarding', { replace: true })
      } else {
        setConfirmationSent(true)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create account.')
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
            <p className="text-xs font-bold uppercase tracking-[.08em] text-red">Join Karachi&rsquo;s network</p>
            <h1 className="mt-2 font-display text-4xl leading-tight">Create your account</h1>
            <p className="mt-2 text-sm text-grey">
              Register with email and password, then complete onboarding to set up your BloodBridge profile.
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

          {confirmationSent ? (
            <div className="rounded-2xl border border-white/15 bg-card p-6 sm:p-8 space-y-4">
              <div className="inline-flex size-11 items-center justify-center rounded-xl bg-red/15 text-red">
                <CheckCircle2 className="size-6" />
              </div>
              <h2 className="font-display text-2xl">Check your inbox</h2>
              <p className="text-sm leading-relaxed text-grey">
                We sent a verification link to <strong className="text-white">{email}</strong>. Once confirmed, sign in to complete your onboarding and profile.
              </p>
              <Link
                to="/login"
                className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-red px-6 py-3.5 text-sm font-bold text-white transition hover:bg-red-dark"
              >
                Go to sign in
                <ArrowRight className="size-4" />
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5 rounded-2xl border border-white/15 bg-card p-6 sm:p-8">
              <div>
                <label htmlFor="reg-email" className="block text-xs font-bold uppercase tracking-[.08em] text-grey mb-2">
                  Email address
                </label>
                <input
                  id="reg-email"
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
                <label htmlFor="reg-password" className="block text-xs font-bold uppercase tracking-[.08em] text-grey mb-2">
                  Password
                </label>
                <input
                  id="reg-password"
                  type="password"
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="w-full rounded-xl border border-white/15 bg-charcoal px-4 py-3 text-sm text-white placeholder:text-grey/50 focus:border-red focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="reg-confirm" className="block text-xs font-bold uppercase tracking-[.08em] text-grey mb-2">
                  Confirm password
                </label>
                <input
                  id="reg-confirm"
                  type="password"
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repeat your password"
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
                    Creating account…
                  </>
                ) : (
                  <>
                    Create account
                    <ArrowRight className="size-4" />
                  </>
                )}
              </button>
            </form>
          )}

          <p className="mt-6 text-center text-sm text-grey">
            Already registered?{' '}
            <Link to="/login" className="font-bold text-white hover:text-red transition">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}
