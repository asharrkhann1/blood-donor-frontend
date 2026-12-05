import { useCallback, useEffect, useRef, useState } from 'react'
import { canUserDonate } from '../lib/constants'
import { isSupabaseConfigured, supabase } from '../lib/supabase'
import { AuthContext } from './auth-context'

function assertSupabase() {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error(
      'Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to your .env file.'
    )
  }
}

async function queryProfileByUserId(authUserId) {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('auth_user_id', authUserId)
    .maybeSingle()

  if (error) throw error
  if (data) return data

  const { data: byIdData, error: byIdError } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', authUserId)
    .maybeSingle()

  if (byIdError) throw byIdError
  return byIdData || null
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [user, setUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(isSupabaseConfigured)
  const [profileLoading, setProfileLoading] = useState(false)
  const [profileResolvedFor, setProfileResolvedFor] = useState(null)
  const [profileError, setProfileError] = useState(null)

  const inFlightFetchRef = useRef({ userId: null, promise: null })

  const fetchProfileForUser = useCallback(async (authUserId, { background = false } = {}) => {
    if (!supabase || !authUserId) {
      setProfile(null)
      setProfileError(null)
      setProfileResolvedFor(null)
      return null
    }

    if (
      inFlightFetchRef.current.userId === authUserId &&
      inFlightFetchRef.current.promise
    ) {
      return inFlightFetchRef.current.promise
    }

    if (!background) {
      setProfileLoading(true)
    }
    setProfileError(null)

    const promise = (async () => {
      try {
        const loaded = await queryProfileByUserId(authUserId)
        setProfile(loaded)
        setProfileResolvedFor(authUserId)
        return loaded
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to load profile'
        setProfileError(message)
        if (!background) {
          setProfile((prev) => (prev?.auth_user_id === authUserId || prev?.id === authUserId ? prev : null))
        }
        return null
      } finally {
        if (inFlightFetchRef.current.userId === authUserId) {
          inFlightFetchRef.current = { userId: null, promise: null }
        }
        setProfileLoading(false)
      }
    })()

    inFlightFetchRef.current = { userId: authUserId, promise }
    return promise
  }, [])

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      return
    }

    let mounted = true

    async function initAuth() {
      try {
        const {
          data: { session: currentSession },
        } = await supabase.auth.getSession()

        if (!mounted) return

        setSession(currentSession)
        setUser(currentSession?.user ?? null)

        if (currentSession?.user?.id) {
          await fetchProfileForUser(currentSession.user.id)
        } else {
          setProfile(null)
          setProfileResolvedFor(null)
        }
      } finally {
        if (mounted) {
          setLoading(false)
        }
      }
    }

    initAuth()

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!mounted) return
      setSession(nextSession)
      setUser(nextSession?.user ?? null)

      const nextUserId = nextSession?.user?.id
      if (!nextUserId) {
        setProfile(null)
        setProfileError(null)
        setProfileResolvedFor(null)
        return
      }

      // Background refresh for token refresh / user metadata updates so active pages never unmount
      const isBackgroundEvent = event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED'
      fetchProfileForUser(nextUserId, { background: isBackgroundEvent })
    })

    return () => {
      mounted = false
      subscription.unsubscribe()
    }
  }, [fetchProfileForUser])

  const register = useCallback(async ({ email, password }) => {
    assertSupabase()
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
    })
    if (error) throw error
    return data
  }, [])

  const login = useCallback(
    async ({ email, password }) => {
      assertSupabase()
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      })
      if (error) throw error

      setSession(data.session)
      setUser(data.user)

      const loadedProfile = data.user?.id
        ? await fetchProfileForUser(data.user.id)
        : null

      return { ...data, profile: loadedProfile }
    },
    [fetchProfileForUser]
  )

  const logout = useCallback(async () => {
    if (!supabase) return
    const { error } = await supabase.auth.signOut()
    if (error) throw error
    setSession(null)
    setUser(null)
    setProfile(null)
    setProfileError(null)
    setProfileResolvedFor(null)
  }, [])

  const refreshProfile = useCallback(async () => {
    if (!user?.id) return null
    return fetchProfileForUser(user.id)
  }, [fetchProfileForUser, user])

  const completeOnboarding = useCallback(
    async (formValues) => {
      assertSupabase()
      if (!user?.id) throw new Error('You must be signed in to complete onboarding.')

      const wantsDonor = Boolean(formValues.applyAsDonor)
      if (wantsDonor && !formValues.blood_group) {
        throw new Error('Blood group is required when applying as a donor.')
      }

      const existing = profile || (await queryProfileByUserId(user.id))

      const payload = {
        auth_user_id: user.id,
        full_name: formValues.full_name.trim(),
        phone: formValues.phone.trim(),
        role: wantsDonor ? 'donor' : 'user',
        blood_group: formValues.blood_group || null,
        karachi_area: formValues.karachi_area.trim(),
        hospital_nearby: formValues.hospital_nearby?.trim() || null,
        bio: formValues.bio?.trim() || null,
        is_verified: false,
        is_available_today: wantsDonor ? (formValues.is_available_today ?? true) : false,
        last_donation_date: wantsDonor ? (formValues.last_donation_date || null) : null,
        last_active_at: new Date().toISOString(),
      }

      let result
      if (existing?.id) {
        const updateFields = { ...payload }
        delete updateFields.auth_user_id
        if (existing.role === 'admin') {
          delete updateFields.role
          delete updateFields.is_verified
        }
        result = await supabase
          .from('profiles')
          .update(updateFields)
          .eq('id', existing.id)
          .select('*')
          .single()
      } else {
        result = await supabase
          .from('profiles')
          .insert(payload)
          .select('*')
          .single()
      }

      if (result.error) throw result.error
      if (formValues.location_coords?.lat && formValues.location_coords?.lng) {
        const { data: userData } = await supabase.auth.updateUser({
          data: { exact_location: formValues.location_coords },
        })
        if (userData?.user) setUser(userData.user)
      }
      setProfile(result.data)
      setProfileResolvedFor(user.id)
      setProfileError(null)
      return result.data
    },
    [profile, user]
  )

  const updateProfile = useCallback(
    async (updates) => {
      assertSupabase()
      if (!user?.id) throw new Error('You must be signed in to update your profile.')
      if (!profile?.id) throw new Error('Please complete onboarding first.')

      const payload = {
        full_name: updates.full_name.trim(),
        phone: updates.phone.trim(),
        karachi_area: updates.karachi_area.trim(),
        hospital_nearby: updates.hospital_nearby?.trim() || null,
        blood_group: updates.blood_group || null,
        bio: updates.bio?.trim() || null,
        last_active_at: new Date().toISOString(),
      }

      if (profile.role === 'donor') {
        payload.is_available_today = Boolean(updates.is_available_today)
        payload.last_donation_date = updates.last_donation_date || null
      }

      if (profile.role !== 'admin') {
        payload.is_verified = profile.is_verified
      }

      const { data, error } = await supabase
        .from('profiles')
        .update(payload)
        .eq('id', profile.id)
        .select('*')
        .single()

      if (error) throw error
      if (updates.location_coords?.lat && updates.location_coords?.lng) {
        const { data: userData } = await supabase.auth.updateUser({
          data: { exact_location: updates.location_coords },
        })
        if (userData?.user) setUser(userData.user)
      }
      setProfile(data)
      setProfileResolvedFor(user.id)
      setProfileError(null)
      return data
    },
    [profile, user]
  )

  const applyForDonor = useCallback(
    async (donorValues) => {
      assertSupabase()
      if (!user?.id) throw new Error('You must be signed in to apply as a donor.')
      if (!profile?.id) throw new Error('Complete your onboarding profile first.')
      if (profile.role === 'admin') {
        throw new Error('Admin accounts cannot submit donor applications here. Use the Admin Dashboard to manage roles.')
      }
      if (!donorValues.blood_group) {
        throw new Error('Please select your blood group to apply as a donor.')
      }

      const payload = {
        role: 'donor',
        blood_group: donorValues.blood_group,
        karachi_area: donorValues.karachi_area?.trim() || profile.karachi_area,
        hospital_nearby:
          donorValues.hospital_nearby?.trim() || profile.hospital_nearby || null,
        last_donation_date: donorValues.last_donation_date || null,
        is_available_today: donorValues.is_available_today ?? true,
        bio: donorValues.bio?.trim() || profile.bio || null,
        is_verified: false,
        last_active_at: new Date().toISOString(),
      }

      const { data, error } = await supabase
        .from('profiles')
        .update(payload)
        .eq('id', profile.id)
        .select('*')
        .single()

      if (error) throw error
      if (donorValues.location_coords?.lat && donorValues.location_coords?.lng) {
        const { data: userData } = await supabase.auth.updateUser({
          data: { exact_location: donorValues.location_coords },
        })
        if (userData?.user) setUser(userData.user)
      }
      setProfile(data)
      setProfileResolvedFor(user.id)
      setProfileError(null)
      return data
    },
    [profile, user]
  )

  const profileReady = !user || profileResolvedFor === user.id
  const isOnboarded = Boolean(profile?.id)
  const isAdmin = profile?.role === 'admin'
  const isVerifiedDonor = profile?.role === 'donor' && Boolean(profile?.is_verified)
  const isPendingDonor = profile?.role === 'donor' && !profile?.is_verified
  const donorEligibility = canUserDonate(profile)

  const value = {
    session,
    user,
    profile,
    loading,
    profileLoading,
    profileReady,
    profileError,
    isOnboarded,
    isAdmin,
    isVerifiedDonor,
    isPendingDonor,
    canDonate: donorEligibility.allowed,
    donateBlockReason: donorEligibility.reason,
    isSupabaseConfigured,
    register,
    login,
    logout,
    refreshProfile,
    completeOnboarding,
    updateProfile,
    applyForDonor,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
