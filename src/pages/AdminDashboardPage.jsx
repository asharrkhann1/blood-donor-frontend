import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Check,
  Droplet,
  Loader2,
  Pencil,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/auth-context'
import { verifyDonorByAdmin } from '../lib/api'
import { BLOOD_GROUPS, formatBloodGroup, getCooldownInfo, getRoleMeta } from '../lib/constants'
import { isSupabaseConfigured, supabase } from '../lib/supabase'

const PROFILE_FIELDS =
  'id, auth_user_id, full_name, phone, role, blood_group, karachi_area, hospital_nearby, bio, is_verified, is_available_today, last_donation_date, created_at'

const FILTERS = [
  { id: 'all', label: 'All profiles' },
  { id: 'pending', label: 'Pending donors' },
  { id: 'verified', label: 'Verified donors' },
  { id: 'members', label: 'Normal users' },
  { id: 'admins', label: 'Admins' },
]

function formatDate(value) {
  if (!value) return '-'
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? '-'
    : new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(date)
}

function matchesFilter(profile, filter) {
  if (filter === 'pending') return profile.role === 'donor' && !profile.is_verified
  if (filter === 'verified') return profile.role === 'donor' && profile.is_verified
  if (filter === 'members') return profile.role === 'user'
  if (filter === 'admins') return profile.role === 'admin'
  return true
}

export default function AdminDashboardPage() {
  const { session, profile: adminProfile, logout, refreshProfile } = useAuth()
  const navigate = useNavigate()
  const [profiles, setProfiles] = useState([])
  const [loading, setLoading] = useState(isSupabaseConfigured)
  const [loadError, setLoadError] = useState(
    isSupabaseConfigured
      ? ''
      : 'Supabase is not configured. Add the project URL and anon key to load profiles.'
  )
  const [notice, setNotice] = useState('')
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('all')
  const [bloodFilter, setBloodFilter] = useState('all')
  const [editing, setEditing] = useState(null)
  const [saving, setSaving] = useState(false)
  const [actionId, setActionId] = useState('')
  const [editorError, setEditorError] = useState('')
  const [actionError, setActionError] = useState('')
  const closeButtonRef = useRef(null)
  const editingId = editing?.id

  const fetchProfiles = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) {
      throw new Error('Supabase is not configured. Add the project URL and anon key to load profiles.')
    }

    const { data, error } = await supabase
      .from('profiles')
      .select(PROFILE_FIELDS)
      .order('created_at', { ascending: false })

    if (error) throw error
    return data || []
  }, [])

  const loadProfiles = useCallback(async () => {
    setLoading(true)
    setLoadError('')
    try {
      setProfiles(await fetchProfiles())
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Unable to load profiles.')
    } finally {
      setLoading(false)
    }
  }, [fetchProfiles])

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return

    let active = true
    fetchProfiles()
      .then((data) => {
        if (active) setProfiles(data)
      })
      .catch((error) => {
        if (active) {
          setLoadError(error instanceof Error ? error.message : 'Unable to load profiles.')
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [fetchProfiles])

  useEffect(() => {
    if (!editingId) return

    closeButtonRef.current?.focus()
    function closeOnEscape(event) {
      if (event.key === 'Escape' && !saving) setEditing(null)
    }

    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [editingId, saving])

  const counts = useMemo(
    () => ({
      all: profiles.length,
      pending: profiles.filter((item) => item.role === 'donor' && !item.is_verified).length,
      verified: profiles.filter((item) => item.role === 'donor' && item.is_verified).length,
      members: profiles.filter((item) => item.role === 'user').length,
      admins: profiles.filter((item) => item.role === 'admin').length,
    }),
    [profiles]
  )

  const visibleProfiles = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase()
    return profiles.filter((item) => {
      if (!matchesFilter(item, filter)) return false
      if (bloodFilter !== 'all' && item.blood_group !== bloodFilter) return false
      if (!normalizedQuery) return true
      return [
        item.full_name,
        item.phone,
        item.karachi_area,
        item.hospital_nearby,
        item.blood_group,
        item.role,
      ]
        .filter(Boolean)
        .some((value) => value.toLowerCase().includes(normalizedQuery))
    })
  }, [bloodFilter, filter, profiles, query])

  function openEditor(item) {
    setEditorError('')
    setEditing({
      id: item.id,
      full_name: item.full_name || '',
      phone: item.phone || '',
      karachi_area: item.karachi_area || '',
      hospital_nearby: item.hospital_nearby || '',
      blood_group: item.blood_group || '',
      bio: item.bio || '',
      role: item.role,
      is_verified: Boolean(item.is_verified),
      is_available_today: item.is_available_today ?? true,
      last_donation_date: item.last_donation_date || '',
    })
  }

  async function saveProfile(event) {
    event.preventDefault()
    if (!editing) return

    const fullName = editing.full_name.trim()
    const phone = editing.phone.trim()
    const area = editing.karachi_area.trim()
    if (!fullName || phone.length < 7 || !area) {
      setEditorError('Enter a name, a valid phone number, and a Karachi area.')
      return
    }
    if (editing.role === 'donor' && !editing.blood_group) {
      setEditorError('A blood group is required for donors.')
      return
    }

    const isSelf = editing.id === adminProfile?.id
    if (isSelf && editing.role !== 'admin') {
      const confirmed = window.confirm(
        'You are changing your own role away from Admin. You will lose access to the Admin Dashboard. Continue?'
      )
      if (!confirmed) return
    }

    const nextIsVerified = editing.role === 'donor' ? Boolean(editing.is_verified) : false

    setSaving(true)
    setEditorError('')
    setNotice('')
    try {
      const payload = {
        full_name: fullName,
        phone,
        karachi_area: area,
        hospital_nearby: editing.hospital_nearby.trim() || null,
        blood_group: editing.blood_group || null,
        bio: editing.bio.trim() || null,
        role: editing.role,
        is_verified: nextIsVerified,
        verified_at: nextIsVerified ? new Date().toISOString() : null,
        verified_by: nextIsVerified ? adminProfile.id : null,
        is_available_today: Boolean(editing.is_available_today),
        last_donation_date: editing.last_donation_date || null,
      }

      const { data, error } = await supabase
        .from('profiles')
        .update(payload)
        .eq('id', editing.id)
        .select(PROFILE_FIELDS)
        .single()

      if (error) throw error
      setProfiles((current) => current.map((item) => (item.id === data.id ? data : item)))
      setEditing(null)
      setNotice(`Saved changes for ${data.full_name}.`)
      if (isSelf) {
        await refreshProfile()
      }
    } catch (error) {
      setEditorError(error instanceof Error ? error.message : 'Unable to save this profile.')
    } finally {
      setSaving(false)
    }
  }

  async function setDonorVerification(item, verified) {
    if (item.role !== 'donor') return
    if (verified && !item.blood_group) {
      setActionError(`${item.full_name} needs a blood group before approval.`)
      return
    }

    const confirmation = verified
      ? `Approve ${item.full_name} as a verified donor? Their profile will appear in the public donor directory.`
      : `Revoke ${item.full_name}'s donor approval and remove their profile from the public directory?`
    if (!window.confirm(confirmation)) return

    setActionId(item.id)
    setActionError('')
    setNotice('')
    try {
      let data
      if (verified) {
        const res = await verifyDonorByAdmin(item.id, true, session?.access_token)
        data = res?.donor
      } else {
        const { data: updated, error } = await supabase
          .from('profiles')
          .update({
            is_verified: false,
            verified_at: null,
            verified_by: null,
          })
          .eq('id', item.id)
          .select(PROFILE_FIELDS)
          .single()

        if (error) throw error
        data = updated
      }

      if (data) {
        setProfiles((current) => current.map((profile) => (profile.id === data.id ? data : profile)))
        setEditing((current) =>
          current?.id === data.id ? { ...current, is_verified: data.is_verified } : current
        )
      }
      setNotice(
        verified
          ? `${item.full_name} is now approved as a verified donor.`
          : `${item.full_name}'s donor approval was revoked.`
      )
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Unable to update donor approval.')
    } finally {
      setActionId('')
    }
  }

  async function handleDeleteProfile(item) {
    if (item.id === adminProfile?.id) {
      setActionError('You cannot delete your own active admin profile while signed in.')
      return
    }

    const confirmed = window.confirm(
      `Delete ${item.full_name}'s profile permanently? This removes their profile, requests, and messages.`
    )
    if (!confirmed) return

    setActionId(item.id)
    setActionError('')
    setNotice('')
    try {
      const { error } = await supabase.from('profiles').delete().eq('id', item.id)
      if (error) throw error
      setProfiles((current) => current.filter((p) => p.id !== item.id))
      if (editing?.id === item.id) setEditing(null)
      setNotice(`Deleted ${item.full_name}'s profile.`)
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Unable to delete profile.')
    } finally {
      setActionId('')
    }
  }

  async function handleLogout() {
    try {
      await logout()
      navigate('/')
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Unable to sign out.')
    }
  }

  return (
    <div className="min-h-screen bg-black font-sans text-white">
      <header className="border-b border-white/10">
        <div className="mx-auto flex min-h-16 max-w-[1440px] items-center justify-between gap-5 px-5 sm:px-8">
          <Link to="/" className="flex items-center gap-2.5 font-display text-lg tracking-tight">
            <span className="size-3 rounded-[0_50%_50%_50%] bg-red -rotate-45" aria-hidden="true" />
            BloodBridge
          </Link>
          <div className="flex items-center gap-3 text-sm">
            <span className="hidden rounded-full border border-white/15 bg-card px-3 py-1 text-xs font-bold text-grey sm:inline-flex items-center gap-1.5">
              <ShieldCheck className="size-3.5 text-red" />
              Admin · {adminProfile?.full_name}
            </span>
            <Link
              to="/"
              className="rounded-md border border-white/15 px-3 py-2 text-white/85 transition hover:border-white/35 hover:text-white"
            >
              Public site
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-md border border-white/15 px-3 py-2 text-white/85 transition hover:border-red hover:text-white cursor-pointer"
            >
              Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1440px] px-5 py-7 sm:px-8 sm:py-9">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[.08em] text-red">Admin Workspace</p>
            <h1 className="mt-1 font-display text-2xl sm:text-3xl tracking-tight">
              Users &amp; Profile Management
            </h1>
            <p className="mt-1.5 text-sm text-grey">
              Manage user roles (Admin, Donor, Normal User), verify donor applications, and edit or remove profiles.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-sm text-grey">
              <strong className="text-white">{counts.pending}</strong> pending donor{' '}
              {counts.pending === 1 ? 'review' : 'reviews'}
            </span>
            <button
              type="button"
              onClick={loadProfiles}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-md border border-white/15 bg-card px-3 py-2 text-xs font-bold text-white transition hover:border-red disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`size-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>

        <div className="mb-5 grid grid-cols-2 gap-2 sm:grid-cols-5">
          {FILTERS.map((item) => {
            const selected = filter === item.id
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setFilter(item.id)}
                aria-pressed={selected}
                className={`min-h-[68px] rounded-lg px-3.5 py-2.5 text-left transition cursor-pointer ${
                  selected
                    ? 'bg-[#222] ring-1 ring-red/70'
                    : 'bg-[#111] hover:bg-[#191919]'
                }`}
              >
                <span className="block text-xs text-grey">{item.label}</span>
                <span className="mt-1 block text-lg font-medium tabular-nums">{counts[item.id]}</span>
              </button>
            )
          })}
        </div>

        <section className="overflow-hidden rounded-lg border border-white/10 bg-[#111]" aria-label="Profile directory">
          <div className="flex flex-col gap-3 border-b border-white/10 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <div>
              <h2 className="text-base font-medium">Profiles</h2>
              <p className="mt-0.5 text-xs text-grey">
                {visibleProfiles.length} shown · {profiles.length} total
              </p>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <select
                aria-label="Filter by blood group"
                value={bloodFilter}
                onChange={(e) => setBloodFilter(e.target.value)}
                className="h-10 rounded-md border border-white/15 bg-black px-3 text-sm text-white focus:border-white/40 focus:outline-none"
              >
                <option value="all">All blood groups</option>
                {BLOOD_GROUPS.map((bg) => (
                  <option key={bg} value={bg}>
                    {formatBloodGroup(bg)}
                  </option>
                ))}
              </select>

              <label className="relative block w-full sm:w-64">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-grey" aria-hidden="true" />
                <span className="sr-only">Search profiles</span>
                <input
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search name, phone, area…"
                  className="h-10 w-full rounded-md border border-white/15 bg-black pl-9 pr-3 text-sm text-white placeholder:text-grey focus:border-white/40 focus:outline-none"
                />
              </label>
            </div>
          </div>

          {notice && (
            <p role="status" className="border-b border-white/10 bg-emerald-950/30 px-5 py-3 text-sm text-emerald-300">
              {notice}
            </p>
          )}
          {actionError && (
            <div role="alert" className="flex items-center justify-between gap-4 border-b border-white/10 bg-red-950/40 px-5 py-3 text-sm text-red-200">
              <span>{actionError}</span>
              <button type="button" onClick={() => setActionError('')} aria-label="Dismiss error" className="cursor-pointer">
                <X className="size-4" />
              </button>
            </div>
          )}

          {loading ? (
            <div className="flex min-h-44 items-center justify-center gap-2 text-sm text-grey" role="status">
              <Loader2 className="size-4 animate-spin" />
              Loading profiles…
            </div>
          ) : loadError ? (
            <div className="px-5 py-10 text-center">
              <p role="alert" className="text-sm text-red-200">{loadError}</p>
              <button
                type="button"
                onClick={loadProfiles}
                className="mt-4 rounded-md border border-white/20 px-4 py-2 text-sm hover:border-white/40 cursor-pointer"
              >
                Try again
              </button>
            </div>
          ) : visibleProfiles.length === 0 ? (
            <div className="px-5 py-12 text-center">
              <Users className="mx-auto size-5 text-grey" aria-hidden="true" />
              <p className="mt-3 text-sm text-grey">
                {profiles.length ? 'No profiles match this filter or search.' : 'No member profiles yet.'}
              </p>
            </div>
          ) : (
            <div role="list" aria-label="Member profiles" className="divide-y divide-white/[.08]">
              {visibleProfiles.map((item) => {
                const roleMeta = getRoleMeta(item)
                const cooldown = getCooldownInfo(item.last_donation_date)
                const isSelf = item.id === adminProfile?.id

                return (
                  <div
                    key={item.id}
                    role="listitem"
                    className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3.5 sm:px-5 md:grid-cols-[minmax(170px,1.5fr)_minmax(140px,1.1fr)_85px_165px_125px_auto]"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-sm font-medium">{item.full_name}</p>
                        {isSelf && (
                          <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-bold uppercase text-grey">
                            You
                          </span>
                        )}
                      </div>
                      <p className="mt-1 truncate text-xs text-grey">{item.phone || '-'}</p>
                      <p className="mt-1 truncate text-xs text-grey md:hidden">
                        {item.karachi_area || '-'} · {formatBloodGroup(item.blood_group)} · {roleMeta.label}
                      </p>
                      <p className="mt-1 truncate text-xs text-grey md:hidden">
                        {item.hospital_nearby || '-'} · Joined {formatDate(item.created_at)}
                      </p>
                    </div>

                    <div className="hidden min-w-0 md:block">
                      <p className="truncate text-sm">{item.karachi_area || '-'}</p>
                      <p className="mt-1 truncate text-xs text-grey">{item.hospital_nearby || '-'}</p>
                    </div>

                    <div className="hidden md:block">
                      <span className="inline-flex items-center gap-1.5 text-sm tabular-nums">
                        <Droplet className="size-3.5 text-red" aria-hidden="true" />
                        {formatBloodGroup(item.blood_group)}
                      </span>
                    </div>

                    <div className="hidden md:block">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${
                          roleMeta.isVerifiedDonor
                            ? 'bg-emerald-950 text-emerald-200 border border-emerald-500/30'
                            : roleMeta.isPendingDonor
                              ? 'bg-red-950 text-red-200 border border-red/40'
                              : roleMeta.isAdmin
                                ? 'bg-white/15 text-white border border-white/25'
                                : 'bg-white/[.08] text-grey'
                        }`}
                      >
                        {roleMeta.label}
                      </span>
                      {item.role === 'donor' && (
                        <p className="mt-1 text-[11px] text-grey">
                          {cooldown.onCooldown
                            ? `Cooldown: ${cooldown.daysRemaining}d`
                            : item.is_available_today
                              ? 'Available today'
                              : 'Unavailable'}
                        </p>
                      )}
                    </div>

                    <div className="hidden text-xs text-grey md:block">
                      <p>Joined</p>
                      <p className="text-white/80 mt-0.5">{formatDate(item.created_at)}</p>
                    </div>

                    <div className="flex items-center justify-end gap-2">
                      {item.role === 'donor' && !item.is_verified && (
                        <button
                          type="button"
                          disabled={actionId === item.id}
                          onClick={() => setDonorVerification(item, true)}
                          className="inline-flex h-9 items-center gap-1.5 rounded-md bg-white px-3 text-xs font-medium text-black transition hover:bg-white/85 disabled:opacity-50 cursor-pointer"
                        >
                          {actionId === item.id ? (
                            <Loader2 className="size-3.5 animate-spin" />
                          ) : (
                            <Check className="size-3.5" />
                          )}
                          Approve
                        </button>
                      )}

                      {item.role === 'donor' && item.is_verified && (
                        <button
                          type="button"
                          disabled={actionId === item.id}
                          onClick={() => setDonorVerification(item, false)}
                          className="hidden sm:inline-flex h-9 items-center rounded-md border border-red/40 px-2.5 text-xs text-red-200 transition hover:bg-red/15 disabled:opacity-50 cursor-pointer"
                        >
                          Revoke
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => openEditor(item)}
                        aria-label={`Edit ${item.full_name}'s profile`}
                        className="inline-flex h-9 items-center gap-1.5 rounded-md border border-white/15 px-3 text-xs text-white/85 transition hover:border-white/35 hover:text-white cursor-pointer"
                      >
                        <Pencil className="size-3.5" />
                        <span className="hidden sm:inline">Edit</span>
                      </button>

                      <button
                        type="button"
                        disabled={isSelf || actionId === item.id}
                        onClick={() => handleDeleteProfile(item)}
                        aria-label={`Delete ${item.full_name}'s profile`}
                        title={isSelf ? 'Cannot delete active admin' : 'Delete profile'}
                        className="inline-flex h-9 items-center justify-center rounded-md border border-white/15 px-2.5 text-xs text-grey transition hover:border-red hover:text-red disabled:opacity-30 cursor-pointer"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </section>
      </main>

      {editing && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !saving) setEditing(null)
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-profile-title"
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-lg border border-white/15 bg-[#171717] p-5 sm:p-6"
          >
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <h2 id="edit-profile-title" className="text-lg font-semibold">
                  Manage user profile
                </h2>
                <p className="mt-1 text-sm text-grey">
                  Update account role, donor verification, or contact details.
                </p>
              </div>
              <button
                type="button"
                ref={closeButtonRef}
                onClick={() => setEditing(null)}
                disabled={saving}
                aria-label="Close profile editor"
                className="rounded-md p-1.5 text-grey hover:bg-white/10 hover:text-white disabled:opacity-50 cursor-pointer"
              >
                <X className="size-5" />
              </button>
            </div>

            {editorError && (
              <p role="alert" className="mb-4 rounded-md bg-red-950 px-3 py-2.5 text-sm text-red-200">
                {editorError}
              </p>
            )}

            <form onSubmit={saveProfile} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-sm">
                  Role
                  <select
                    value={editing.role}
                    onChange={(event) => {
                      const nextRole = event.target.value
                      setEditing({
                        ...editing,
                        role: nextRole,
                        is_verified: nextRole === 'donor' ? editing.is_verified : false,
                      })
                    }}
                    className="mt-1.5 h-10 w-full rounded-md border border-white/15 bg-black px-3 text-sm focus:border-white/40 focus:outline-none"
                  >
                    <option value="user">Normal User (cannot donate)</option>
                    <option value="donor">Donor</option>
                    <option value="admin">Admin</option>
                  </select>
                </label>

                <label className="block text-sm">
                  Blood group {editing.role === 'donor' ? '*' : ''}
                  <select
                    required={editing.role === 'donor'}
                    value={editing.blood_group}
                    onChange={(event) => setEditing({ ...editing, blood_group: event.target.value })}
                    className="mt-1.5 h-10 w-full rounded-md border border-white/15 bg-black px-3 text-sm focus:border-white/40 focus:outline-none"
                  >
                    <option value="">Not provided</option>
                    {BLOOD_GROUPS.map((group) => (
                      <option key={group} value={group}>
                        {formatBloodGroup(group)}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {editing.role === 'donor' && (
                <div className="grid gap-3 rounded-md border border-white/10 bg-black/50 p-3.5 sm:grid-cols-2">
                  <label className="flex items-center gap-2.5 text-sm cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editing.is_verified}
                      onChange={(e) => setEditing({ ...editing, is_verified: e.target.checked })}
                      className="size-4 accent-red"
                    />
                    <span>Admin-verified donor</span>
                  </label>
                  <label className="flex items-center gap-2.5 text-sm cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editing.is_available_today}
                      onChange={(e) =>
                        setEditing({ ...editing, is_available_today: e.target.checked })
                      }
                      className="size-4 accent-red"
                    />
                    <span>Available today</span>
                  </label>
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-sm">
                  Full name
                  <input
                    required
                    value={editing.full_name}
                    onChange={(event) => setEditing({ ...editing, full_name: event.target.value })}
                    className="mt-1.5 h-10 w-full rounded-md border border-white/15 bg-black px-3 text-sm focus:border-white/40 focus:outline-none"
                  />
                </label>
                <label className="block text-sm">
                  Phone
                  <input
                    required
                    type="tel"
                    value={editing.phone}
                    onChange={(event) => setEditing({ ...editing, phone: event.target.value })}
                    className="mt-1.5 h-10 w-full rounded-md border border-white/15 bg-black px-3 text-sm focus:border-white/40 focus:outline-none"
                  />
                </label>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-sm">
                  Karachi area
                  <input
                    required
                    value={editing.karachi_area}
                    onChange={(event) =>
                      setEditing({ ...editing, karachi_area: event.target.value })
                    }
                    className="mt-1.5 h-10 w-full rounded-md border border-white/15 bg-black px-3 text-sm focus:border-white/40 focus:outline-none"
                  />
                </label>
                <label className="block text-sm">
                  Nearby hospital
                  <input
                    value={editing.hospital_nearby}
                    onChange={(event) =>
                      setEditing({ ...editing, hospital_nearby: event.target.value })
                    }
                    className="mt-1.5 h-10 w-full rounded-md border border-white/15 bg-black px-3 text-sm focus:border-white/40 focus:outline-none"
                  />
                </label>
              </div>

              <label className="block text-sm">
                Last donation date
                <input
                  type="date"
                  value={editing.last_donation_date}
                  onChange={(event) =>
                    setEditing({ ...editing, last_donation_date: event.target.value })
                  }
                  className="mt-1.5 h-10 w-full rounded-md border border-white/15 bg-black px-3 text-sm focus:border-white/40 focus:outline-none"
                />
              </label>

              <label className="block text-sm">
                Profile note
                <textarea
                  rows={3}
                  value={editing.bio}
                  onChange={(event) => setEditing({ ...editing, bio: event.target.value })}
                  className="mt-1.5 w-full resize-y rounded-md border border-white/15 bg-black px-3 py-2.5 text-sm focus:border-white/40 focus:outline-none"
                />
              </label>

              <div className="flex justify-end gap-2 border-t border-white/10 pt-4">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  disabled={saving}
                  className="min-h-10 rounded-md border border-white/15 px-4 text-sm text-white/85 hover:border-white/35 disabled:opacity-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex min-h-10 items-center gap-2 rounded-md bg-white px-4 text-sm font-medium text-black hover:bg-white/85 disabled:opacity-50 cursor-pointer"
                >
                  {saving && <Loader2 className="size-4 animate-spin" />}
                  {saving ? 'Saving…' : 'Save changes'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  )
}
