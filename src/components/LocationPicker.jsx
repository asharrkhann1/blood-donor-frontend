import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import {
  Crosshair,
  ExternalLink,
  Link2,
  Loader2,
  MapPin,
  Search,
} from 'lucide-react'
import { KARACHI_AREAS, KARACHI_HOSPITALS } from '../lib/constants'
import {
  KARACHI_CENTER,
  buildGoogleMapsUrl,
  findNearbyHospitals,
  parseGoogleMapsInput,
  reverseGeocode,
  searchPlaces,
} from '../lib/location'

function createBloodPinIcon() {
  return L.divIcon({
    className: 'bloodbridge-map-pin',
    html: `<div style="width:26px;height:26px;background:#E5092F;border:2px solid #ffffff;border-radius:0 50% 50% 50%;transform:rotate(-45deg);box-shadow:0 0 18px rgba(229,9,47,0.7);"></div>`,
    iconSize: [26, 26],
    iconAnchor: [13, 26],
  })
}

export default function LocationPicker({
  area,
  hospital,
  coords,
  onAreaChange,
  onHospitalChange,
  onCoordsChange,
  areaLabel = 'Karachi area *',
  hospitalLabel = 'Nearby hospital',
}) {
  const mapContainerRef = useRef(null)
  const mapRef = useRef(null)
  const markerRef = useRef(null)
  const onAreaChangeRef = useRef(onAreaChange)
  const onHospitalChangeRef = useRef(onHospitalChange)
  const onCoordsChangeRef = useRef(onCoordsChange)

  useEffect(() => {
    onAreaChangeRef.current = onAreaChange
    onHospitalChangeRef.current = onHospitalChange
    onCoordsChangeRef.current = onCoordsChange
  }, [onAreaChange, onHospitalChange, onCoordsChange])

  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState([])
  const [searching, setSearching] = useState(false)

  const [gmapsInput, setGmapsInput] = useState('')
  const [locating, setLocating] = useState(false)
  const [extracting, setExtracting] = useState(false)
  const [statusMessage, setStatusMessage] = useState('')
  const [statusError, setStatusError] = useState('')
  const [nearbyHospitals, setNearbyHospitals] = useState([])

  async function resolvePinLocation(lat, lng, options = {}) {
    setExtracting(true)
    setStatusError('')
    try {
      const [geo, hospitals] = await Promise.all([
        reverseGeocode(lat, lng).catch(() => ({ area: '', formattedAddress: '' })),
        findNearbyHospitals(lat, lng).catch(() => []),
      ])

      const resolvedArea = options.explicitArea || geo.area || ''
      if (resolvedArea) {
        onAreaChangeRef.current(resolvedArea)
      }

      if (options.explicitHospital) {
        onHospitalChangeRef.current(options.explicitHospital)
      } else if (hospitals.length > 0 && !options.keepHospital) {
        onHospitalChangeRef.current(hospitals[0].name)
      }

      setNearbyHospitals(hospitals)
      onCoordsChangeRef.current?.({
        lat,
        lng,
        address: geo.formattedAddress || '',
      })

      setStatusMessage(
        geo.formattedAddress
          ? `Pinned: ${geo.formattedAddress}`
          : `Pinned coordinates: ${lat.toFixed(5)}, ${lng.toFixed(5)}`
      )
    } finally {
      setExtracting(false)
    }
  }

  // Initialize Leaflet interactive map once
  useEffect(() => {
    const container = mapContainerRef.current
    if (!container || mapRef.current) return

    const initialLat = coords?.lat ?? KARACHI_CENTER.lat
    const initialLng = coords?.lng ?? KARACHI_CENTER.lng

    const map = L.map(container, {
      center: [initialLat, initialLng],
      zoom: coords?.lat ? 15 : 12,
      zoomControl: true,
    })

    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
      attribution: '&copy; OpenStreetMap &copy; CARTO',
      maxZoom: 19,
    }).addTo(map)

    const marker = L.marker([initialLat, initialLng], {
      draggable: true,
      icon: createBloodPinIcon(),
    }).addTo(map)

    marker.on('dragend', () => {
      const pos = marker.getLatLng()
      resolvePinLocation(pos.lat, pos.lng)
    })

    map.on('click', (e) => {
      marker.setLatLng(e.latlng)
      resolvePinLocation(e.latlng.lat, e.latlng.lng)
    })

    mapRef.current = map
    markerRef.current = marker

    return () => {
      map.remove()
      mapRef.current = null
      markerRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function movePin(lat, lng, zoom = 15) {
    if (mapRef.current && markerRef.current) {
      markerRef.current.setLatLng([lat, lng])
      mapRef.current.flyTo([lat, lng], zoom, { duration: 0.6 })
    }
  }

  async function handleSearch() {
    if (!searchQuery.trim()) return
    setSearching(true)
    setStatusError('')
    setSearchResults([])
    try {
      const results = await searchPlaces(searchQuery)
      if (results.length === 0) {
        setStatusError('No matching Karachi locations found. Try clicking the map or typing manually.')
      }
      setSearchResults(results)
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Search failed.')
    } finally {
      setSearching(false)
    }
  }

  function handleSelectSearchResult(item) {
    setSearchResults([])
    setSearchQuery(item.label.split(',')[0] || item.area)
    movePin(item.lat, item.lng, 15)
    resolvePinLocation(item.lat, item.lng, {
      explicitArea: item.area,
      explicitHospital: item.hospital || undefined,
      keepHospital: !item.hospital,
    })
  }

  async function handleExtractGoogleMaps() {
    setStatusError('')
    const parsed = parseGoogleMapsInput(gmapsInput)
    if (!parsed) {
      setStatusError(
        'Could not find coordinates in that input. Paste a full Google Maps URL (containing @lat,lng) or raw "24.8920, 67.0747".'
      )
      return
    }
    if (parsed.isShortLink) {
      setStatusError(
        'Shortened maps.app.goo.gl links hide coordinates until opened. Open it in browser and copy the full Google Maps URL (with @lat,lng), or search / click on the map below.'
      )
      return
    }

    movePin(parsed.lat, parsed.lng, 16)
    const isHospitalPlace =
      parsed.placeName && /hospital|clinic|medical|institute|centre|center/i.test(parsed.placeName)

    await resolvePinLocation(parsed.lat, parsed.lng, {
      explicitHospital: isHospitalPlace ? parsed.placeName : undefined,
      explicitArea: !isHospitalPlace && parsed.placeName ? parsed.placeName : undefined,
    })
  }

  function handleUseGps() {
    if (!navigator.geolocation) {
      setStatusError('Geolocation is not supported by this browser.')
      return
    }
    setLocating(true)
    setStatusError('')
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords
        movePin(latitude, longitude, 16)
        await resolvePinLocation(latitude, longitude)
        setLocating(false)
      },
      (err) => {
        setLocating(false)
        setStatusError(
          err.code === 1
            ? 'Location permission denied. You can still search, paste a Google Maps link, click the map, or type manually.'
            : 'Unable to detect GPS location right now.'
        )
      },
      { enableHighAccuracy: true, timeout: 10000 }
    )
  }

  const gmapsExternalUrl = coords?.lat && coords?.lng ? buildGoogleMapsUrl(coords.lat, coords.lng) : ''

  return (
    <div className="space-y-4">
      {/* Manual Area & Hospital Inputs */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="lp-area"
            className="block text-xs font-bold uppercase tracking-[.08em] text-grey mb-2"
          >
            {areaLabel}
          </label>
          <input
            id="lp-area"
            type="text"
            required
            list="karachi-area-suggestions"
            value={area}
            onChange={(e) => onAreaChange(e.target.value)}
            placeholder="Type area manually or pick from map"
            className="w-full rounded-xl border border-white/15 bg-charcoal px-4 py-3 text-sm text-white placeholder:text-grey/50 focus:border-red focus:outline-none"
          />
          <datalist id="karachi-area-suggestions">
            {KARACHI_AREAS.map((item) => (
              <option key={item} value={item} />
            ))}
          </datalist>
        </div>

        <div>
          <label
            htmlFor="lp-hospital"
            className="block text-xs font-bold uppercase tracking-[.08em] text-grey mb-2"
          >
            {hospitalLabel}
          </label>
          <input
            id="lp-hospital"
            type="text"
            list="karachi-hospital-suggestions"
            value={hospital}
            onChange={(e) => onHospitalChange(e.target.value)}
            placeholder="Type hospital manually or pick nearby"
            className="w-full rounded-xl border border-white/15 bg-charcoal px-4 py-3 text-sm text-white placeholder:text-grey/50 focus:border-red focus:outline-none"
          />
          <datalist id="karachi-hospital-suggestions">
            {KARACHI_HOSPITALS.map((h) => (
              <option key={h} value={h} />
            ))}
          </datalist>
        </div>
      </div>

      {/* Location Extractor Box (Search + Google Maps Link + GPS + Map) */}
      <div className="rounded-xl border border-white/15 bg-charcoal p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[.08em] text-white">
            <MapPin className="size-3.5 text-red" />
            Extract exact location
          </div>
          <button
            type="button"
            onClick={handleUseGps}
            disabled={locating}
            className="inline-flex items-center gap-1.5 rounded-full border border-red/40 bg-red/15 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-red/25 disabled:opacity-50 cursor-pointer"
          >
            {locating ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <Crosshair className="size-3.5 text-red" />
            )}
            Use GPS location
          </button>
        </div>

        {/* Search place or hospital */}
        <div className="relative">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-grey" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    handleSearch()
                  }
                }}
                placeholder="Search Karachi area, street, or hospital (e.g. Aga Khan, Gulshan Block 13)"
                className="w-full rounded-xl border border-white/15 bg-card pl-10 pr-3 py-2.5 text-xs sm:text-sm text-white placeholder:text-grey/50 focus:border-red focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={handleSearch}
              disabled={searching}
              className="rounded-xl border border-white/15 bg-card px-4 py-2.5 text-xs font-bold text-white transition hover:border-red disabled:opacity-50 cursor-pointer"
            >
              {searching ? 'Finding…' : 'Search'}
            </button>
          </div>

          {searchResults.length > 0 && (
            <ul className="mt-2 max-h-48 overflow-y-auto rounded-xl border border-white/15 bg-black divide-y divide-white/[.08]">
              {searchResults.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => handleSelectSearchResult(item)}
                    className="w-full px-3.5 py-2.5 text-left text-xs hover:bg-card transition cursor-pointer"
                  >
                    <span className="block font-bold text-white truncate">{item.label}</span>
                    <span className="text-grey">
                      Area: {item.area}
                      {item.hospital ? ` · Hospital: ${item.hospital}` : ''}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Paste Google Maps link or coordinates */}
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Link2 className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-grey" />
            <input
              type="text"
              value={gmapsInput}
              onChange={(e) => setGmapsInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  handleExtractGoogleMaps()
                }
              }}
              placeholder="Paste Google Maps link or coordinates (e.g. 24.8920, 67.0747)"
              className="w-full rounded-xl border border-white/15 bg-card pl-10 pr-3 py-2.5 text-xs sm:text-sm text-white placeholder:text-grey/50 focus:border-red focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={handleExtractGoogleMaps}
            disabled={extracting}
            className="rounded-xl border border-white/15 bg-card px-4 py-2.5 text-xs font-bold text-white transition hover:border-red disabled:opacity-50 cursor-pointer"
          >
            Extract
          </button>
        </div>

        {/* Interactive Leaflet Map */}
        <div className="overflow-hidden rounded-xl border border-white/15 bg-black">
          <div ref={mapContainerRef} className="h-[220px] w-full z-0" />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-grey">
          <span>Click anywhere on the map or drag the red drop pin to extract exact location.</span>
          {gmapsExternalUrl && (
            <a
              href={gmapsExternalUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-bold text-red hover:underline"
            >
              {coords.lat.toFixed(5)}, {coords.lng.toFixed(5)}
              <ExternalLink className="size-3" />
            </a>
          )}
        </div>

        {extracting && (
          <div className="flex items-center gap-2 text-xs text-grey">
            <Loader2 className="size-3.5 animate-spin text-red" />
            Extracting exact neighborhood &amp; nearby hospitals…
          </div>
        )}

        {statusMessage && !extracting && (
          <p className="text-xs text-white/80 leading-relaxed">{statusMessage}</p>
        )}

        {statusError && (
          <p className="text-xs text-red leading-relaxed">{statusError}</p>
        )}

        {/* Extracted Nearby Hospitals Quick Picks */}
        {nearbyHospitals.length > 0 && (
          <div className="pt-1">
            <span className="block text-[11px] font-bold uppercase tracking-[.08em] text-grey mb-1.5">
              Nearby hospitals found (tap to select):
            </span>
            <div className="flex flex-wrap gap-1.5">
              {nearbyHospitals.map((h) => (
                <button
                  key={h.name}
                  type="button"
                  onClick={() => onHospitalChange(h.name)}
                  className={`rounded-full border px-3 py-1 text-xs font-bold transition cursor-pointer ${
                    hospital === h.name
                      ? 'border-red bg-red text-white'
                      : 'border-white/15 bg-card text-grey hover:border-red hover:text-white'
                  }`}
                >
                  {h.name} ({h.distanceKm} km)
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
