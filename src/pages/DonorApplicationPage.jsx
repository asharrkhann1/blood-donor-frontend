import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { AlertCircle, ArrowLeft, CheckCircle2, HeartHandshake, Loader2, ShieldCheck } from 'lucide-react'
import LocationPicker from '../components/LocationPicker'
import Navbar from '../components/Navbar'
import { useAuth } from '../context/auth-context'
import {
  BLOOD_GROUPS,
  formatBloodGroup,
  getCooldownInfo,
} from '../lib/constants'

export default function DonorApplicationPage() {
  const { user, profile, applyForDonor } = useAuth()
  const navigate = useNavigate()

  const [form, setForm] = useState(() => ({
    blood_group: profile?.blood_group || '',
    karachi_area: profile?.karachi_area || '',
    hospital_nearby: profile?.hospital_nearby || '',
    location_coords: user?.user_metadata?.exact_location || null,
    last_donation_date: profile?.last_donation_date || '',
    is_available_today: profile?.is_available_today ?? true,
    bio: profile?.bio || '',
  }))
  const [confirmAgeWeight, setConfirmAgeWeight] = useState(false)
  const [confirmHealth, setConfirmHealth] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [submitted, setSubmitted] = useState(false)

  const cooldown = getCooldownInfo(form.last_donation_date)

  if (profile?.role === 'donor') {
    return <Navigate to="/profile" replace />
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')

    if (!form.blood_group) {
      setError('Please select your blood group.')
      return
    }
    if (!confirmAgeWeight || !confirmHealth) {
      setError('Please confirm both donor eligibility checkboxes.')
      return
    }

    setSubmitting(true)
    try {
      await applyForDonor(form)
      setSubmitted(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit donor application.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-black text-white">
      <div className="max-w-[1200px] mx-auto px-6 pb-16">
        <Navbar />

        <div className="mx-auto max-w-2xl py-8 lg:py-12">
          <Link
            to="/profile"
            className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[.08em] text-grey hover:text-white transition mb-6"
          >
            <ArrowLeft className="size-3.5" />
            Back to profile
          </Link>

          <div className="mb-8">
            <div className="inline-flex items-center gap-2 text-red text-xs font-bold uppercase tracking-[.08em]">
              <HeartHandshake className="size-4" />
              Donor Application
            </div>
            <h1 className="mt-2 font-display text-3xl sm:text-4xl leading-tight">
              {profile?.role === 'donor' ? 'Update your donor status' : 'Become a verified donor'}
            </h1>
            <p className="mt-2 text-sm text-grey">
              All donor profiles go through BloodBridge admin verification before appearing in Karachi&rsquo;s live donor directory.
            </p>
          </div>

          {error && (
            <div className="mb-6 flex items-start gap-2.5 rounded-xl border border-red/40 bg-red/15 p-4 text-sm text-white">
              <AlertCircle className="size-4 shrink-0 text-red mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {submitted ? (
            <div className="rounded-2xl border border-red/35 bg-card p-6 sm:p-8 space-y-5">
              <div className="inline-flex size-12 items-center justify-center rounded-xl bg-red/15 text-red">
                <CheckCircle2 className="size-6" />
              </div>
              <h2 className="font-display text-2xl">Donor application submitted</h2>
              <p className="text-sm leading-relaxed text-grey">
                Your profile is now marked as <strong className="text-white">Donor (Pending Admin Verification)</strong> with blood group{' '}
                <strong className="text-red">{formatBloodGroup(form.blood_group)}</strong> in{' '}
                <strong className="text-white">{form.karachi_area}</strong>.
              </p>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => navigate('/profile')}
                  className="inline-flex items-center rounded-full bg-red px-6 py-3 text-sm font-bold text-white transition hover:bg-red-dark cursor-pointer"
                >
                  Return to profile
                </button>
                <Link
                  to="/"
                  className="inline-flex items-center rounded-full border border-white/15 px-6 py-3 text-sm font-bold transition hover:border-red"
                >
                  View community feed
                </Link>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="rounded-2xl border border-white/15 bg-card p-6 sm:p-8 space-y-6">
              <div>
                <span className="block text-xs font-bold uppercase tracking-[.08em] text-grey mb-2">
                  Blood group *
                </span>
                <div className="grid grid-cols-4 gap-2.5">
                  {BLOOD_GROUPS.map((bg) => {
                    const selected = form.blood_group === bg
                    return (
                      <button
                        key={bg}
                        type="button"
                        onClick={() => setForm({ ...form, blood_group: bg })}
                        className={`rounded-xl border py-3 font-display text-sm transition cursor-pointer ${selected
                            ? 'border-red bg-red text-white shadow-[0_0_16px_rgba(229,9,47,.35)]'
                            : 'border-white/15 bg-charcoal text-white/80 hover:border-red/60'
                          }`}
                      >
                        {formatBloodGroup(bg)}
                      </button>
                    )
                  })}
                </div>
              </div>

              <LocationPicker
                area={form.karachi_area}
                hospital={form.hospital_nearby}
                coords={form.location_coords}
                onAreaChange={(val) => setForm((prev) => ({ ...prev, karachi_area: val }))}
                onHospitalChange={(val) => setForm((prev) => ({ ...prev, hospital_nearby: val }))}
                onCoordsChange={(val) => setForm((prev) => ({ ...prev, location_coords: val }))}
                hospitalLabel="Preferred nearby hospital"
              />

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="da-last" className="block text-xs font-bold uppercase tracking-[.08em] text-grey mb-2">
                    Last blood donation date
                  </label>
                  <input
                    id="da-last"
                    type="date"
                    value={form.last_donation_date}
                    onChange={(e) => setForm({ ...form, last_donation_date: e.target.value })}
                    className="w-full rounded-xl border border-white/15 bg-charcoal px-4 py-3 text-sm text-white focus:border-red focus:outline-none"
                  />
                  {cooldown.onCooldown && (
                    <p className="mt-1.5 text-xs text-amber-300">
                      90-day cooldown active: eligible again in {cooldown.daysRemaining} days.
                    </p>
                  )}
                </div>

                <div className="flex items-end">
                  <label className="flex w-full items-center gap-3 rounded-xl border border-white/15 bg-charcoal px-4 py-3 text-sm cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.is_available_today}
                      onChange={(e) => setForm({ ...form, is_available_today: e.target.checked })}
                      className="size-4 accent-red"
                    />
                    <span>Available for urgent calls today</span>
                  </label>
                </div>
              </div>

              <div>
                <label htmlFor="da-bio" className="block text-xs font-bold uppercase tracking-[.08em] text-grey mb-2">
                  Donor note
                </label>
                <textarea
                  id="da-bio"
                  rows={3}
                  value={form.bio}
                  onChange={(e) => setForm({ ...form, bio: e.target.value })}
                  placeholder="Share transport availability, preferred hospital, or best hours to contact."
                  className="w-full rounded-xl border border-white/15 bg-charcoal px-4 py-3 text-sm text-white placeholder:text-grey/50 focus:border-red focus:outline-none"
                />
              </div>

              <div className="space-y-3 rounded-xl border border-white/[.08] bg-charcoal p-4 text-sm">
                <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[.08em] text-grey">
                  <ShieldCheck className="size-4 text-red" />
                  Safety declaration
                </p>
                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={confirmAgeWeight}
                    onChange={(e) => setConfirmAgeWeight(e.target.checked)}
                    className="mt-1 size-4 accent-red"
                  />
                  <span className="text-white/90">
                    I confirm I am between 18 and 65 years old and weigh at least 50 kg.
                  </span>
                </label>
                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={confirmHealth}
                    onChange={(e) => setConfirmHealth(e.target.checked)}
                    className="mt-1 size-4 accent-red"
                  />
                  <span className="text-white/90">
                    I have not donated in the past 90 days (or will respect my cooldown date) and have no transmissible blood infections or recent major surgery.
                  </span>
                </label>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-red px-6 py-3.5 text-sm font-bold text-white shadow-[0_0_0_1px_rgba(229,9,47,.35),0_0_24px_rgba(229,9,47,.16)] transition hover:bg-red-dark disabled:opacity-50 cursor-pointer"
              >
                {submitting ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Submitting application…
                  </>
                ) : (
                  'Submit donor application'
                )}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
