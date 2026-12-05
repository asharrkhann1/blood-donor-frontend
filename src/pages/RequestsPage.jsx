import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  ArrowLeft,
  Clock,
  Hospital,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Siren,
} from 'lucide-react'
import { CommunityActionModal } from '../components/CommunityModals'
import Navbar from '../components/Navbar'
import Pagination from '../components/Pagination'
import { useAuth } from '../context/auth-context'
import { fetchRequests } from '../lib/api'
import {
  BLOOD_GROUPS,
  KARACHI_AREAS,
  canUserDonate,
  formatBloodGroup,
} from '../lib/constants'

const PAGE_SIZE = 8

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

function formatExpiry(iso) {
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

export default function RequestsPage() {
  const { user, profile, isOnboarded } = useAuth()
  const navigate = useNavigate()

  const [requests, setRequests] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [statusFilter, setStatusFilter] = useState('Active')
  const [bloodFilter, setBloodFilter] = useState('')
  const [urgencyFilter, setUrgencyFilter] = useState('')
  const [areaFilter, setAreaFilter] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [page, setPage] = useState(1)

  const [selectedItem, setSelectedItem] = useState(null)

  const loadRequests = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await fetchRequests({
        status: statusFilter,
        blood_group: bloodFilter || undefined,
        urgency: urgencyFilter || undefined,
        karachi_area: areaFilter || undefined,
      })
      setRequests(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load blood requests.')
    } finally {
      setLoading(false)
    }
  }, [areaFilter, bloodFilter, statusFilter, urgencyFilter])

  useEffect(() => {
    let active = true
    fetchRequests({
      status: statusFilter,
      blood_group: bloodFilter || undefined,
      urgency: urgencyFilter || undefined,
      karachi_area: areaFilter || undefined,
    })
      .then((data) => {
        if (active) {
          setRequests(data)
          setError('')
        }
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to load blood requests.')
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [areaFilter, bloodFilter, statusFilter, urgencyFilter])

  const q = searchQuery.trim().toLowerCase()
  const filteredRequests = requests.filter((r) => {
    if (!q) return true
    return [r.patient_name, r.hospital, r.karachi_area, r.blood_group, r.notes]
      .filter(Boolean)
      .some((v) => v.toLowerCase().includes(q))
  })

  const totalPages = Math.max(1, Math.ceil(filteredRequests.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const paginatedRequests = filteredRequests.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  )

  function handleOpenRequest(reqItem) {
    if (!user) {
      navigate('/login', { state: { from: { pathname: '/requests' } } })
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

  return (
    <div className="min-h-screen bg-black text-white">
      <div className="max-w-[1200px] mx-auto px-6 pb-16">
        <Navbar />

        <div className="py-8 lg:py-12">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
            <Link
              to="/"
              className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[.08em] text-grey hover:text-white transition"
            >
              <ArrowLeft className="size-3.5" />
              Back to overview
            </Link>
            <Link
              to="/donors"
              className="text-xs font-bold uppercase tracking-[.08em] text-red hover:underline"
            >
              Browse verified donors &rarr;
            </Link>
          </div>

          <div className="mb-8 flex flex-wrap items-end justify-between gap-6">
            <div>
              <div className="inline-flex items-center gap-2 text-red text-xs font-bold uppercase tracking-[.08em]">
                <Siren className="size-4" />
                Karachi Blood Requests Directory
              </div>
              <h1 className="mt-2 font-display text-3xl sm:text-4xl leading-tight">
                All blood requests
              </h1>
              <p className="mt-2 max-w-xl text-sm text-grey">
                View every blood request across Karachi, filter by blood group, area, urgency, or status, and respond directly as a verified donor.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={loadRequests}
                disabled={loading}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-card px-4 py-2.5 text-xs font-bold text-white transition hover:border-red disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw className={`size-3.5 ${loading ? 'animate-spin' : ''}`} />
                Refresh
              </button>
              <Link
                to="/request-blood"
                className="inline-flex items-center gap-1.5 rounded-full bg-red px-5 py-2.5 text-xs font-bold text-white shadow-[0_0_0_1px_rgba(229,9,47,.35),0_0_24px_rgba(229,9,47,.16)] transition hover:bg-red-dark"
              >
                <Plus className="size-3.5" />
                Request blood
              </Link>
            </div>
          </div>

          <section className="rounded-2xl border border-white/15 bg-card p-5 sm:p-6">
            <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <div className="relative lg:col-span-2">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-grey" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value)
                    setPage(1)
                  }}
                  placeholder="Search patient, hospital, area…"
                  className="w-full rounded-xl border border-white/15 bg-charcoal pl-10 pr-4 py-2.5 text-sm text-white placeholder:text-grey/60 focus:border-red focus:outline-none"
                />
              </div>

              <select
                aria-label="Filter by status"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value)
                  setPage(1)
                }}
                className="rounded-xl border border-white/15 bg-charcoal px-3.5 py-2.5 text-sm font-bold text-white focus:border-red focus:outline-none"
              >
                <option value="Active">Active requests</option>
                <option value="Fulfilled">Fulfilled requests</option>
                <option value="Expired">Expired requests</option>
              </select>

              <select
                aria-label="Filter by blood group"
                value={bloodFilter}
                onChange={(e) => {
                  setBloodFilter(e.target.value)
                  setPage(1)
                }}
                className="rounded-xl border border-white/15 bg-charcoal px-3.5 py-2.5 text-sm font-bold text-white focus:border-red focus:outline-none"
              >
                <option value="">All blood groups</option>
                {BLOOD_GROUPS.map((bg) => (
                  <option key={bg} value={bg}>
                    {formatBloodGroup(bg)}
                  </option>
                ))}
              </select>

              <div className="grid grid-cols-2 gap-2">
                <select
                  aria-label="Filter by urgency"
                  value={urgencyFilter}
                  onChange={(e) => {
                    setUrgencyFilter(e.target.value)
                    setPage(1)
                  }}
                  className="rounded-xl border border-white/15 bg-charcoal px-3 py-2.5 text-xs font-bold text-white focus:border-red focus:outline-none"
                >
                  <option value="">All urgency</option>
                  <option value="Critical">Critical</option>
                  <option value="Urgent">Urgent</option>
                </select>

                <select
                  aria-label="Filter by Karachi area"
                  value={areaFilter}
                  onChange={(e) => {
                    setAreaFilter(e.target.value)
                    setPage(1)
                  }}
                  className="rounded-xl border border-white/15 bg-charcoal px-3 py-2.5 text-xs font-bold text-white focus:border-red focus:outline-none"
                >
                  <option value="">All areas</option>
                  {KARACHI_AREAS.map((area) => (
                    <option key={area} value={area}>
                      {area}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {error ? (
              <div className="rounded-xl border border-red/40 bg-red/15 p-5 text-sm space-y-3">
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="size-4 shrink-0 text-red mt-0.5" />
                  <span>{error}</span>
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
            ) : loading ? (
              <div className="flex items-center justify-center gap-2 py-14 text-sm text-grey">
                <Loader2 className="size-4 animate-spin text-red" />
                Loading blood requests…
              </div>
            ) : paginatedRequests.length === 0 ? (
              <div className="rounded-xl border border-white/[.08] bg-charcoal p-8 text-center space-y-3">
                <p className="text-sm font-bold">No blood requests match these filters</p>
                <p className="text-xs text-grey">
                  Try clearing filters or post a new blood request right now.
                </p>
                <Link
                  to="/request-blood"
                  className="inline-flex items-center gap-1.5 rounded-full bg-red px-5 py-2 text-xs font-bold text-white hover:bg-red-dark"
                >
                  <Plus className="size-3.5" />
                  Request blood
                </Link>
              </div>
            ) : (
              <>
                <ul className="divide-y divide-white/[.08]">
                  {paginatedRequests.map((r) => {
                    const isCritical = r.urgency === 'Critical'
                    const isMine = profile?.id && r.user_id === profile.id
                    return (
                      <li
                        key={r.id}
                        className="grid grid-cols-[52px_1fr] sm:grid-cols-[52px_1fr_auto] items-center gap-4 py-4 first:pt-0 last:pb-0"
                      >
                        <div
                          className={`grid size-[52px] place-items-center rounded-xl border font-display text-base leading-none ${
                            isCritical
                              ? 'border-red bg-red shadow-[0_0_24px_rgba(229,9,47,.35)]'
                              : 'border-white/15 bg-charcoal'
                          }`}
                        >
                          {formatBloodGroup(r.blood_group)}
                        </div>

                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <b className="truncate leading-6">{r.patient_name}</b>
                            {isCritical ? (
                              <span className="inline-flex h-[22px] items-center gap-1.5 rounded-full bg-red px-2.5 text-[11px] font-bold uppercase tracking-[.08em]">
                                <i className="size-1.5 rounded-full bg-current animate-blink" />
                                Critical
                              </span>
                            ) : (
                              <span className="inline-flex h-[22px] items-center rounded-full border border-white/15 px-2.5 text-[11px] font-bold uppercase tracking-[.08em] text-grey">
                                Urgent
                              </span>
                            )}
                            <span className="inline-flex h-[22px] items-center rounded-full border border-white/15 px-2.5 text-[11px] font-bold uppercase tracking-[.08em] text-grey">
                              {r.status}
                            </span>
                            {isMine && (
                              <span className="inline-flex h-[22px] items-center rounded-full border border-emerald-500/40 bg-emerald-950 px-2.5 text-[11px] font-bold uppercase tracking-[.08em] text-emerald-200">
                                Yours
                              </span>
                            )}
                          </div>

                          <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-grey">
                            <span className="inline-flex items-center gap-1">
                              <Hospital className="size-3.5 text-red" />
                              {r.hospital} · {r.karachi_area}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Clock className="size-3.5 text-red" />
                              Posted {timeAgo(r.created_at)} · Expires {formatExpiry(r.expires_at)}
                            </span>
                          </div>

                          <div className="mt-2 flex items-center gap-2 text-xs text-grey">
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
                            onClick={() => handleOpenRequest(r)}
                            className="inline-flex w-full sm:w-auto items-center justify-center rounded-full border border-transparent bg-red px-4 py-2 text-sm font-bold leading-5 whitespace-nowrap shadow-[0_0_0_1px_rgba(229,9,47,.35),0_0_24px_rgba(229,9,47,.16)] transition hover:bg-red-dark cursor-pointer"
                          >
                            {isMine ? 'Manage' : r.status === 'Active' ? 'I can donate' : 'View details'}
                          </button>
                        </div>
                      </li>
                    )
                  })}
                </ul>

                <Pagination
                  page={safePage}
                  pageSize={PAGE_SIZE}
                  totalItems={filteredRequests.length}
                  onPageChange={setPage}
                />
              </>
            )}
          </section>
        </div>
      </div>

      <CommunityActionModal
        selectedItem={selectedItem}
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
