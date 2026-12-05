import { useCallback, useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Droplet,
  ExternalLink,
  HeartHandshake,
  Loader2,
  MapPin,
  MessageCircle,
  MessageSquare,
  Phone,
  Plus,
  ShieldCheck,
  Siren,
  User,
  Users,
  X,
} from 'lucide-react'
import LocationPicker from '../components/LocationPicker'
import Navbar from '../components/Navbar'
import { useAuth } from '../context/auth-context'
import { useChat } from '../context/chat-context'
import {
  completeDonorDonation,
  fetchDonorConnections,
  fetchRequestMessages,
  fetchRequests,
  fetchUserConnections,
  fulfillBloodRequest,
  respondToConnection,
} from '../lib/api'
import {
  BLOOD_GROUPS,
  COOLDOWN_DAYS,
  canUserDonate,
  formatBloodGroup,
  getCooldownInfo,
  getRoleMeta,
} from '../lib/constants'
import { buildGoogleMapsUrl } from '../lib/location'

function formatShortDate(iso) {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return new Intl.DateTimeFormat('en', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(d)
}

export default function ProfilePage() {
  const { session, user, profile, updateProfile, refreshProfile } = useAuth()
  const { openChatWith } = useChat()
  const [searchParams, setSearchParams] = useSearchParams()
  const requestedTab = searchParams.get('tab')
  const activeTab =
    requestedTab === 'requests' || requestedTab === 'connections' ? requestedTab : 'settings'
  const setActiveTab = (tab) => {
    setSearchParams(tab === 'settings' ? {} : { tab }, { replace: true })
  }
  const savedCoords = user?.user_metadata?.exact_location || null
  const [form, setForm] = useState(() => ({
    full_name: profile?.full_name || '',
    phone: profile?.phone || '',
    karachi_area: profile?.karachi_area || '',
    hospital_nearby: profile?.hospital_nearby || '',
    location_coords: savedCoords,
    blood_group: profile?.blood_group || '',
    bio: profile?.bio || '',
    last_donation_date: profile?.last_donation_date || '',
    is_available_today: profile?.is_available_today ?? true,
  }))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [savedMessage, setSavedMessage] = useState('')

  const [myRequests, setMyRequests] = useState([])
  const [sentConnections, setSentConnections] = useState([])
  const [receivedConnections, setReceivedConnections] = useState([])
  const [backendLoading, setBackendLoading] = useState(true)
  const [backendError, setBackendError] = useState('')
  const [actionNotice, setActionNotice] = useState('')
  const [recordingDonation, setRecordingDonation] = useState(false)
  const [fulfillingId, setFulfillingId] = useState('')
  const [respondingId, setRespondingId] = useState('')
  const [expandedMessages, setExpandedMessages] = useState({})
  const [loadingMessagesId, setLoadingMessagesId] = useState('')

  const isDonor = profile?.role === 'donor'
  const isVerifiedDonor = isDonor && Boolean(profile?.is_verified)
  const cooldown = getCooldownInfo(profile?.last_donation_date)
  const roleMeta = getRoleMeta(profile)
  const donationStatus = canUserDonate(profile)

  const fetchBackendActivity = useCallback(async () => {
    if (!profile?.id || !session?.access_token) {
      return { mine: [], sentConns: [], donorConns: [] }
    }
    const [activeReqs, fulfilledReqs, sentConns, donorConns] = await Promise.all([
      fetchRequests({ status: 'Active' }),
      fetchRequests({ status: 'Fulfilled' }),
      fetchUserConnections(profile.id, session.access_token),
      profile.role === 'donor'
        ? fetchDonorConnections(profile.id, session.access_token)
        : Promise.resolve([]),
    ])

    const mine = [...activeReqs, ...fulfilledReqs]
      .filter((req) => req.user_id === profile.id)
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))

    return { mine, sentConns, donorConns }
  }, [profile, session])

  const loadBackendActivity = useCallback(async () => {
    setBackendLoading(true)
    setBackendError('')
    try {
      const { mine, sentConns, donorConns } = await fetchBackendActivity()
      setMyRequests(mine)
      setSentConnections(sentConns)
      setReceivedConnections(donorConns)
    } catch (err) {
      setBackendError(err instanceof Error ? err.message : 'Unable to load requests & connections.')
    } finally {
      setBackendLoading(false)
    }
  }, [fetchBackendActivity])

  useEffect(() => {
    let active = true
    fetchBackendActivity()
      .then(({ mine, sentConns, donorConns }) => {
        if (active) {
          setMyRequests(mine)
          setSentConnections(sentConns)
          setReceivedConnections(donorConns)
          setBackendError('')
        }
      })
      .catch((err) => {
        if (active) {
          setBackendError(err instanceof Error ? err.message : 'Unable to load requests & connections.')
        }
      })
      .finally(() => {
        if (active) setBackendLoading(false)
      })
    return () => {
      active = false
    }
  }, [fetchBackendActivity])

  async function handleSave(e) {
    e.preventDefault()
    setError('')
    setSavedMessage('')
    setSaving(true)

    try {
      await updateProfile(form)
      setSavedMessage('Profile updated.')
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not update profile. Note: verified donors may require admin review for profile edits.'
      )
    } finally {
      setSaving(false)
    }
  }

  async function handleRecordDonation() {
    if (!profile?.id) return
    setRecordingDonation(true)
    setBackendError('')
    setActionNotice('')
    try {
      const updated = await completeDonorDonation(profile.id, session?.access_token)
      await refreshProfile()
      setForm((prev) => ({
        ...prev,
        last_donation_date: updated?.last_donation_date || prev.last_donation_date,
      }))
      setActionNotice('Donation recorded for today. 90-day recovery cooldown is now active.')
    } catch (err) {
      setBackendError(err instanceof Error ? err.message : 'Unable to record completed donation.')
    } finally {
      setRecordingDonation(false)
    }
  }

  async function handleFulfillRequest(requestId) {
    setFulfillingId(requestId)
    setBackendError('')
    setActionNotice('')
    try {
      await fulfillBloodRequest(requestId, session?.access_token)
      setActionNotice('Blood request marked as Fulfilled.')
      await loadBackendActivity()
    } catch (err) {
      setBackendError(err instanceof Error ? err.message : 'Unable to mark request as fulfilled.')
    } finally {
      setFulfillingId('')
    }
  }

  async function handleRespondConnection(connectionId, status) {
    setRespondingId(connectionId)
    setBackendError('')
    setActionNotice('')
    try {
      await respondToConnection(connectionId, status, session?.access_token)
      setActionNotice(`Connection request ${status.toLowerCase()}.`)
      await loadBackendActivity()
    } catch (err) {
      setBackendError(err instanceof Error ? err.message : 'Unable to update connection status.')
    } finally {
      setRespondingId('')
    }
  }

  async function toggleMessages(requestId) {
    if (expandedMessages[requestId]) {
      setExpandedMessages((prev) => {
        const next = { ...prev }
        delete next[requestId]
        return next
      })
      return
    }
    setLoadingMessagesId(requestId)
    setBackendError('')
    try {
      const list = await fetchRequestMessages(requestId, session?.access_token)
      setExpandedMessages((prev) => ({ ...prev, [requestId]: list }))
    } catch (err) {
      setBackendError(err instanceof Error ? err.message : 'Unable to load request messages.')
    } finally {
      setLoadingMessagesId('')
    }
  }

  return (
    <div className="min-h-screen bg-black text-white">
      <div className="max-w-[1200px] mx-auto px-6 pb-16">
        <Navbar />

        <div className="py-8 lg:py-12 grid gap-8 lg:grid-cols-[360px_1fr] items-start">
          <aside className="space-y-6">
            <div className="rounded-2xl border border-white/15 bg-card p-6">
              <div className="flex items-center gap-4">
                <div
                  className={`grid size-16 shrink-0 place-items-center rounded-2xl border font-display text-xl ${profile?.role === 'donor'
                    ? 'border-red bg-red text-white shadow-[0_0_24px_rgba(229,9,47,.3)]'
                    : 'border-white/15 bg-charcoal text-red'
                    }`}
                >
                  {formatBloodGroup(profile?.blood_group)}
                </div>
                <div className="min-w-0">
                  <h1 className="font-display text-xl truncate">{profile?.full_name}</h1>
                  <p className="text-xs text-grey truncate">{user?.email}</p>
                  <div className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-charcoal px-2.5 py-1 text-[11px] font-bold uppercase tracking-[.08em]">
                    <span
                      className={`size-1.5 rounded-full ${profile?.role === 'donor'
                        ? profile.is_verified
                          ? 'bg-emerald-400'
                          : 'bg-red animate-blink'
                        : 'bg-grey'
                        }`}
                    />
                    {roleMeta.label}
                  </div>
                </div>
              </div>

              <div className="mt-4 rounded-xl border border-white/[.08] bg-charcoal px-3.5 py-2.5 text-xs leading-relaxed text-grey">
                <strong className={donationStatus.allowed ? 'text-emerald-300' : 'text-white'}>
                  {donationStatus.allowed ? 'Donation enabled: ' : 'Donation restricted: '}
                </strong>
                {donationStatus.reason}
              </div>

              <div className="mt-6 space-y-3 border-t border-white/[.08] pt-5 text-sm">
                <div className="flex items-center gap-2.5 text-grey">
                  <Phone className="size-4 text-red shrink-0" />
                  <span className="text-white">{profile?.phone}</span>
                </div>
                <div className="flex items-center gap-2.5 text-grey">
                  <MapPin className="size-4 text-red shrink-0" />
                  <div className="min-w-0">
                    <span className="text-white block">
                      {profile?.karachi_area}
                      {profile?.hospital_nearby ? ` · ${profile.hospital_nearby}` : ''}
                    </span>
                    {savedCoords?.lat && savedCoords?.lng && (
                      <a
                        href={buildGoogleMapsUrl(savedCoords.lat, savedCoords.lng)}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-bold text-red hover:underline mt-0.5"
                      >
                        Pinned on Google Maps
                        <ExternalLink className="size-3" />
                      </a>
                    )}
                  </div>
                </div>
                {isDonor && (
                  <div className="flex items-center gap-2.5 text-grey">
                    <Droplet className="size-4 text-red shrink-0" />
                    <span>
                      {cooldown.onCooldown
                        ? `Cooldown: ${cooldown.daysRemaining} of ${COOLDOWN_DAYS} days left`
                        : 'Eligible to donate (90-day window clear)'}
                    </span>
                  </div>
                )}
              </div>

              {isDonor && (
                <div className="mt-4">
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[.08]">
                    <div className="h-full bg-red transition-all" style={{ width: `${cooldown.progressPct}%` }} />
                  </div>
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-red/35 bg-gradient-to-b from-red/15 to-card p-6">
              <div className="flex items-center gap-2 text-red">
                <HeartHandshake className="size-5" />
                <span className="text-xs font-bold uppercase tracking-[.08em]">Donor Program</span>
              </div>

              {profile?.role === 'donor' ? (
                <>
                  <h2 className="mt-2 font-display text-lg">
                    {profile.is_verified ? 'You are an active donor' : 'Application under review'}
                  </h2>
                  <p className="mt-2 text-xs leading-relaxed text-grey">
                    {profile.is_verified
                      ? 'Your verified profile appears in the Karachi donor directory when you are available and off cooldown.'
                      : 'Your donor application has been submitted and is awaiting admin approval before appearing in the public directory.'}
                  </p>
                  {isVerifiedDonor && !cooldown.onCooldown && (
                    <button
                      type="button"
                      disabled={recordingDonation}
                      onClick={handleRecordDonation}
                      className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-full border border-white/15 px-4 py-2.5 text-sm font-bold transition hover:border-red disabled:opacity-50 cursor-pointer"
                    >
                      {recordingDonation ? (
                        <Loader2 className="size-4 animate-spin" />
                      ) : (
                        <ShieldCheck className="size-4 text-red" />
                      )}
                      {recordingDonation ? 'Recording…' : 'Record donation today'}
                    </button>
                  )}
                </>
              ) : (
                <>
                  <h2 className="mt-2 font-display text-lg">Apply to become a donor</h2>
                  <p className="mt-2 text-xs leading-relaxed text-grey">
                    Normal users cannot donate automatically. Submit your blood group and readiness for admin verification.
                  </p>
                  <Link
                    to="/donor/apply"
                    className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-full bg-red px-4 py-2.5 text-sm font-bold text-white shadow-[0_0_0_1px_rgba(229,9,47,.35),0_0_24px_rgba(229,9,47,.16)] transition hover:bg-red-dark"
                  >
                    Apply as donor
                  </Link>
                </>
              )}
            </div>

            <div className="rounded-2xl border border-white/15 bg-card p-6 space-y-3">
              <div className="flex items-center gap-2 text-red">
                <Siren className="size-5" />
                <span className="text-xs font-bold uppercase tracking-[.08em]">Need Blood?</span>
              </div>
              <h2 className="font-display text-lg">Post a blood request</h2>
              <p className="text-xs leading-relaxed text-grey">
                Create an urgent or critical request so verified Karachi donors can reach you directly.
              </p>
              <Link
                to="/request-blood"
                className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-red px-4 py-2.5 text-sm font-bold text-white shadow-[0_0_0_1px_rgba(229,9,47,.35),0_0_24px_rgba(229,9,47,.16)] transition hover:bg-red-dark"
              >
                <Plus className="size-4" />
                Request blood
              </Link>
            </div>
          </aside>

          <div className="space-y-6">
            <div
              role="tablist"
              aria-label="Profile sections"
              className="flex flex-wrap gap-2 rounded-2xl border border-white/15 bg-card p-2"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'settings'}
                onClick={() => setActiveTab('settings')}
                className={`inline-flex flex-1 min-w-[140px] items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition cursor-pointer ${activeTab === 'settings'
                  ? 'bg-red text-white shadow-[0_0_16px_rgba(229,9,47,.3)]'
                  : 'text-grey hover:bg-charcoal hover:text-white'
                  }`}
              >
                <User className="size-4" />
                Account Settings
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'requests'}
                onClick={() => setActiveTab('requests')}
                className={`inline-flex flex-1 min-w-[140px] items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition cursor-pointer ${activeTab === 'requests'
                  ? 'bg-red text-white shadow-[0_0_16px_rgba(229,9,47,.3)]'
                  : 'text-grey hover:bg-charcoal hover:text-white'
                  }`}
              >
                <Siren className="size-4" />
                Blood Requests
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${activeTab === 'requests' ? 'bg-black/25 text-white' : 'bg-white/10 text-white'
                    }`}
                >
                  {myRequests.length}
                </span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'connections'}
                onClick={() => setActiveTab('connections')}
                className={`inline-flex flex-1 min-w-[140px] items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition cursor-pointer ${activeTab === 'connections'
                  ? 'bg-red text-white shadow-[0_0_16px_rgba(229,9,47,.3)]'
                  : 'text-grey hover:bg-charcoal hover:text-white'
                  }`}
              >
                <Users className="size-4" />
                Connections
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${activeTab === 'connections' ? 'bg-black/25 text-white' : 'bg-white/10 text-white'
                    }`}
                >
                  {receivedConnections.length + sentConnections.length}
                </span>
              </button>
            </div>

            {activeTab === 'settings' && (
              <section role="tabpanel" className="rounded-2xl border border-white/15 bg-card p-6 sm:p-8">
                <div className="mb-6">
                  <p className="text-xs font-bold uppercase tracking-[.08em] text-red">Account settings</p>
                  <h2 className="mt-1 font-display text-2xl">Edit your profile</h2>
                </div>

                {error && (
                  <div className="mb-6 flex items-start gap-2.5 rounded-xl border border-red/40 bg-red/15 p-4 text-sm text-white">
                    <AlertCircle className="size-4 shrink-0 text-red mt-0.5" />
                    <span>{error}</span>
                  </div>
                )}

                {savedMessage && (
                  <div className="mb-6 flex items-center gap-2.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4 text-sm text-emerald-200">
                    <CheckCircle2 className="size-4 shrink-0 text-emerald-400" />
                    <span>{savedMessage}</span>
                  </div>
                )}

                <form onSubmit={handleSave} className="space-y-5">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="pf-name" className="block text-xs font-bold uppercase tracking-[.08em] text-grey mb-2">
                        Full name
                      </label>
                      <input
                        id="pf-name"
                        type="text"
                        required
                        value={form.full_name}
                        onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                        className="w-full rounded-xl border border-white/15 bg-charcoal px-4 py-3 text-sm text-white focus:border-red focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="pf-phone" className="block text-xs font-bold uppercase tracking-[.08em] text-grey mb-2">
                        Phone
                      </label>
                      <input
                        id="pf-phone"
                        type="tel"
                        required
                        value={form.phone}
                        onChange={(e) => setForm({ ...form, phone: e.target.value })}
                        className="w-full rounded-xl border border-white/15 bg-charcoal px-4 py-3 text-sm text-white focus:border-red focus:outline-none"
                      />
                    </div>
                  </div>

                  <LocationPicker
                    area={form.karachi_area}
                    hospital={form.hospital_nearby}
                    coords={form.location_coords}
                    onAreaChange={(val) => setForm((prev) => ({ ...prev, karachi_area: val }))}
                    onHospitalChange={(val) => setForm((prev) => ({ ...prev, hospital_nearby: val }))}
                    onCoordsChange={(val) => setForm((prev) => ({ ...prev, location_coords: val }))}
                  />

                  <div>
                    <span className="block text-xs font-bold uppercase tracking-[.08em] text-grey mb-2">
                      Blood group
                    </span>
                    <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
                      {BLOOD_GROUPS.map((bg) => {
                        const selected = form.blood_group === bg
                        return (
                          <button
                            key={bg}
                            type="button"
                            onClick={() => setForm({ ...form, blood_group: bg })}
                            className={`rounded-xl border py-2.5 font-display text-xs transition cursor-pointer ${selected
                              ? 'border-red bg-red text-white shadow-[0_0_16px_rgba(229,9,47,.3)]'
                              : 'border-white/15 bg-charcoal text-white/80 hover:border-red/60'
                              }`}
                          >
                            {formatBloodGroup(bg)}
                          </button>
                        )
                      })}
                    </div>
                  </div>

                  {isDonor && (
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label htmlFor="pf-last-donation" className="block text-xs font-bold uppercase tracking-[.08em] text-grey mb-2">
                          Last donation date
                        </label>
                        <input
                          id="pf-last-donation"
                          type="date"
                          value={form.last_donation_date}
                          onChange={(e) => setForm({ ...form, last_donation_date: e.target.value })}
                          className="w-full rounded-xl border border-white/15 bg-charcoal px-4 py-3 text-sm text-white focus:border-red focus:outline-none"
                        />
                      </div>
                      <div className="flex items-end">
                        <label className="flex w-full items-center gap-3 rounded-xl border border-white/15 bg-charcoal px-4 py-3 text-sm cursor-pointer">
                          <input
                            type="checkbox"
                            checked={form.is_available_today}
                            onChange={(e) => setForm({ ...form, is_available_today: e.target.checked })}
                            className="size-4 accent-red"
                          />
                          <span>Available to donate today</span>
                        </label>
                      </div>
                    </div>
                  )}

                  <div>
                    <label htmlFor="pf-bio" className="block text-xs font-bold uppercase tracking-[.08em] text-grey mb-2">
                      Bio
                    </label>
                    <textarea
                      id="pf-bio"
                      rows={3}
                      value={form.bio}
                      onChange={(e) => setForm({ ...form, bio: e.target.value })}
                      placeholder="Share preferred hospitals or hours you can respond."
                      className="w-full rounded-xl border border-white/15 bg-charcoal px-4 py-3 text-sm text-white placeholder:text-grey/50 focus:border-red focus:outline-none"
                    />
                  </div>

                  <div className="pt-2 flex justify-end">
                    <button
                      type="submit"
                      disabled={saving}
                      className="inline-flex items-center gap-2 rounded-full bg-red px-6 py-3 text-sm font-bold text-white shadow-[0_0_0_1px_rgba(229,9,47,.35),0_0_24px_rgba(229,9,47,.16)] transition hover:bg-red-dark disabled:opacity-50 cursor-pointer"
                    >
                      {saving ? (
                        <>
                          <Loader2 className="size-4 animate-spin" />
                          Saving…
                        </>
                      ) : (
                        'Save changes'
                      )}
                    </button>
                  </div>
                </form>
              </section>
            )}

            {activeTab === 'requests' && (
              <section role="tabpanel" className="rounded-2xl border border-white/15 bg-card p-6 sm:p-8 space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[.08em] text-red">
                      Your Requests
                    </p>
                    <h2 className="mt-1 font-display text-2xl">My blood requests</h2>
                  </div>
                  <Link
                    to="/request-blood"
                    className="inline-flex items-center gap-1.5 rounded-full bg-red px-4 py-2 text-xs font-bold text-white hover:bg-red-dark"
                  >
                    <Plus className="size-3.5" />
                    New request
                  </Link>
                </div>

                {backendError && (
                  <div className="flex items-start gap-2.5 rounded-xl border border-red/40 bg-red/15 p-4 text-sm text-white">
                    <AlertCircle className="size-4 shrink-0 text-red mt-0.5" />
                    <span>{backendError}</span>
                  </div>
                )}

                {actionNotice && (
                  <div className="flex items-center gap-2.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4 text-sm text-emerald-200">
                    <CheckCircle2 className="size-4 shrink-0 text-emerald-400" />
                    <span>{actionNotice}</span>
                  </div>
                )}

                {backendLoading ? (
                  <div className="flex items-center justify-center gap-2 py-8 text-sm text-grey">
                    <Loader2 className="size-4 animate-spin text-red" />
                    Loading blood requests…
                  </div>
                ) : myRequests.length === 0 ? (
                  <div className="rounded-xl border border-white/[.08] bg-charcoal p-6 text-center space-y-3">
                    <p className="text-sm font-bold">No blood requests yet</p>
                    <p className="text-xs text-grey">
                      Post an urgent or critical request to alert verified Karachi donors.
                    </p>
                    <Link
                      to="/request-blood"
                      className="inline-flex items-center gap-1.5 rounded-full bg-red px-4 py-2 text-xs font-bold text-white hover:bg-red-dark"
                    >
                      <Plus className="size-3.5" />
                      Request blood
                    </Link>
                  </div>
                ) : (
                  <ul className="space-y-3">
                    {myRequests.map((req) => (
                      <li
                        key={req.id}
                        className="rounded-xl border border-white/10 bg-charcoal p-4 space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <span className="grid size-10 place-items-center rounded-lg border border-red/40 bg-card font-display text-xs text-red">
                              {formatBloodGroup(req.blood_group)}
                            </span>
                            <div>
                              <p className="font-bold text-sm">
                                {req.patient_name} · {req.units_needed} unit
                                {req.units_needed > 1 ? 's' : ''}
                              </p>
                              <p className="text-xs text-grey">
                                {req.hospital} ({req.karachi_area}) · {req.urgency} · Expires{' '}
                                {formatShortDate(req.expires_at)}
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${req.status === 'Fulfilled'
                                ? 'bg-emerald-950 text-emerald-200 border border-emerald-500/30'
                                : 'bg-red/20 text-white border border-red/40'
                                }`}
                            >
                              {req.status}
                            </span>

                            <button
                              type="button"
                              onClick={() => toggleMessages(req.id)}
                              disabled={loadingMessagesId === req.id}
                              className="inline-flex items-center gap-1 rounded-full border border-white/15 px-3 py-1 text-xs font-bold text-grey hover:border-red hover:text-white cursor-pointer"
                            >
                              <MessageSquare className="size-3" />
                              {expandedMessages[req.id] ? 'Hide messages' : 'Messages'}
                            </button>

                            {req.status === 'Active' && (
                              <button
                                type="button"
                                disabled={fulfillingId === req.id}
                                onClick={() => handleFulfillRequest(req.id)}
                                className="rounded-full bg-red px-3 py-1 text-xs font-bold text-white hover:bg-red-dark disabled:opacity-50 cursor-pointer"
                              >
                                {fulfillingId === req.id ? 'Updating…' : 'Mark fulfilled'}
                              </button>
                            )}
                          </div>
                        </div>

                        {expandedMessages[req.id] && (
                          <div className="border-t border-white/[.08] pt-3 space-y-2">
                            {expandedMessages[req.id].length === 0 ? (
                              <p className="text-xs text-grey">No donor messages yet.</p>
                            ) : (
                              expandedMessages[req.id].map((m) => (
                                <div
                                  key={m.id}
                                  className="rounded-lg border border-white/[.06] bg-black/40 px-3 py-2 text-xs"
                                >
                                  <p className="text-white">{m.content}</p>
                                  <p className="mt-1 text-[11px] text-grey">
                                    {formatShortDate(m.created_at)}
                                  </p>
                                </div>
                              ))
                            )}
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )}

            {activeTab === 'connections' && (
              <section role="tabpanel" className="rounded-2xl border border-white/15 bg-card p-6 sm:p-8 space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[.08em] text-red">
                      Network
                    </p>
                    <h2 className="mt-1 font-display text-2xl">Connections</h2>
                  </div>
                  <Link
                    to="/messages"
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/15 px-4 py-2 text-xs font-bold text-white hover:border-red"
                  >
                    <MessageCircle className="size-3.5 text-red" />
                    Open Messenger
                  </Link>
                </div>

                {backendError && (
                  <div className="flex items-start gap-2.5 rounded-xl border border-red/40 bg-red/15 p-4 text-sm text-white">
                    <AlertCircle className="size-4 shrink-0 text-red mt-0.5" />
                    <span>{backendError}</span>
                  </div>
                )}

                {actionNotice && (
                  <div className="flex items-center gap-2.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4 text-sm text-emerald-200">
                    <CheckCircle2 className="size-4 shrink-0 text-emerald-400" />
                    <span>{actionNotice}</span>
                  </div>
                )}

                {backendLoading ? (
                  <div className="flex items-center justify-center gap-2 py-8 text-sm text-grey">
                    <Loader2 className="size-4 animate-spin text-red" />
                    Loading connections…
                  </div>
                ) : (
                  <div className="space-y-6">
                    {isDonor && (
                      <div>
                        <h3 className="text-xs font-bold uppercase tracking-[.08em] text-grey mb-3">
                          Incoming Donor Connections ({receivedConnections.length})
                        </h3>
                        {receivedConnections.length === 0 ? (
                          <p className="rounded-xl border border-white/[.08] bg-charcoal p-4 text-sm text-grey">
                            No incoming connection requests yet.
                          </p>
                        ) : (
                          <ul className="space-y-3">
                            {receivedConnections.map((conn) => (
                              <li
                                key={conn.id}
                                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-charcoal p-4"
                              >
                                <div className="min-w-0">
                                  <p className="text-sm font-bold">
                                    Connection request · {conn.status}
                                  </p>
                                  {conn.message && (
                                    <p className="mt-1 text-xs text-white/85">{conn.message}</p>
                                  )}
                                  <p className="mt-1 text-xs text-grey">
                                    Sent {formatShortDate(conn.created_at)} · Expires{' '}
                                    {formatShortDate(conn.expires_at)}
                                  </p>
                                </div>

                                <div className="flex flex-wrap items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => openChatWith(conn.user_id)}
                                    className="inline-flex items-center gap-1 rounded-full border border-white/15 px-3 py-1.5 text-xs font-bold text-white hover:border-red cursor-pointer"
                                  >
                                    <MessageCircle className="size-3.5 text-red" />
                                    Chat
                                  </button>

                                  {conn.status === 'Pending' && (
                                    <>
                                      <button
                                        type="button"
                                        disabled={respondingId === conn.id}
                                        onClick={() => handleRespondConnection(conn.id, 'Accepted')}
                                        className="inline-flex items-center gap-1 rounded-full bg-white px-3.5 py-1.5 text-xs font-bold text-black hover:bg-white/85 disabled:opacity-50 cursor-pointer"
                                      >
                                        <Check className="size-3.5" />
                                        Accept
                                      </button>
                                      <button
                                        type="button"
                                        disabled={respondingId === conn.id}
                                        onClick={() => handleRespondConnection(conn.id, 'Declined')}
                                        className="inline-flex items-center gap-1 rounded-full border border-red/40 px-3.5 py-1.5 text-xs font-bold text-red-200 hover:bg-red/15 disabled:opacity-50 cursor-pointer"
                                      >
                                        <X className="size-3.5" />
                                        Decline
                                      </button>
                                    </>
                                  )}
                                </div>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    )}

                    <div>
                      <h3 className="text-xs font-bold uppercase tracking-[.08em] text-grey mb-3">
                        Sent Connection Requests ({sentConnections.length})
                      </h3>
                      {sentConnections.length === 0 ? (
                        <p className="rounded-xl border border-white/[.08] bg-charcoal p-4 text-sm text-grey">
                          You haven&rsquo;t contacted any donors from the directory yet.
                        </p>
                      ) : (
                        <ul className="space-y-3">
                          {sentConnections.map((conn) => (
                            <li
                              key={conn.id}
                              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-charcoal p-4"
                            >
                              <div>
                                <p className="text-sm font-bold">
                                  Donor {conn.donor_id.slice(0, 8)}… · {conn.status}
                                </p>
                                {conn.message && (
                                  <p className="mt-1 text-xs text-white/85">{conn.message}</p>
                                )}
                                <p className="mt-1 text-xs text-grey">
                                  Sent {formatShortDate(conn.created_at)}
                                </p>
                              </div>
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => openChatWith(conn.donor_id)}
                                  className="inline-flex items-center gap-1 rounded-full border border-white/15 px-3 py-1 text-xs font-bold text-white hover:border-red cursor-pointer"
                                >
                                  <MessageCircle className="size-3.5 text-red" />
                                  Chat
                                </button>
                                <span className="rounded-full border border-white/15 px-2.5 py-0.5 text-[11px] font-bold uppercase text-grey">
                                  {conn.status}
                                </span>
                              </div>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                )}
              </section>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
