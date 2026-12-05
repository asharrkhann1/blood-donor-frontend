export const KARACHI_CENTER = { lat: 24.8607, lng: 67.0011 }

const GOOGLE_MAPS_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY?.trim() || ''

export function hasGoogleMapsKey() {
  return Boolean(GOOGLE_MAPS_KEY && !GOOGLE_MAPS_KEY.includes('your-google-maps-key'))
}

export function buildGoogleMapsUrl(lat, lng) {
  if (typeof lat !== 'number' || typeof lng !== 'number') return ''
  return `https://www.google.com/maps?q=${lat.toFixed(6)},${lng.toFixed(6)}`
}

export function parseGoogleMapsInput(raw) {
  const text = (raw || '').trim()
  if (!text) return null

  if (/^https?:\/\/(maps\.app\.goo\.gl|goo\.gl\/maps)\//i.test(text)) {
    return { isShortLink: true }
  }

  let placeName = ''
  const placeMatch = text.match(/\/maps\/place\/([^/@?]+)/i)
  if (placeMatch?.[1]) {
    try {
      placeName = decodeURIComponent(placeMatch[1].replace(/\+/g, ' ')).trim()
    } catch {
      placeName = placeMatch[1].replace(/\+/g, ' ').trim()
    }
  }

  // !3dLAT!4dLNG (exact pin in Google Maps URLs)
  const bangMatch = text.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/)
  if (bangMatch) {
    const lat = Number(bangMatch[1])
    const lng = Number(bangMatch[2])
    if (isValidLatLng(lat, lng)) return { lat, lng, placeName }
  }

  // @lat,lng
  const atMatch = text.match(/@(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/)
  if (atMatch) {
    const lat = Number(atMatch[1])
    const lng = Number(atMatch[2])
    if (isValidLatLng(lat, lng)) return { lat, lng, placeName }
  }

  // ?q=lat,lng or ?ll=lat,lng or query=lat,lng
  const queryCoordMatch = text.match(/(?:[?&](?:q|ll|query|center)=|\/search\/)(-?\d+(?:\.\d+)?)[,\s]+(-?\d+(?:\.\d+)?)/i)
  if (queryCoordMatch) {
    const lat = Number(queryCoordMatch[1])
    const lng = Number(queryCoordMatch[2])
    if (isValidLatLng(lat, lng)) return { lat, lng, placeName }
  }

  // Plain "lat, lng"
  const rawCoordMatch = text.match(/^(-?\d+(?:\.\d+)?)\s*[,;\s]\s*(-?\d+(?:\.\d+)?)$/)
  if (rawCoordMatch) {
    const lat = Number(rawCoordMatch[1])
    const lng = Number(rawCoordMatch[2])
    if (isValidLatLng(lat, lng)) return { lat, lng, placeName }
  }

  return null
}

function isValidLatLng(lat, lng) {
  return Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180
}

function extractAreaFromNominatimAddress(addr = {}, displayName = '') {
  const candidates = [
    addr.suburb,
    addr.neighbourhood,
    addr.quarter,
    addr.residential,
    addr.city_district,
    addr.road,
    addr.town,
    addr.city,
  ].filter(Boolean)

  if (candidates.length >= 2 && addr.road && candidates[0] !== addr.road) {
    return `${candidates[0]}`
  }
  if (candidates.length > 0) return candidates[0]
  return displayName.split(',')[0]?.trim() || ''
}

export async function reverseGeocode(lat, lng) {
  if (hasGoogleMapsKey()) {
    try {
      const res = await fetch(
        `https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lng}&key=${encodeURIComponent(GOOGLE_MAPS_KEY)}`
      )
      const json = await res.json()
      const first = json.results?.[0]
      if (first) {
        const comps = first.address_components || []
        const pick = (type) => comps.find((c) => c.types?.includes(type))?.long_name
        const area =
          pick('sublocality_level_1') ||
          pick('sublocality') ||
          pick('neighborhood') ||
          pick('route') ||
          pick('locality') ||
          ''
        return {
          area,
          formattedAddress: first.formatted_address || '',
        }
      }
    } catch {
      // Fallback to Nominatim
    }
  }

  const res = await fetch(
    `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&addressdetails=1`,
    { headers: { Accept: 'application/json' } }
  )
  if (!res.ok) throw new Error('Unable to reverse-geocode location.')
  const data = await res.json()
  return {
    area: extractAreaFromNominatimAddress(data.address, data.display_name || ''),
    formattedAddress: data.display_name || '',
  }
}

export async function searchPlaces(query) {
  const q = query.trim()
  if (!q) return []

  if (hasGoogleMapsKey()) {
    try {
      const res = await fetch(
        `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(
          `${q}, Karachi, Pakistan`
        )}&key=${encodeURIComponent(GOOGLE_MAPS_KEY)}`
      )
      const json = await res.json()
      if (Array.isArray(json.results) && json.results.length > 0) {
        return json.results.slice(0, 6).map((r) => {
          const comps = r.address_components || []
          const pick = (type) => comps.find((c) => c.types?.includes(type))?.long_name
          const area =
            pick('sublocality_level_1') ||
            pick('sublocality') ||
            pick('neighborhood') ||
            pick('locality') ||
            r.formatted_address.split(',')[0]
          const isHospital = /hospital|clinic|medical|institute/i.test(r.formatted_address)
          return {
            id: r.place_id,
            label: r.formatted_address,
            area,
            hospital: isHospital ? r.formatted_address.split(',')[0] : '',
            lat: r.geometry.location.lat,
            lng: r.geometry.location.lng,
            isHospital,
          }
        })
      }
    } catch {
      // Fallback to Nominatim
    }
  }

  const params = new URLSearchParams({
    format: 'jsonv2',
    q: `${q}, Karachi`,
    addressdetails: '1',
    limit: '6',
    countrycodes: 'pk',
    viewbox: '66.65,25.25,67.55,24.70',
  })

  const res = await fetch(`https://nominatim.openstreetmap.org/search?${params.toString()}`, {
    headers: { Accept: 'application/json' },
  })
  if (!res.ok) throw new Error('Location search failed.')
  const items = await res.json()

  return items.map((item) => {
    const isHospital =
      item.type === 'hospital' ||
      item.class === 'amenity' ||
      /hospital|clinic|medical|institute|healthcare/i.test(item.display_name)
    const primary = item.name || item.display_name.split(',')[0]?.trim() || ''
    const area = extractAreaFromNominatimAddress(item.address, item.display_name)
    return {
      id: String(item.place_id),
      label: item.display_name,
      area: area || primary,
      hospital: isHospital ? primary : '',
      lat: Number(item.lat),
      lng: Number(item.lon),
      isHospital,
    }
  })
}

export async function findNearbyHospitals(lat, lng) {
  const query = `[out:json][timeout:6];(node["amenity"="hospital"](around:4500,${lat},${lng});way["amenity"="hospital"](around:4500,${lat},${lng}););out center 8;`
  const res = await fetch(
    `https://overpass-api.de/api/interpreter?data=${encodeURIComponent(query)}`
  )
  if (!res.ok) return []
  const data = await res.json()
  const seen = new Set()
  const results = []

  for (const el of data.elements || []) {
    const name = el.tags?.name?.trim()
    if (!name || seen.has(name.toLowerCase())) continue
    seen.add(name.toLowerCase())
    const hLat = el.lat ?? el.center?.lat
    const hLng = el.lon ?? el.center?.lon
    if (!hLat || !hLng) continue
    results.push({
      name,
      lat: hLat,
      lng: hLng,
      distanceKm: haversineKm(lat, lng, hLat, hLng),
    })
  }

  return results.sort((a, b) => a.distanceKm - b.distanceKm).slice(0, 6)
}

function haversineKm(lat1, lon1, lat2, lon2) {
  const toRad = (deg) => (deg * Math.PI) / 180
  const R = 6371
  const dLat = toRad(lat2 - lat1)
  const dLon = toRad(lon2 - lon1)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2
  return Number((R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(1))
}
