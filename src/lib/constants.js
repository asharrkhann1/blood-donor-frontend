export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']

export const KARACHI_AREAS = [
  'Gulshan-e-Iqbal',
  'Gulistan-e-Jauhar',
  'DHA Phase 6',
  'Clifton',
  'North Nazimabad',
  'Nazimabad',
  'PECHS',
  'Scheme 33',
  'Korangi',
  'Malir',
  'Saddar',
  'Bahadurabad',
  'Federal B Area',
  'Lyari',
]

export const KARACHI_HOSPITALS = [
  'Aga Khan Hospital',
  'Jinnah Hospital (JPMC)',
  'Liaquat National Hospital',
  'Indus Hospital',
  'Ziauddin Hospital',
  'Civil Hospital Karachi',
  'National Institute of Cardiovascular Diseases (NICVD)',
  'South City Hospital',
  'Patel Hospital',
  'Tabba Heart Institute',
]

export const COOLDOWN_DAYS = 90

export function formatBloodGroup(group) {
  if (!group) return '—'
  return group.replace('-', '−')
}

export function getCooldownInfo(lastDonationDate) {
  if (!lastDonationDate) {
    return {
      onCooldown: false,
      daysSince: COOLDOWN_DAYS,
      daysRemaining: 0,
      progressPct: 100,
    }
  }

  const last = new Date(lastDonationDate)
  if (Number.isNaN(last.getTime())) {
    return {
      onCooldown: false,
      daysSince: COOLDOWN_DAYS,
      daysRemaining: 0,
      progressPct: 100,
    }
  }

  const now = new Date()
  const msPerDay = 1000 * 60 * 60 * 24
  const daysSince = Math.max(0, Math.floor((now - last) / msPerDay))
  const daysRemaining = Math.max(0, COOLDOWN_DAYS - daysSince)
  const onCooldown = daysSince < COOLDOWN_DAYS
  const progressPct = Math.min(100, Math.round((daysSince / COOLDOWN_DAYS) * 100))

  return { onCooldown, daysSince, daysRemaining, progressPct }
}

export function getRoleMeta(profile) {
  if (!profile) {
    return {
      key: 'guest',
      label: 'Guest',
      canDonate: false,
      isAdmin: false,
      isVerifiedDonor: false,
      isPendingDonor: false,
      isNormalUser: false,
    }
  }

  if (profile.role === 'admin') {
    return {
      key: 'admin',
      label: 'Admin',
      canDonate: false,
      isAdmin: true,
      isVerifiedDonor: false,
      isPendingDonor: false,
      isNormalUser: false,
    }
  }

  if (profile.role === 'donor') {
    const verified = Boolean(profile.is_verified)
    return {
      key: verified ? 'verified_donor' : 'pending_donor',
      label: verified ? 'Verified Donor' : 'Donor · Pending Approval',
      canDonate: verified,
      isAdmin: false,
      isVerifiedDonor: verified,
      isPendingDonor: !verified,
      isNormalUser: false,
    }
  }

  return {
    key: 'user',
    label: 'Normal User',
    canDonate: false,
    isAdmin: false,
    isVerifiedDonor: false,
    isPendingDonor: false,
    isNormalUser: true,
  }
}

export function canUserDonate(profile) {
  if (!profile) {
    return { allowed: false, reason: 'Please complete onboarding first.' }
  }
  if (profile.role === 'admin') {
    return {
      allowed: false,
      reason: 'Admin accounts manage users and donor approvals rather than donating directly.',
    }
  }
  if (profile.role !== 'donor') {
    return {
      allowed: false,
      reason: 'Normal users cannot donate automatically. Submit a donor application and wait for admin approval.',
    }
  }
  if (!profile.is_verified) {
    return {
      allowed: false,
      reason: 'Your donor profile is awaiting admin verification before you can donate.',
    }
  }
  const cooldown = getCooldownInfo(profile.last_donation_date)
  if (cooldown.onCooldown) {
    return {
      allowed: false,
      reason: `90-day donation cooldown is active (${cooldown.daysRemaining} days remaining).`,
    }
  }
  return { allowed: true, reason: 'Verified donor eligible to donate.' }
}
