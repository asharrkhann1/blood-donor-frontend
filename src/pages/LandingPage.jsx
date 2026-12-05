import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  ArrowRight,
  HeartHandshake,
  Loader2,
  MessageCircle,
  Plus,
  RefreshCw,
  Siren,
} from 'lucide-react'
import BridgeSvg from '../components/BridgeSvg'
import { CommunityActionModal } from '../components/CommunityModals'
import Navbar from '../components/Navbar'
import { useAuth } from '../context/auth-context'
import {
  fetchRequests,
  fetchVerifiedDonors,
} from '../lib/api'
import {
  canUserDonate,
  formatBloodGroup,
} from '../lib/constants'

function timeAgo(iso) {
  if (!iso) return 'Recently'
  const diffMs = Math.max(0, Date.now() - new Date(iso).getTime())
  const mins = Math.floor(diffMs / 60000)
  if (mins < 60) return `${Math.max(1, mins)} min ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs} hr${hrs > 1 ? 's' : ''} ago`
  const days = Math.floor(hrs / 24)
  return `${days} day${days > 1 ? 's' : ''} ago`
}

function Badge({ cls, label, blink }) {
  return (
    <span
      className={`inline-flex h-[22px] shrink-0 items-center gap-1.5 rounded-full px-2.5 text-[11px] font-bold uppercase leading-none tracking-[.08em] whitespace-nowrap ${cls}`}
    >
      <i
        className={`size-1.5 rounded-full bg-current ${blink ? 'animate-blink motion-reduce:animate-none' : ''}`}
      />
      {label}
    </span>
  )
}

export default function LandingPage() {
  const { user, profile, isOnboarded } = useAuth()
  const navigate = useNavigate()

  const [requests, setRequests] = useState([])
  const [donors, setDonors] = useState([])
  const [loadingRequests, setLoadingRequests] = useState(true)
  const [loadingDonors, setLoadingDonors] = useState(true)
  const [requestsError, setRequestsError] = useState('')
  const [donorsError, setDonorsError] = useState('')
  const [selectedItem, setSelectedItem] = useState(null)

  const loadRequests = useCallback(async () => {
    setLoadingRequests(true)
    setRequestsError('')
    try {
      const data = await fetchRequests({ status: 'Active' })
      setRequests(data)
    } catch (err) {
      setRequestsError(err instanceof Error ? err.message : 'Unable to load blood requests.')
    } finally {
      setLoadingRequests(false)
    }
  }, [])

  const loadDonors = useCallback(async () => {
    setLoadingDonors(true)
    setDonorsError('')
    try {
      const data = await fetchVerifiedDonors()
      setDonors(data)
    } catch (err) {
      setDonorsError(err instanceof Error ? err.message : 'Unable to load verified donors.')
    } finally {
      setLoadingDonors(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    fetchRequests({ status: 'Active' })
      .then((data) => {
        if (active) {
          setRequests(data)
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
  }, [])

  useEffect(() => {
    let active = true
    fetchVerifiedDonors()
      .then((data) => {
        if (active) {
          setDonors(data)
          setDonorsError('')
        }
      })
      .catch((err) => {
        if (active) {
          setDonorsError(err instanceof Error ? err.message : 'Unable to load verified donors.')
        }
      })
      .finally(() => {
        if (active) setLoadingDonors(false)
      })
    return () => {
      active = false
    }
  }, [])

  function openRequestModal(reqItem) {
    if (!user) {
      navigate('/login', { state: { from: { pathname: '/' } } })
      return
    }
    if (!isOnboarded) {
      navigate('/onboarding')
      return
    }

    const isOwner = profile?.id === reqItem.user_id
    const isAdmin = profile?.role === 'admin'
    const eligibility = canUserDonate(profile)

    if (!isOwner && !isAdmin && !eligibility.allowed) {
      setSelectedItem({
        kind: 'blocked',
        item: reqItem,
        reason: eligibility.reason,
      })
      return
    }

    setSelectedItem({ kind: 'request', item: reqItem })
  }

  function openDonorModal(donorItem) {
    if (!user) {
      navigate('/login', { state: { from: { pathname: '/' } } })
      return
    }
    if (!isOnboarded) {
      navigate('/onboarding')
      return
    }

    setSelectedItem({ kind: 'donor', item: donorItem })
  }

  const bottomCtaTo = !user
    ? '/register'
    : profile?.role === 'admin'
      ? '/admin'
      : !isOnboarded
        ? '/onboarding'
        : profile?.role === 'donor'
          ? '/request-blood'
          : '/donor/apply'

  const bottomCtaLabel = !user
    ? 'Become a donor'
    : profile?.role === 'admin'
      ? 'Open admin dashboard'
      : !isOnboarded
        ? 'Complete onboarding'
        : profile?.role === 'donor'
          ? 'Request blood'
          : 'Become a donor'

  const recentRequests = requests.slice(0, 5)
  const recentDonors = donors.slice(0, 5)
  const myActiveRequests = requests.filter((r) => profile?.id && r.user_id === profile.id)

  return (
    <div className="bg-black text-white min-h-screen">
      <div className="max-w-[1200px] mx-auto px-6">
        <Navbar />

        <header id="top" className="grid items-end gap-12 pt-12 pb-8 lg:pt-16 lg:grid-cols-[1.3fr_1fr]">
          <h1 className="font-display text-[clamp(52px,9vw,112px)] leading-[.95] tracking-[-.02em]">
            Save a{' '}
            <em className="not-italic relative inline-block text-red after:absolute after:inset-x-[2%] after:-bottom-[.05em] after:h-[.07em] after:rounded-full after:bg-red after:opacity-40 after:content-['']">
              life
            </em>{' '}
            today
          </h1>
          <div>
            <p className="mb-6 max-w-[400px] text-lg leading-7 text-grey">
              Connect with verified blood donors across Karachi in minutes, when every minute matters.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link
                to="/request-blood"
                className="inline-flex items-center gap-2 rounded-full border border-transparent bg-red px-6 py-4 font-bold leading-5 shadow-[0_0_0_1px_rgba(229,9,47,.35),0_0_24px_rgba(229,9,47,.16)] transition hover:bg-red-dark"
              >
                <Plus className="size-4" />
                Request blood
              </Link>
              <Link
                to="/donors"
                className="inline-flex items-center rounded-full border border-white/15 px-6 py-4 font-bold leading-5 transition hover:border-red"
              >
                Browse donors
              </Link>
            </div>
            <div className="mt-6 flex items-center gap-2 text-sm text-grey">
              <span className="size-2 rounded-full bg-red animate-blink motion-reduce:animate-none" />
              <span>
                <b className="text-white">
                  {loadingRequests
                    ? 'Loading open requests'
                    : `${requests.length} open request${requests.length === 1 ? '' : 's'}`}
                </b>{' '}
                in Karachi right now
              </span>
            </div>
          </div>
        </header>

        <BridgeSvg />

        {/* Instructions section */}
        <section aria-labelledby="how-title" className="mb-16">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[.08em] text-red">How it works</p>
              <h2 id="how-title" className="mt-1 font-display text-2xl sm:text-3xl">
                Requests &amp; donors work in separate spaces
              </h2>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                to="/requests"
                className="inline-flex items-center gap-1.5 rounded-full border border-white/15 px-4 py-2 text-xs font-bold transition hover:border-red"
              >
                All requests
                <ArrowRight className="size-3.5" />
              </Link>
              <Link
                to="/donors"
                className="inline-flex items-center gap-1.5 rounded-full border border-white/15 px-4 py-2 text-xs font-bold transition hover:border-red"
              >
                All donors
                <ArrowRight className="size-3.5" />
              </Link>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <div className="rounded-2xl border border-white/15 bg-card p-6 space-y-2.5">
              <div className="inline-flex size-10 items-center justify-center rounded-xl bg-red/15 text-red">
                <Siren className="size-5" />
              </div>
              <h3 className="font-display text-lg">1. Post &amp; track blood requests</h3>
              <p className="text-sm leading-relaxed text-grey">
                Sign in and submit patient, hospital, and unit details on{' '}
                <Link to="/request-blood" className="text-white font-bold hover:text-red">
                  Request blood
                </Link>
                . Requests stay active for 48 hours and can be explored in full with filters on the{' '}
                <Link to="/requests" className="text-white font-bold hover:text-red">
                  Requests page
                </Link>
                .
              </p>
            </div>

            <div className="rounded-2xl border border-white/15 bg-card p-6 space-y-2.5">
              <div className="inline-flex size-10 items-center justify-center rounded-xl bg-red/15 text-red">
                <HeartHandshake className="size-5" />
              </div>
              <h3 className="font-display text-lg">2. Verified donors only</h3>
              <p className="text-sm leading-relaxed text-grey">
                Every donor is admin-verified before listing on the{' '}
                <Link to="/donors" className="text-white font-bold hover:text-red">
                  Donors directory
                </Link>
                , with blood-group compatibility matching and automatic 90-day donation cooldown tracking.
              </p>
            </div>

            <div className="rounded-2xl border border-white/15 bg-card p-6 space-y-2.5">
              <div className="inline-flex size-10 items-center justify-center rounded-xl bg-red/15 text-red">
                <MessageCircle className="size-5" />
              </div>
              <h3 className="font-display text-lg">3. Connect &amp; chat live</h3>
              <p className="text-sm leading-relaxed text-grey">
                Verified donors can click <strong className="text-white">I can donate</strong> on any open request, or recipients can click <strong className="text-white">Contact</strong> on a donor to connect and message in real time.
              </p>
            </div>
          </div>
        </section>

        <section id="community" aria-labelledby="ct">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-6">
            <h2 id="ct" className="font-display text-[clamp(32px,4.5vw,40px)] leading-[1.15]">
              Recent activity.
              <br />
              Right now.
            </h2>
            <p className="max-w-[380px] text-sm leading-[22px] text-grey">
              Showing the 5 most recent open requests and verified donors. Open each dedicated directory for full search, filters, and pagination.
            </p>
          </div>

          <div className="grid items-start gap-12 lg:grid-cols-2 lg:gap-6">
            <div>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b-2 border-red pb-4">
                <div>
                  <h3 className="font-display text-xl leading-7">Recent Requests</h3>
                  <p className="text-xs text-grey">Latest 5 open requests</p>
                </div>
                <Link
                  to="/requests"
                  className="inline-flex items-center gap-1 rounded-full border border-white/15 px-3.5 py-1.5 text-xs font-bold text-white transition hover:border-red"
                >
                  View all ({requests.length})
                  <ArrowRight className="size-3.5" />
                </Link>
              </div>

              {requestsError ? (
                <div className="rounded-xl border border-red/40 bg-red/15 p-5 text-sm space-y-3">
                  <div className="flex items-start gap-2.5">
                    <AlertCircle className="size-4 shrink-0 text-red mt-0.5" />
                    <span>{requestsError}</span>
                  </div>
                  <button
                    type="button"
                    onClick={loadRequests}
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/20 px-4 py-1.5 text-xs font-bold hover:border-red cursor-pointer"
                  >
                    <RefreshCw className="size-3.5" />
                    Retry
                  </button>
                </div>
              ) : loadingRequests ? (
                <div className="flex items-center justify-center gap-2 py-12 text-sm text-grey">
                  <Loader2 className="size-4 animate-spin text-red" />
                  Loading open blood requests…
                </div>
              ) : recentRequests.length === 0 ? (
                <div className="rounded-xl border border-white/10 bg-card p-6 text-center space-y-3">
                  <p className="text-sm font-bold">No active blood requests right now</p>
                  <p className="text-xs text-grey">
                    Need blood urgently? Publish a request and notify verified donors nearby.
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
                <ul>
                  {recentRequests.map((r) => {
                    const isCritical = r.urgency === 'Critical'
                    const isMine = profile?.id && r.user_id === profile.id
                    return (
                      <li
                        key={r.id}
                        className="grid grid-cols-[52px_1fr] sm:grid-cols-[52px_1fr_auto] items-center gap-4 border-b border-white/[.08] py-4 last:border-b-0"
                      >
                        <div
                          className={`grid size-[52px] place-items-center rounded-xl border font-display text-base leading-none ${
                            isCritical
                              ? 'border-red bg-red shadow-[0_0_24px_rgba(229,9,47,.35)]'
                              : 'border-white/15 bg-card'
                          }`}
                        >
                          {formatBloodGroup(r.blood_group)}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <b className="truncate leading-6">{r.patient_name}</b>
                            {isCritical ? (
                              <Badge cls="bg-red" label="Critical" blink />
                            ) : (
                              <Badge cls="border border-white/15 text-grey" label="Urgent" />
                            )}
                            {isMine && (
                              <Badge
                                cls="border border-emerald-500/40 bg-emerald-950 text-emerald-200"
                                label="Yours"
                              />
                            )}
                          </div>
                          <div className="text-sm leading-[22px] text-grey truncate">
                            {r.hospital} · {r.karachi_area} · {timeAgo(r.created_at)}
                          </div>
                          <div className="mt-2 flex items-center gap-2 text-xs leading-4 text-grey">
                            <span className="flex gap-1.5" aria-hidden="true">
                              {Array.from({ length: Math.min(10, r.units_needed || 1) }).map((_, i) => (
                                <span
                                  key={i}
                                  className="size-[9px] -rotate-45 rounded-[0_50%_50%_50%] border border-red/70"
                                />
                              ))}
                            </span>
                            {r.units_needed} unit{r.units_needed > 1 ? 's' : ''} needed
                          </div>
                        </div>
                        <div className="col-span-2 sm:col-span-1">
                          <button
                            type="button"
                            onClick={() => openRequestModal(r)}
                            className="inline-flex w-full sm:w-auto items-center justify-center rounded-full border border-transparent bg-red px-4 py-2 text-sm font-bold leading-5 whitespace-nowrap shadow-[0_0_0_1px_rgba(229,9,47,.35),0_0_24px_rgba(229,9,47,.16)] transition hover:bg-red-dark cursor-pointer"
                          >
                            {isMine ? 'Manage' : 'I can donate'}
                          </button>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>

            <div>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b-2 border-white/15 pb-4">
                <div>
                  <h3 className="font-display text-xl leading-7">Verified Donors</h3>
                  <p className="text-xs text-grey">Latest 5 verified donors</p>
                </div>
                <Link
                  to="/donors"
                  className="inline-flex items-center gap-1 rounded-full border border-white/15 px-3.5 py-1.5 text-xs font-bold text-white transition hover:border-red"
                >
                  View all ({donors.length})
                  <ArrowRight className="size-3.5" />
                </Link>
              </div>

              {donorsError ? (
                <div className="rounded-xl border border-red/40 bg-red/15 p-5 text-sm space-y-3">
                  <div className="flex items-start gap-2.5">
                    <AlertCircle className="size-4 shrink-0 text-red mt-0.5" />
                    <span>{donorsError}</span>
                  </div>
                  <button
                    type="button"
                    onClick={loadDonors}
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/20 px-4 py-1.5 text-xs font-bold hover:border-red cursor-pointer"
                  >
                    <RefreshCw className="size-3.5" />
                    Retry
                  </button>
                </div>
              ) : loadingDonors ? (
                <div className="flex items-center justify-center gap-2 py-12 text-sm text-grey">
                  <Loader2 className="size-4 animate-spin text-red" />
                  Loading verified donors…
                </div>
              ) : recentDonors.length === 0 ? (
                <div className="rounded-xl border border-white/10 bg-card p-6 text-center space-y-2">
                  <p className="text-sm font-bold">No verified donors listed yet</p>
                  <p className="text-xs text-grey">
                    Approved donors appear here once verified by an admin.
                  </p>
                </div>
              ) : (
                <ul>
                  {recentDonors.map((d) => {
                    const ok = !d.on_cooldown
                    const daysLeft = d.cooldown_days_remaining ?? 0
                    const daysSince = Math.max(0, 90 - daysLeft)
                    const w = ok ? 100 : Math.min(100, (daysSince / 90) * 100)
                    const lastLabel = d.last_donation_date
                      ? `Donated ${timeAgo(d.last_donation_date)}`
                      : 'First-time ready'

                    return (
                      <li
                        key={d.id}
                        className="grid grid-cols-[52px_1fr] sm:grid-cols-[52px_1fr_auto] items-center gap-4 border-b border-white/[.08] py-4 last:border-b-0"
                      >
                        <div className="grid size-[52px] place-items-center rounded-xl border border-red/35 bg-card font-display text-base leading-none text-red">
                          {formatBloodGroup(d.blood_group)}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <b className="truncate leading-6">{d.full_name}</b>
                            {ok ? (
                              <Badge
                                cls="border border-red/35 bg-red/[.16] text-white [&>i]:bg-red"
                                label="Available"
                              />
                            ) : (
                              <Badge cls="border border-white/15 text-grey" label="Cooldown" />
                            )}
                          </div>
                          <div className="text-sm leading-[22px] text-grey truncate">
                            {d.karachi_area} · {lastLabel}
                          </div>
                          <div className="mt-2 flex items-center gap-2 text-xs leading-4 text-grey">
                            <span
                              className="h-1 w-[88px] overflow-hidden rounded-full bg-white/[.08]"
                              aria-hidden="true"
                            >
                              <i className="block h-full bg-red" style={{ width: `${w}%` }} />
                            </span>
                            {ok ? 'Eligible to donate' : `Eligible in ${daysLeft} days`}
                          </div>
                        </div>
                        <div className="col-span-2 sm:col-span-1">
                          <button
                            type="button"
                            onClick={() => openDonorModal(d)}
                            className="inline-flex w-full sm:w-auto items-center justify-center rounded-full border border-white/15 px-4 py-2 text-sm font-bold leading-5 whitespace-nowrap transition hover:border-red cursor-pointer"
                          >
                            Contact
                          </button>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
          </div>
        </section>

        <div className="mt-20 flex flex-wrap items-center justify-between gap-8 border-t border-white/[.08] py-16">
          <h2 className="font-display text-[clamp(40px,7vw,72px)] leading-none">
            Every drop
            <br />
            <span className="text-red">counts.</span>
          </h2>
          <Link
            to={bottomCtaTo}
            className="inline-flex items-center rounded-full border border-transparent bg-red px-6 py-4 font-bold leading-5 shadow-[0_0_0_1px_rgba(229,9,47,.35),0_0_24px_rgba(229,9,47,.16)] transition hover:bg-red-dark"
          >
            {bottomCtaLabel}
          </Link>
        </div>
      </div>

      <footer className="border-t border-white/[.08] py-6 text-xs leading-4 text-grey">
        <div className="max-w-[1200px] mx-auto px-6 flex flex-wrap justify-between gap-4">
          <span>© 2026 BloodBridge · Karachi, Pakistan</span>
          <span>Live Karachi network</span>
        </div>
      </footer>

      <CommunityActionModal
        selectedItem={selectedItem}
        myActiveRequests={myActiveRequests}
        onClose={() => setSelectedItem(null)}
        onRequestUpdated={(updated) => {
          if (updated?.id) {
            setSelectedItem((prev) =>
              prev?.item?.id === updated.id
                ? { ...prev, item: { ...prev.item, ...updated } }
                : prev
            )
          }
          loadRequests()
        }}
      />
    </div>
  )
}
