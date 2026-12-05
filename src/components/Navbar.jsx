import { Link, NavLink, useNavigate } from 'react-router-dom'
import { LogIn, LogOut, MessageCircle, Plus, ShieldCheck } from 'lucide-react'
import { useAuth } from '../context/auth-context'
import { useChat } from '../context/chat-context'
import { formatBloodGroup } from '../lib/constants'

function navLinkClass({ isActive }) {
  return `text-sm font-bold transition ${
    isActive ? 'text-white' : 'text-grey hover:text-white'
  }`
}

export default function Navbar() {
  const { user, profile, isOnboarded, logout } = useAuth()
  const { totalUnread } = useChat()
  const navigate = useNavigate()

  async function handleLogout() {
    try {
      await logout()
      navigate('/')
    } catch {
      navigate('/')
    }
  }

  return (
    <header className="border-b border-white/[.08]">
      <nav
        aria-label="Main"
        className="flex flex-wrap items-center justify-between gap-4 py-3.5 min-h-[68px]"
      >
        <div className="flex items-center gap-6 sm:gap-8">
          <Link
            to="/"
            className="flex items-center gap-2 font-display text-xl leading-7 tracking-tight shrink-0"
          >
            <i className="size-3 bg-red rounded-[0_50%_50%_50%] -rotate-45" aria-hidden="true" />
            BloodBridge
          </Link>

          <div className="flex items-center gap-4 sm:gap-6">
            <NavLink to="/requests" className={navLinkClass}>
              Requests
            </NavLink>
            <NavLink to="/donors" className={navLinkClass}>
              Donors
            </NavLink>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-2.5">
          {!user ? (
            <>
              <Link
                to="/request-blood"
                className="inline-flex items-center gap-1.5 rounded-full bg-red px-4 py-2 text-xs sm:text-sm font-bold text-white transition hover:bg-red-dark"
              >
                <Plus className="size-3.5" />
                Request blood
              </Link>
              <Link
                to="/register"
                className="hidden sm:inline-flex items-center rounded-full border border-white/15 px-4 py-2 text-xs sm:text-sm font-bold text-white transition hover:border-red"
              >
                Become a donor
              </Link>
              <Link
                to="/login"
                aria-label="Sign in"
                title="Sign in"
                className="grid size-10 place-items-center rounded-full border border-white/15 bg-card text-white/90 transition hover:border-red hover:text-white"
              >
                <LogIn className="size-4" />
              </Link>
            </>
          ) : !isOnboarded && profile?.role !== 'admin' ? (
            <>
              <Link
                to="/onboarding"
                className="inline-flex items-center gap-2 rounded-full border border-red/40 bg-red/15 px-4 py-2 text-xs sm:text-sm font-bold text-white transition hover:bg-red/25"
              >
                <span className="size-2 rounded-full bg-red animate-blink" aria-hidden="true" />
                Complete onboarding
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                aria-label="Sign out"
                title="Sign out"
                className="grid size-10 place-items-center rounded-full border border-white/15 bg-card text-grey transition hover:border-red hover:text-white cursor-pointer"
              >
                <LogOut className="size-4" />
              </button>
            </>
          ) : (
            <>
              <Link
                to="/request-blood"
                className="inline-flex items-center gap-1.5 rounded-full bg-red px-4 py-2 text-xs sm:text-sm font-bold text-white transition hover:bg-red-dark"
              >
                <Plus className="size-3.5" />
                <span className="hidden sm:inline">Request blood</span>
                <span className="sm:hidden">Request</span>
              </Link>

              {profile?.role === 'user' && (
                <Link
                  to="/donor/apply"
                  className="hidden md:inline-flex items-center rounded-full border border-white/15 px-3.5 py-2 text-xs font-bold text-white transition hover:border-red"
                >
                  Become a donor
                </Link>
              )}

              <Link
                to="/messages"
                aria-label="Messages"
                title="Messages"
                className="relative grid size-10 place-items-center rounded-full border border-white/15 bg-card text-white transition hover:border-red"
              >
                <MessageCircle className="size-4 text-red" />
                {totalUnread > 0 && (
                  <span className="absolute -top-1 -right-1 grid min-w-[18px] h-[18px] place-items-center rounded-full bg-red px-1 text-[10px] font-bold text-white">
                    {totalUnread > 9 ? '9+' : totalUnread}
                  </span>
                )}
              </Link>

              {profile?.role === 'admin' ? (
                <Link
                  to="/admin"
                  className="inline-flex items-center gap-1.5 rounded-full border border-red/35 bg-red/15 px-3.5 py-2 text-xs sm:text-sm font-bold text-white transition hover:border-red"
                >
                  <ShieldCheck className="size-4 text-red" />
                  <span className="hidden sm:inline">Admin</span>
                </Link>
              ) : (
                <Link
                  to="/profile"
                  title={
                    profile?.role === 'donor'
                      ? profile.is_verified
                        ? 'Verified donor · View profile'
                        : 'Donor approval pending · View profile'
                      : 'View profile'
                  }
                  className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-card px-3 py-1.5 text-xs sm:text-sm font-bold transition hover:border-red"
                >
                  {profile?.role === 'donor' && (
                    <span
                      className={`size-2 shrink-0 rounded-full ${
                        profile.is_verified ? 'bg-emerald-400' : 'bg-red animate-blink'
                      }`}
                      aria-hidden="true"
                    />
                  )}
                  {profile?.blood_group && (
                    <span className="rounded-md bg-red/20 px-1.5 py-0.5 font-display text-[11px] text-red">
                      {formatBloodGroup(profile.blood_group)}
                    </span>
                  )}
                  <span className="max-w-[110px] truncate">{profile?.full_name}</span>
                </Link>
              )}

              <button
                type="button"
                onClick={handleLogout}
                aria-label="Sign out"
                title="Sign out"
                className="grid size-10 place-items-center rounded-full border border-white/15 bg-card text-grey transition hover:border-red hover:text-white cursor-pointer"
              >
                <LogOut className="size-4" />
              </button>
            </>
          )}
        </div>
      </nav>
    </header>
  )
}
