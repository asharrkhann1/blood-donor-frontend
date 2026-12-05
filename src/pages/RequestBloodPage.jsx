import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Droplet,
  Hospital,
  Loader2,
  Phone,
  PlusCircle,
  Siren,
} from 'lucide-react'
import LocationPicker from '../components/LocationPicker'
import Navbar from '../components/Navbar'
import { useAuth } from '../context/auth-context'
import {
  createBloodRequest,
  fetchRequests,
  fulfillBloodRequest,
} from '../lib/api'
import { BLOOD_GROUPS, formatBloodGroup } from '../lib/constants'

function formatExpiry(iso) {
  if (!iso) return '48 hours'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '48 hours'
  return new Intl.DateTimeFormat('en', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(d)
}

export default function RequestBloodPage() {
  const { session, profile } = useAuth()

  const [form, setForm] = useState(() => ({
    patient_name: '',
    blood_group: profile?.blood_group || '',
    units_needed: 1,
    urgency: 'Urgent',
    karachi_area: profile?.karachi_area || '',
    hospital: profile?.hospital_nearby || '',
    location_coords: null,
    contact_phone: profile?.phone || '',
    notes: '',
  }))

  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [createdRequest, setCreatedRequest] = useState(null)

  const [myRequests, setMyRequests] = useState([])
  const [loadingRequests, setLoadingRequests] = useState(true)
  const [requestsError, setRequestsError] = useState('')
  const [fulfillingId, setFulfillingId] = useState('')

  const loadMyRequests = useCallback(async () => {
    setLoadingRequests(true)
    setRequestsError('')
    try {
      const allActive = await fetchRequests({ status: 'Active' })
      setMyRequests(
        profile?.id
          ? allActive.filter((req) => req.user_id === profile.id)
          : allActive
      )
    } catch (err) {
      setRequestsError(err instanceof Error ? err.message : 'Unable to load blood requests.')
    } finally {
      setLoadingRequests(false)
    }
  }, [profile])

  useEffect(() => {
    let active = true
    fetchRequests({ status: 'Active' })
      .then((allActive) => {
        if (active) {
          setMyRequests(
            profile?.id
              ? allActive.filter((req) => req.user_id === profile.id)
              : allActive
          )
          setRequestsError('')
        }
      })
      .catch((err) => {
        if (active) {
          setRequestsError(err instanceof Error ? err.message : 'Unable to load blood requests.')
        }
      })
      .finally(() => {
        if (active) setLoadingRequests(false)
      })
    return () => {
      active = false
    }
  }, [profile])

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')

    if (!form.patient_name.trim()) {
      setError('Please enter the patient name.')
      return
    }
    if (!form.blood_group) {
      setError('Please select the required blood group.')
      return
    }
    const units = Number(form.units_needed)
    if (!Number.isInteger(units) || units < 1 || units > 10) {
      setError('Units needed must be between 1 and 10.')
      return
    }
    if (!form.karachi_area.trim()) {
      setError('Please enter or select the Karachi area.')
      return
    }
    if (!form.hospital.trim()) {
      setError('Please enter or select the hospital name.')
      return
    }
    if (form.contact_phone.trim().length < 7) {
      setError('Please enter a valid contact phone number.')
      return
    }

    setSubmitting(true)
    try {
      const created = await createBloodRequest(
        {
          patient_name: form.patient_name.trim(),
          blood_group: form.blood_group,
          units_needed: units,
          hospital: form.hospital.trim(),
          karachi_area: form.karachi_area.trim(),
          contact_phone: form.contact_phone.trim(),
          urgency: form.urgency,
          notes: form.notes.trim() || undefined,
        },
        session?.access_token
      )
      setCreatedRequest(created)
      setForm((prev) => ({
        ...prev,
        patient_name: '',
        units_needed: 1,
        notes: '',
      }))
      await loadMyRequests()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create blood request.')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleFulfill(requestId) {
    setFulfillingId(requestId)
    setRequestsError('')
    try {
      await fulfillBloodRequest(requestId, session?.access_token)
      if (createdRequest?.id === requestId) {
        setCreatedRequest((prev) => (prev ? { ...prev, status: 'Fulfilled' } : prev))
      }
      await loadMyRequests()
    } catch (err) {
      setRequestsError(err instanceof Error ? err.message : 'Unable to mark request as fulfilled.')
    } finally {
      setFulfillingId('')
    }
  }

  return (
    <div className="min-h-screen bg-black text-white">
      <div className="max-w-[1200px] mx-auto px-6 pb-16">
        <Navbar />

        <div className="py-8 lg:py-12">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[.08em] text-grey hover:text-white transition mb-6"
          >
            <ArrowLeft className="size-3.5" />
            Back to community feed
          </Link>

          <div className="mb-8 max-w-2xl">
            <div className="inline-flex items-center gap-2 text-red text-xs font-bold uppercase tracking-[.08em]">
              <Siren className="size-4" />
              Emergency &amp; Urgent Blood Request
            </div>
            <h1 className="mt-2 font-display text-3xl sm:text-4xl leading-tight">
              Request blood in Karachi
            </h1>
            <p className="mt-2 text-sm text-grey">
              Post a live blood request directly to verified donors across Karachi. Active requests remain open for 48 hours or until fulfilled.
            </p>
          </div>

          <div className="grid gap-8 lg:grid-cols-[1.35fr_1fr] items-start">
            <div>
              {error && (
                <div className="mb-6 flex items-start gap-2.5 rounded-xl border border-red/40 bg-red/15 p-4 text-sm text-white">
                  <AlertCircle className="size-4 shrink-0 text-red mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              {createdRequest && (
                <div className="mb-6 rounded-2xl border border-emerald-500/40 bg-emerald-950/20 p-6 space-y-4">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div className="inline-flex size-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
                        <CheckCircle2 className="size-5" />
                      </div>
                      <div>
                        <p className="text-xs font-bold uppercase tracking-[.08em] text-emerald-300">
                          Blood Request Published
                        </p>
                        <h2 className="font-display text-xl">
                          {createdRequest.patient_name} · {formatBloodGroup(createdRequest.blood_group)}
                        </h2>
                      </div>
                    </div>
                    <span className="rounded-full border border-emerald-500/30 bg-emerald-950 px-2.5 py-1 text-xs font-bold text-emerald-200">
                      {createdRequest.status}
                    </span>
                  </div>

                  <div className="grid gap-2 text-sm text-grey sm:grid-cols-2">
                    <p>
                      Hospital: <span className="text-white font-bold">{createdRequest.hospital}</span>
                    </p>
                    <p>
                      Area: <span className="text-white font-bold">{createdRequest.karachi_area}</span>
                    </p>
                    <p>
                      Units needed: <span className="text-white font-bold">{createdRequest.units_needed}</span>
                    </p>
                    <p>
                      Urgency: <span className="text-white font-bold">{createdRequest.urgency}</span>
                    </p>
                    <p>
                      Contact: <span className="text-white font-bold">{createdRequest.contact_phone}</span>
                    </p>
                    <p>
                      Expires: <span className="text-white font-bold">{formatExpiry(createdRequest.expires_at)}</span>
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-3 pt-1">
                    <Link
                      to="/#community"
                      className="inline-flex items-center rounded-full bg-red px-5 py-2 text-sm font-bold text-white transition hover:bg-red-dark"
                    >
                      View on community feed
                    </Link>
                    <button
                      type="button"
                      onClick={() => setCreatedRequest(null)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-white/15 px-4 py-2 text-sm font-bold transition hover:border-red cursor-pointer"
                    >
                      <PlusCircle className="size-4" />
                      Post another request
                    </button>
                  </div>
                </div>
              )}

              <form
                onSubmit={handleSubmit}
                className="rounded-2xl border border-white/15 bg-card p-6 sm:p-8 space-y-6"
              >
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="rb-patient"
                      className="block text-xs font-bold uppercase tracking-[.08em] text-grey mb-2"
                    >
                      Patient name *
                    </label>
                    <input
                      id="rb-patient"
                      type="text"
                      required
                      value={form.patient_name}
                      onChange={(e) => setForm({ ...form, patient_name: e.target.value })}
                      placeholder="e.g. Ayesha Khan"
                      className="w-full rounded-xl border border-white/15 bg-charcoal px-4 py-3 text-sm text-white placeholder:text-grey/50 focus:border-red focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="rb-phone"
                      className="block text-xs font-bold uppercase tracking-[.08em] text-grey mb-2"
                    >
                      Contact phone *
                    </label>
                    <input
                      id="rb-phone"
                      type="tel"
                      required
                      value={form.contact_phone}
                      onChange={(e) => setForm({ ...form, contact_phone: e.target.value })}
                      placeholder="e.g. 03001234567"
                      className="w-full rounded-xl border border-white/15 bg-charcoal px-4 py-3 text-sm text-white placeholder:text-grey/50 focus:border-red focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-bold uppercase tracking-[.08em] text-grey mb-2">
                    Required blood group *
                  </span>
                  <div className="grid grid-cols-4 gap-2.5">
                    {BLOOD_GROUPS.map((bg) => {
                      const selected = form.blood_group === bg
                      return (
                        <button
                          key={bg}
                          type="button"
                          onClick={() => setForm({ ...form, blood_group: bg })}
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

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="rb-units"
                      className="block text-xs font-bold uppercase tracking-[.08em] text-grey mb-2"
                    >
                      Units (bags) needed *
                    </label>
                    <input
                      id="rb-units"
                      type="number"
                      min={1}
                      max={10}
                      required
                      value={form.units_needed}
                      onChange={(e) => setForm({ ...form, units_needed: e.target.value })}
                      className="w-full rounded-xl border border-white/15 bg-charcoal px-4 py-3 text-sm text-white focus:border-red focus:outline-none"
                    />
                  </div>

                  <div>
                    <span className="block text-xs font-bold uppercase tracking-[.08em] text-grey mb-2">
                      Urgency level *
                    </span>
                    <div className="grid grid-cols-2 gap-2.5">
                      {['Urgent', 'Critical'].map((level) => {
                        const selected = form.urgency === level
                        return (
                          <button
                            key={level}
                            type="button"
                            onClick={() => setForm({ ...form, urgency: level })}
                            className={`rounded-xl border py-3 text-sm font-bold transition cursor-pointer ${
                              selected
                                ? 'border-red bg-red text-white shadow-[0_0_16px_rgba(229,9,47,.35)]'
                                : 'border-white/15 bg-charcoal text-white/80 hover:border-red/60'
                            }`}
                          >
                            {level}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                </div>

                <LocationPicker
                  area={form.karachi_area}
                  hospital={form.hospital}
                  coords={form.location_coords}
                  onAreaChange={(val) => setForm((prev) => ({ ...prev, karachi_area: val }))}
                  onHospitalChange={(val) => setForm((prev) => ({ ...prev, hospital: val }))}
                  onCoordsChange={(val) => setForm((prev) => ({ ...prev, location_coords: val }))}
                  areaLabel="Karachi area *"
                  hospitalLabel="Hospital *"
                />

                <div>
                  <label
                    htmlFor="rb-notes"
                    className="block text-xs font-bold uppercase tracking-[.08em] text-grey mb-2"
                  >
                    Additional notes (optional)
                  </label>
                  <textarea
                    id="rb-notes"
                    rows={3}
                    value={form.notes}
                    onChange={(e) => setForm({ ...form, notes: e.target.value })}
                    placeholder="Ward / room details, exchange vs replacement donor, or best time to call."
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
                      Submitting blood request…
                    </>
                  ) : (
                    'Submit blood request'
                  )}
                </button>
              </form>
            </div>

            <aside className="rounded-2xl border border-white/15 bg-card p-6 space-y-5">
              <div className="flex items-center justify-between gap-3 border-b border-white/[.08] pb-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[.08em] text-red">Live Backend</p>
                  <h2 className="mt-1 font-display text-xl">Your active requests</h2>
                </div>
                <button
                  type="button"
                  onClick={loadMyRequests}
                  disabled={loadingRequests}
                  className="rounded-full border border-white/15 px-3 py-1.5 text-xs font-bold text-grey hover:border-red hover:text-white disabled:opacity-50 cursor-pointer"
                >
                  Refresh
                </button>
              </div>

              {requestsError && (
                <div className="rounded-xl border border-red/40 bg-red/15 p-3.5 text-xs text-white">
                  {requestsError}
                </div>
              )}

              {loadingRequests ? (
                <div className="flex items-center justify-center gap-2 py-8 text-sm text-grey">
                  <Loader2 className="size-4 animate-spin text-red" />
                  Loading active requests…
                </div>
              ) : myRequests.length === 0 ? (
                <div className="rounded-xl border border-white/[.08] bg-charcoal p-5 text-center space-y-2">
                  <Droplet className="mx-auto size-5 text-red" />
                  <p className="text-sm font-bold">No active requests posted by you</p>
                  <p className="text-xs text-grey">
                    Submit the form on the left to publish an urgent or critical request to Karachi donors.
                  </p>
                </div>
              ) : (
                <ul className="space-y-3">
                  {myRequests.map((req) => (
                    <li
                      key={req.id}
                      className="rounded-xl border border-white/10 bg-charcoal p-4 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={`grid size-11 shrink-0 place-items-center rounded-xl border font-display text-sm ${
                              req.urgency === 'Critical'
                                ? 'border-red bg-red text-white'
                                : 'border-red/35 bg-card text-red'
                            }`}
                          >
                            {formatBloodGroup(req.blood_group)}
                          </div>
                          <div className="min-w-0">
                            <p className="font-bold truncate">{req.patient_name}</p>
                            <p className="text-xs text-grey truncate">
                              {req.units_needed} unit{req.units_needed > 1 ? 's' : ''} · {req.urgency}
                            </p>
                          </div>
                        </div>
                        <span className="shrink-0 rounded-full border border-white/15 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-[.06em] text-grey">
                          {req.status}
                        </span>
                      </div>

                      <div className="space-y-1 text-xs text-grey">
                        <p className="flex items-center gap-1.5">
                          <Hospital className="size-3.5 text-red shrink-0" />
                          <span className="truncate">
                            {req.hospital} · {req.karachi_area}
                          </span>
                        </p>
                        <p className="flex items-center gap-1.5">
                          <Phone className="size-3.5 text-red shrink-0" />
                          <span>{req.contact_phone}</span>
                        </p>
                        <p className="flex items-center gap-1.5">
                          <Clock className="size-3.5 text-red shrink-0" />
                          <span>Expires {formatExpiry(req.expires_at)}</span>
                        </p>
                      </div>

                      {req.notes && (
                        <p className="rounded-lg border border-white/[.06] bg-black/40 px-3 py-2 text-xs text-white/80">
                          {req.notes}
                        </p>
                      )}

                      <div className="flex justify-end pt-1">
                        <button
                          type="button"
                          disabled={fulfillingId === req.id}
                          onClick={() => handleFulfill(req.id)}
                          className="inline-flex items-center gap-1.5 rounded-full border border-white/15 px-3.5 py-1.5 text-xs font-bold transition hover:border-red disabled:opacity-50 cursor-pointer"
                        >
                          {fulfillingId === req.id ? (
                            <>
                              <Loader2 className="size-3.5 animate-spin" />
                              Updating…
                            </>
                          ) : (
                            'Mark as fulfilled'
                          )}
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </aside>
          </div>
        </div>
      </div>
    </div>
  )
}
