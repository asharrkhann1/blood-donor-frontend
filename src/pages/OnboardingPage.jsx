import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertCircle, ArrowLeft, ArrowRight, Check, HeartHandshake, Loader2, MapPin, User } from 'lucide-react'
import LocationPicker from '../components/LocationPicker'
import Navbar from '../components/Navbar'
import { useAuth } from '../context/auth-context'
import { BLOOD_GROUPS, formatBloodGroup } from '../lib/constants'

const STEPS = [
  { id: 1, label: 'Identity', icon: User },
  { id: 2, label: 'Karachi & Blood', icon: MapPin },
  { id: 3, label: 'Donor Choice', icon: HeartHandshake },
]

export default function OnboardingPage() {
  const { user, completeOnboarding } = useAuth()
  const navigate = useNavigate()

  const [step, setStep] = useState(1)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const [form, setForm] = useState({
    full_name: '',
    phone: '',
    karachi_area: '',
    hospital_nearby: '',
    location_coords: null,
    blood_group: '',
    bio: '',
    applyAsDonor: false,
    last_donation_date: '',
    is_available_today: true,
  })

  function updateField(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  function handleNext() {
    setError('')
    if (step === 1) {
      if (!form.full_name.trim()) {
        setError('Please enter your full name.')
        return
      }
      if (form.phone.trim().length < 7) {
        setError('Please enter a valid contact phone number.')
        return
      }
      setStep(2)
      return
    }
    if (step === 2) {
      if (!form.karachi_area.trim()) {
        setError('Please select your Karachi area.')
        return
      }
      setStep(3)
    }
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')

    if (form.applyAsDonor && !form.blood_group) {
      setError('Select your blood group to apply as a donor.')
      return
    }

    setSubmitting(true)
    try {
      const savedProfile = await completeOnboarding(form)
      navigate(savedProfile.role === 'admin' ? '/admin' : '/profile', { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save your onboarding profile.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-black text-white">
      <div className="max-w-[1200px] mx-auto px-6 pb-16">
        <Navbar />

        <div className="mx-auto max-w-2xl py-8 lg:py-12">
          <div className="mb-8">
            <span className="inline-flex items-center gap-2 rounded-full border border-red/35 bg-red/15 px-3 py-1 text-xs font-bold uppercase tracking-[.08em] text-white">
              <span className="size-1.5 rounded-full bg-red animate-blink" />
              Required onboarding
            </span>
            <h1 className="mt-4 font-display text-3xl sm:text-4xl leading-tight">
              Set up your BloodBridge profile
            </h1>
            <p className="mt-2 text-sm text-grey">
              Signed in as <span className="text-white font-bold">{user?.email}</span>. Complete these steps once to activate your profile.
            </p>
          </div>

          <div className="mb-8 grid grid-cols-3 gap-3">
            {STEPS.map((s) => {
              const Icon = s.icon
              const active = step === s.id
              const done = step > s.id
              return (
                <div
                  key={s.id}
                  className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-3 text-xs font-bold transition ${
                    active
                      ? 'border-red bg-red/15 text-white'
                      : done
                        ? 'border-white/20 bg-card text-white'
                        : 'border-white/[.08] bg-charcoal text-grey'
                  }`}
                >
                  <span
                    className={`grid size-6 shrink-0 place-items-center rounded-lg ${
                      active || done ? 'bg-red text-white' : 'bg-white/[.08] text-grey'
                    }`}
                  >
                    {done ? <Check className="size-3.5" /> : <Icon className="size-3.5" />}
                  </span>
                  <span className="truncate">{s.label}</span>
                </div>
              )
            })}
          </div>

          {error && (
            <div className="mb-6 flex items-start gap-2.5 rounded-xl border border-red/40 bg-red/15 p-4 text-sm text-white">
              <AlertCircle className="size-4 shrink-0 text-red mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="rounded-2xl border border-white/15 bg-card p-6 sm:p-8 space-y-6">
            {step === 1 && (
              <div className="space-y-5">
                <div>
                  <h2 className="font-display text-xl">Who should people reach?</h2>
                  <p className="mt-1 text-sm text-grey">
                    Your name and phone number are needed so emergency coordinators or verified donors can reach you.
                  </p>
                </div>

                <div>
                  <label htmlFor="ob-name" className="block text-xs font-bold uppercase tracking-[.08em] text-grey mb-2">
                    Full name *
                  </label>
                  <input
                    id="ob-name"
                    type="text"
                    required
                    value={form.full_name}
                    onChange={(e) => updateField('full_name', e.target.value)}
                    placeholder="e.g. Usman Tariq"
                    className="w-full rounded-xl border border-white/15 bg-charcoal px-4 py-3 text-sm text-white placeholder:text-grey/50 focus:border-red focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="ob-phone" className="block text-xs font-bold uppercase tracking-[.08em] text-grey mb-2">
                    Phone number *
                  </label>
                  <input
                    id="ob-phone"
                    type="tel"
                    required
                    value={form.phone}
                    onChange={(e) => updateField('phone', e.target.value)}
                    placeholder="e.g. +92 300 1234567"
                    className="w-full rounded-xl border border-white/15 bg-charcoal px-4 py-3 text-sm text-white placeholder:text-grey/50 focus:border-red focus:outline-none"
                  />
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-5">
                <div>
                  <h2 className="font-display text-xl">Karachi location &amp; blood group</h2>
                  <p className="mt-1 text-sm text-grey">
                    Type your area &amp; hospital manually, or extract the exact location using GPS, search, Google Maps link, or the map pin.
                  </p>
                </div>

                <LocationPicker
                  area={form.karachi_area}
                  hospital={form.hospital_nearby}
                  coords={form.location_coords}
                  onAreaChange={(val) => updateField('karachi_area', val)}
                  onHospitalChange={(val) => updateField('hospital_nearby', val)}
                  onCoordsChange={(val) => updateField('location_coords', val)}
                />

                <div>
                  <span className="block text-xs font-bold uppercase tracking-[.08em] text-grey mb-2">
                    Blood group {form.applyAsDonor ? '*' : '(optional for recipients)'}
                  </span>
                  <div className="grid grid-cols-4 gap-2.5">
                    {BLOOD_GROUPS.map((bg) => {
                      const selected = form.blood_group === bg
                      return (
                        <button
                          key={bg}
                          type="button"
                          onClick={() => updateField('blood_group', selected ? '' : bg)}
                          className={`rounded-xl border py-3 font-display text-sm transition cursor-pointer ${
                            selected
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
              </div>
            )}

            {step === 3 && (
              <div className="space-y-5">
                <div>
                  <h2 className="font-display text-xl">Profile &amp; donor registration</h2>
                  <p className="mt-1 text-sm text-grey">
                    You can finish as a regular member or apply as a donor now (you can also apply anytime from your profile).
                  </p>
                </div>

                <div>
                  <label htmlFor="ob-bio" className="block text-xs font-bold uppercase tracking-[.08em] text-grey mb-2">
                    Short bio / availability note
                  </label>
                  <textarea
                    id="ob-bio"
                    rows={3}
                    value={form.bio}
                    onChange={(e) => updateField('bio', e.target.value)}
                    placeholder="e.g. Available evenings near Gulshan-e-Iqbal or Aga Khan Hospital."
                    className="w-full rounded-xl border border-white/15 bg-charcoal px-4 py-3 text-sm text-white placeholder:text-grey/50 focus:border-red focus:outline-none"
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => updateField('applyAsDonor', false)}
                    className={`rounded-xl border p-4 text-left transition cursor-pointer ${
                      !form.applyAsDonor
                        ? 'border-red bg-red/15'
                        : 'border-white/15 bg-charcoal hover:border-white/30'
                    }`}
                  >
                    <p className="font-display text-sm">Normal user</p>
                    <p className="mt-1 text-xs text-grey">
                      Create my profile to request blood and contact verified donors. Cannot donate automatically.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => updateField('applyAsDonor', true)}
                    className={`rounded-xl border p-4 text-left transition cursor-pointer ${
                      form.applyAsDonor
                        ? 'border-red bg-red/15'
                        : 'border-white/15 bg-charcoal hover:border-white/30'
                    }`}
                  >
                    <p className="font-display text-sm text-red">Apply as donor too</p>
                    <p className="mt-1 text-xs text-grey">
                      Submit a donor application for admin verification before you can donate.
                    </p>
                  </button>
                </div>

                {form.applyAsDonor && (
                  <div className="space-y-4 rounded-xl border border-red/30 bg-charcoal p-4">
                    {!form.blood_group && (
                      <div>
                        <span className="block text-xs font-bold uppercase tracking-[.08em] text-red mb-2">
                          Blood group required for donors *
                        </span>
                        <div className="grid grid-cols-4 gap-2">
                          {BLOOD_GROUPS.map((bg) => (
                            <button
                              key={bg}
                              type="button"
                              onClick={() => updateField('blood_group', bg)}
                              className="rounded-lg border border-white/15 bg-card py-2 font-display text-xs hover:border-red cursor-pointer"
                            >
                              {formatBloodGroup(bg)}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label htmlFor="ob-last-donation" className="block text-xs font-bold uppercase tracking-[.08em] text-grey mb-2">
                          Last donation date (if any)
                        </label>
                        <input
                          id="ob-last-donation"
                          type="date"
                          value={form.last_donation_date}
                          onChange={(e) => updateField('last_donation_date', e.target.value)}
                          className="w-full rounded-xl border border-white/15 bg-card px-3.5 py-2.5 text-sm text-white focus:border-red focus:outline-none"
                        />
                      </div>

                      <div className="flex items-end">
                        <label className="flex w-full items-center gap-3 rounded-xl border border-white/15 bg-card px-4 py-3 text-sm cursor-pointer">
                          <input
                            type="checkbox"
                            checked={form.is_available_today}
                            onChange={(e) => updateField('is_available_today', e.target.checked)}
                            className="size-4 accent-red"
                          />
                          <span>Available to donate today</span>
                        </label>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="flex items-center justify-between gap-3 pt-2 border-t border-white/[.08]">
              {step > 1 ? (
                <button
                  type="button"
                  onClick={() => {
                    setError('')
                    setStep((s) => s - 1)
                  }}
                  className="inline-flex items-center gap-2 rounded-full border border-white/15 px-5 py-2.5 text-sm font-bold transition hover:border-red cursor-pointer"
                >
                  <ArrowLeft className="size-4" />
                  Back
                </button>
              ) : (
                <span className="text-xs text-grey">Step {step} of 3</span>
              )}

              {step < 3 ? (
                <button
                  type="button"
                  onClick={handleNext}
                  className="inline-flex items-center gap-2 rounded-full bg-red px-6 py-2.5 text-sm font-bold text-white shadow-[0_0_0_1px_rgba(229,9,47,.35),0_0_24px_rgba(229,9,47,.16)] transition hover:bg-red-dark cursor-pointer"
                >
                  Continue
                  <ArrowRight className="size-4" />
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 rounded-full bg-red px-6 py-2.5 text-sm font-bold text-white shadow-[0_0_0_1px_rgba(229,9,47,.35),0_0_24px_rgba(229,9,47,.16)] transition hover:bg-red-dark disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      Saving profile…
                    </>
                  ) : (
                    <>
                      Finish onboarding
                      <Check className="size-4" />
                    </>
                  )}
                </button>
              )}
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}
