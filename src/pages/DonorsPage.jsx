import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  ArrowLeft,
  HeartHandshake,
  Loader2,
  MapPin,
  RefreshCw,
  Search,
} from 'lucide-react'
import { CommunityActionModal } from '../components/CommunityModals'
import Navbar from '../components/Navbar'
import Pagination from '../components/Pagination'
import { useAuth } from '../context/auth-context'
import { fetchRequests, fetchVerifiedDonors } from '../lib/api'
import {
  BLOOD_GROUPS,
  KARACHI_AREAS,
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

export default function DonorsPage() {
  const { user, profile, isOnboarded } = useAuth()
  const navigate = useNavigate()

  const [donors, setDonors] = useState([])
  const [myActiveRequests, setMyActiveRequests] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [bloodFilter, setBloodFilter] = useState('')
  const [compatibleOnly, setCompatibleOnly] = useState(false)
  const [areaFilter, setAreaFilter] = useState('')
  const [availableOnly, setAvailableOnly] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [page, setPage] = useState(1)

  const [selectedItem, setSelectedItem] = useState(null)

  const loadDonors = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const useCompatible = Boolean(compatibleOnly && bloodFilter)
      const data = await fetchVerifiedDonors({
        blood_group: bloodFilter || undefined,
        compatible: useCompatible ? 'true' : undefined,
        karachi_area: areaFilter || undefined,
      })
      setDonors(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load verified donors.')
    } finally {
      setLoading(false)
    }
  }, [areaFilter, bloodFilter, compatibleOnly])

  useEffect(() => {
    let active = true
    const useCompatible = Boolean(compatibleOnly && bloodFilter)
    fetchVerifiedDonors({
      blood_group: bloodFilter || undefined,
      compatible: useCompatible ? 'true' : undefined,
      karachi_area: areaFilter || undefined,
    })
      .then((data) => {
        if (active) {
          setDonors(data)
          setError('')
        }
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to load verified donors.')
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [areaFilter, bloodFilter, compatibleOnly])

  useEffect(() => {
    if (!profile?.id) return
    let active = true
    fetchRequests({ status: 'Active' })
      .then((list) => {
        if (active) {
          setMyActiveRequests(list.filter((r) => r.user_id === profile.id))
        }
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [profile])

  const q = searchQuery.trim().toLowerCase()
  const filteredDonors = donors.filter((d) => {
    if (availableOnly && d.on_cooldown) return false
    if (!q) return true
    return [d.full_name, d.karachi_area, d.hospital_nearby, d.blood_group]
      .filter(Boolean)
      .some((v) => v.toLowerCase().includes(q))
  })

  const totalPages = Math.max(1, Math.ceil(filteredDonors.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const paginatedDonors = filteredDonors.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  )

  function handleContactDonor(donorItem) {
    if (!user) {
      navigate('/login', { state: { from: { pathname: '/donors' } } })
      return
    }
    if (!isOnboarded) {
      navigate('/onboarding')
      return
    }
    setSelectedItem({ kind: 'donor', item: donorItem })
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
              to="/requests"
              className="text-xs font-bold uppercase tracking-[.08em] text-red hover:underline"
            >
              View all blood requests &rarr;
            </Link>
          </div>

          <div className="mb-8 flex flex-wrap items-end justify-between gap-6">
            <div>
              <div className="inline-flex items-center gap-2 text-red text-xs font-bold uppercase tracking-[.08em]">
                <HeartHandshake className="size-4" />
                Verified Karachi Donors
              </div>
              <h1 className="mt-2 font-display text-3xl sm:text-4xl leading-tight">
                All verified donors
              </h1>
              <p className="mt-2 max-w-xl text-sm text-grey">
                Browse admin-verified donors across Karachi with real-time 90-day recovery cooldown tracking and compatible blood-group matching.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={loadDonors}
                disabled={loading}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-card px-4 py-2.5 text-xs font-bold text-white transition hover:border-red disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw className={`size-3.5 ${loading ? 'animate-spin' : ''}`} />
                Refresh
              </button>
              {profile?.role !== 'donor' && profile?.role !== 'admin' && (
                <Link
                  to={user ? (isOnboarded ? '/donor/apply' : '/onboarding') : '/register'}
                  className="inline-flex items-center gap-1.5 rounded-full bg-red px-5 py-2.5 text-xs font-bold text-white shadow-[0_0_0_1px_rgba(229,9,47,.35),0_0_24px_rgba(229,9,47,.16)] transition hover:bg-red-dark"
                >
                  Become a donor
                </Link>
              )}
            </div>
          </div>

          <section className="rounded-2xl border border-white/15 bg-card p-5 sm:p-6">
            <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-grey" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value)
                    setPage(1)
                  }}
                  placeholder="Search donor name, area, hospital…"
                  className="w-full rounded-xl border border-white/15 bg-charcoal pl-10 pr-4 py-2.5 text-sm text-white placeholder:text-grey/60 focus:border-red focus:outline-none"
                />
              </div>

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

              <select
                aria-label="Filter by Karachi area"
                value={areaFilter}
                onChange={(e) => {
                  setAreaFilter(e.target.value)
                  setPage(1)
                }}
                className="rounded-xl border border-white/15 bg-charcoal px-3.5 py-2.5 text-sm font-bold text-white focus:border-red focus:outline-none"
              >
                <option value="">All Karachi areas</option>
                {KARACHI_AREAS.map((area) => (
                  <option key={area} value={area}>
                    {area}
                  </option>
                ))}
              </select>

              <div className="flex flex-wrap items-center gap-3 rounded-xl border border-white/15 bg-charcoal px-3.5 py-2 text-xs font-bold">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={availableOnly}
                    onChange={(e) => {
                      setAvailableOnly(e.target.checked)
                      setPage(1)
                    }}
                    className="size-3.5 accent-red"
                  />
                  <span>Eligible only</span>
                </label>

                {bloodFilter && (
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={compatibleOnly}
                      onChange={(e) => {
                        setCompatibleOnly(e.target.checked)
                        setPage(1)
                      }}
                      className="size-3.5 accent-red"
                    />
                    <span>Compatible</span>
                  </label>
                )}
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
                  onClick={loadDonors}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/20 px-4 py-1.5 text-xs font-bold hover:border-red cursor-pointer"
                >
                  <RefreshCw className="size-3.5" />
                  Retry
                </button>
              </div>
            ) : loading ? (
              <div className="flex items-center justify-center gap-2 py-14 text-sm text-grey">
                <Loader2 className="size-4 animate-spin text-red" />
                Loading verified donors…
              </div>
            ) : paginatedDonors.length === 0 ? (
              <div className="rounded-xl border border-white/[.08] bg-charcoal p-8 text-center space-y-2">
                <p className="text-sm font-bold">No verified donors match these filters</p>
                <p className="text-xs text-grey">
                  Try clearing filters or toggling compatibility off to see all verified donors.
                </p>
              </div>
            ) : (
              <>
                <ul className="divide-y divide-white/[.08]">
                  {paginatedDonors.map((d) => {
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
                        className="grid grid-cols-[52px_1fr] sm:grid-cols-[52px_1fr_auto] items-center gap-4 py-4 first:pt-0 last:pb-0"
                      >
                        <div className="grid size-[52px] place-items-center rounded-xl border border-red/35 bg-charcoal font-display text-base leading-none text-red">
                          {formatBloodGroup(d.blood_group)}
                        </div>

                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <b className="truncate leading-6">{d.full_name}</b>
                            {ok ? (
                              <span className="inline-flex h-[22px] items-center gap-1.5 rounded-full border border-red/35 bg-red/[.16] px-2.5 text-[11px] font-bold uppercase tracking-[.08em] text-white">
                                <i className="size-1.5 rounded-full bg-red" />
                                Available
                              </span>
                            ) : (
                              <span className="inline-flex h-[22px] items-center rounded-full border border-white/15 px-2.5 text-[11px] font-bold uppercase tracking-[.08em] text-grey">
                                Cooldown
                              </span>
                            )}
                          </div>

                          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-grey">
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="size-3.5 text-red" />
                              {d.karachi_area}
                              {d.hospital_nearby ? ` · ${d.hospital_nearby}` : ''}
                            </span>
                            <span>{lastLabel}</span>
                          </div>

                          <div className="mt-2 flex items-center gap-2 text-xs text-grey">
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
                            onClick={() => handleContactDonor(d)}
                            className="inline-flex w-full sm:w-auto items-center justify-center rounded-full border border-white/15 px-4 py-2 text-sm font-bold leading-5 whitespace-nowrap transition hover:border-red cursor-pointer"
                          >
                            Contact
                          </button>
                        </div>
                      </li>
                    )
                  })}
                </ul>

                <Pagination
                  page={safePage}
                  pageSize={PAGE_SIZE}
                  totalItems={filteredDonors.length}
                  onPageChange={setPage}
                />
              </>
            )}
          </section>
        </div>
      </div>

      <CommunityActionModal
        selectedItem={selectedItem}
        myActiveRequests={myActiveRequests}
        onClose={() => setSelectedItem(null)}
      />
    </div>
  )
}
