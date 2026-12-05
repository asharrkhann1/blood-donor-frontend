import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import {
  Activity,
  CloudRain,
  Droplets,
  Flashlight,
  Home,
  RotateCcw,
  Volume2,
  VolumeX,
  Waves,
} from 'lucide-react'

const FORENSIC_NOTES = [
  'Pulse: 0 BPM · Flatline confirmed.',
  'Cause: Followed a severed hyperlink into deep crimson.',
  'Blood Type: 404-NULL (incompatible with every route).',
  'Last Words: "Wait, was that a typo in the URL?"',
  'Donor Card: Expired before arrival.',
  'Recovery Tip: Head back to BloodBridge before the pond drains.',
]

export default function NotFoundPage() {
  const location = useLocation()
  const canvasRef = useRef(null)
  const audioCtxRef = useRef(null)
  const audioOscRef = useRef(null)

  const [rainEnabled, setRainEnabled] = useState(true)
  const [flashlight, setFlashlight] = useState(false)
  const [pondLevel, setPondLevel] = useState(100) // 0..100
  const [pokeCount, setPokeCount] = useState(0)
  const [forensicNote, setForensicNote] = useState(FORENSIC_NOTES[0])
  const [soundEnabled, setSoundEnabled] = useState(false)
  const [isSpiking, setIsSpiking] = useState(false)
  const spikeTimeoutRef = useRef(null)

  function triggerEcgSpike() {
    setIsSpiking(true)
    if (spikeTimeoutRef.current) clearTimeout(spikeTimeoutRef.current)
    spikeTimeoutRef.current = setTimeout(() => {
      setIsSpiking(false)
    }, 900)
  }

  useEffect(() => {
    return () => {
      if (spikeTimeoutRef.current) clearTimeout(spikeTimeoutRef.current)
    }
  }, [])

  const stateRef = useRef({
    rainEnabled: true,
    flashlight: false,
    pondLevel: 100,
    mouseX: -999,
    mouseY: -999,
    lastRippleAt: 0,
    ripples: [],
    droplets: [],
    bubbles: [],
    body: {
      xOffset: 0,
      yOffset: 0,
      vx: 0,
      vy: 0,
      angle: -0.18,
      vAngle: 0,
      sink: 0,
      vSink: 0,
    },
    buoys: [
      { id: '404', label: '404', rx: -0.26, ry: 0.12, vx: 0, vy: 0, rot: -0.12 },
      { id: 'ERR', label: 'NO PULSE', rx: 0.28, ry: -0.08, vx: 0, vy: 0, rot: 0.14 },
      { id: 'TAG', label: 'TAG #09', rx: 0.21, ry: 0.22, vx: 0, vy: 0, rot: -0.06 },
    ],
  })

  useEffect(() => {
    stateRef.current.rainEnabled = rainEnabled
  }, [rainEnabled])

  useEffect(() => {
    stateRef.current.flashlight = flashlight
  }, [flashlight])

  useEffect(() => {
    stateRef.current.pondLevel = pondLevel
  }, [pondLevel])

  function stopFlatlineAudio() {
    if (audioOscRef.current) {
      try {
        audioOscRef.current.stop()
      } catch {
        // ignore
      }
      audioOscRef.current = null
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {})
      audioCtxRef.current = null
    }
  }

  function toggleSound() {
    if (soundEnabled) {
      stopFlatlineAudio()
      setSoundEnabled(false)
      return
    }
    try {
      const AudioContextCtor = window.AudioContext || window.webkitAudioContext
      if (!AudioContextCtor) return
      const ctx = new AudioContextCtor()
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.value = 520
      gain.gain.value = 0.025
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start()
      audioCtxRef.current = ctx
      audioOscRef.current = osc
      setSoundEnabled(true)
    } catch {
      stopFlatlineAudio()
      setSoundEnabled(false)
    }
  }

  useEffect(() => {
    return () => {
      stopFlatlineAudio()
    }
  }, [])

  function spawnRipple(x, y, maxR = 110, speed = 2.2, alpha = 0.75) {
    stateRef.current.ripples.push({
      x,
      y,
      r: 4,
      maxR,
      speed,
      alpha,
    })
  }

  function spawnSplash(x, y, count = 10) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2
      const spd = 1 + Math.random() * 4.2
      stateRef.current.droplets.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 2.2,
        r: 1.5 + Math.random() * 2.8,
        alpha: 0.95,
      })
    }
    for (let i = 0; i < 4; i++) {
      stateRef.current.bubbles.push({
        x: x + (Math.random() - 0.5) * 32,
        y: y + (Math.random() - 0.5) * 20,
        r: 2 + Math.random() * 4,
        vy: -0.4 - Math.random() * 0.8,
        alpha: 0.7,
      })
    }
  }

  function triggerShockwave() {
    const canvas = canvasRef.current
    if (!canvas) return
    const cx = canvas.clientWidth / 2
    const cy = canvas.clientHeight * 0.55
    spawnRipple(cx, cy, Math.max(canvas.clientWidth, canvas.clientHeight) * 0.7, 5.2, 0.95)
    spawnSplash(cx, cy, 24)
    const b = stateRef.current.body
    b.vSink += 2.6
    b.vAngle += (Math.random() - 0.5) * 0.08
    b.vx += (Math.random() - 0.5) * 3.5
    b.vy += (Math.random() - 0.5) * 2.5
    stateRef.current.buoys.forEach((buoy) => {
      buoy.vx += (Math.random() - 0.5) * 0.03
      buoy.vy += (Math.random() - 0.5) * 0.03
    })
    triggerEcgSpike()
  }

  function resetPond() {
    setPondLevel(100)
    setRainEnabled(true)
    setFlashlight(false)
    setPokeCount(0)
    setForensicNote(FORENSIC_NOTES[0])
    stateRef.current.body = {
      xOffset: 0,
      yOffset: 0,
      vx: 0,
      vy: 0,
      angle: -0.18,
      vAngle: 0,
      sink: 0,
      vSink: 0,
    }
  }

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let animationId = 0
    let width = 0
    let height = 0

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      width = canvas.clientWidth
      height = canvas.clientHeight
      canvas.width = Math.floor(width * dpr)
      canvas.height = Math.floor(height * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    resize()
    window.addEventListener('resize', resize)

    let lastRainAt = 0

    function drawDeadBody(cx, cy, t, levelRatio) {
      const b = stateRef.current.body
      const bobY = Math.sin(t * 1.4) * 5 + b.yOffset + b.sink * 4
      const bobX = Math.cos(t * 0.7) * 3 + b.xOffset
      const rot = b.angle + Math.sin(t * 0.9) * 0.03

      ctx.save()
      ctx.translate(cx + bobX, cy + bobY)
      ctx.rotate(rot)

      // Outer crimson halo / stain around the body
      const stain = ctx.createRadialGradient(0, 0, 18, 0, 0, 155)
      stain.addColorStop(0, `rgba(229, 9, 47, ${0.42 * levelRatio})`)
      stain.addColorStop(0.55, `rgba(130, 5, 25, ${0.28 * levelRatio})`)
      stain.addColorStop(1, 'rgba(9, 9, 9, 0)')
      ctx.fillStyle = stain
      ctx.beginPath()
      ctx.ellipse(0, 0, 160, 82, 0, 0, Math.PI * 2)
      ctx.fill()

      // Waterline ripple contour hugging the silhouette
      ctx.strokeStyle = `rgba(255, 105, 130, ${0.28 + Math.sin(t * 2) * 0.08})`
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.ellipse(-8, 4, 118 + Math.sin(t * 1.8) * 3, 46 + Math.cos(t * 1.8) * 2, 0, 0, Math.PI * 2)
      ctx.stroke()

      // Stylized supine/submerged noir silhouette
      const silhouetteFill = levelRatio > 0.2 ? '#120306' : '#1b1113'
      ctx.fillStyle = silhouetteFill
      ctx.strokeStyle = 'rgba(229, 9, 47, 0.55)'
      ctx.lineWidth = 1.6

      // Left arm drifted outward
      ctx.beginPath()
      ctx.moveTo(-24, -14)
      ctx.quadraticCurveTo(-52, -46, -86, -34)
      ctx.quadraticCurveTo(-94, -29, -86, -22)
      ctx.quadraticCurveTo(-54, -28, -28, -4)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()

      // Right arm trailing lower
      ctx.beginPath()
      ctx.moveTo(-18, 16)
      ctx.quadraticCurveTo(-48, 48, -82, 42)
      ctx.quadraticCurveTo(-88, 37, -80, 30)
      ctx.quadraticCurveTo(-48, 30, -24, 6)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()

      // Legs partially submerged
      ctx.beginPath()
      ctx.moveTo(26, -12)
      ctx.quadraticCurveTo(68, -24, 108, -14)
      ctx.quadraticCurveTo(116, -9, 108, -3)
      ctx.quadraticCurveTo(68, -8, 28, 2)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()

      ctx.beginPath()
      ctx.moveTo(24, 10)
      ctx.quadraticCurveTo(64, 26, 102, 22)
      ctx.quadraticCurveTo(109, 17, 100, 10)
      ctx.quadraticCurveTo(62, 10, 26, -1)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()

      // Torso
      ctx.beginPath()
      ctx.ellipse(-2, 1, 36, 20, 0.04, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()

      // Head tilted sideways
      ctx.beginPath()
      ctx.ellipse(-52, -2, 16, 13, -0.2, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()

      // Subtle rim highlight along submerged shoulder & head
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.arc(-52, -4, 12, Math.PI * 1.1, Math.PI * 1.85)
      ctx.stroke()

      // Toe/wrist forensic evidence tag tied near ankle
      ctx.save()
      ctx.translate(92, 16)
      ctx.rotate(0.35 + Math.sin(t * 2.2) * 0.08)
      ctx.strokeStyle = 'rgba(255,255,255,0.45)'
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.lineTo(14, 10)
      ctx.stroke()
      ctx.fillStyle = '#E5092F'
      ctx.fillRect(14, 6, 22, 12)
      ctx.fillStyle = '#fff'
      ctx.font = 'bold 7px Arimo, sans-serif'
      ctx.fillText('404', 18, 15)
      ctx.restore()

      // Partial blood wash overlay over submerged parts when pond is full
      if (levelRatio > 0.25) {
        ctx.fillStyle = `rgba(125, 6, 24, ${0.34 * levelRatio})`
        ctx.beginPath()
        ctx.ellipse(0, 4, 105, 36, 0, 0, Math.PI * 2)
        ctx.fill()
      }

      ctx.restore()
    }

    function render(now) {
      const t = now * 0.001
      const s = stateRef.current
      const levelRatio = s.pondLevel / 100

      // Spawn crimson rain
      if (s.rainEnabled && s.pondLevel > 10 && now - lastRainAt > 220) {
        lastRainAt = now
        const rx = width * (0.12 + Math.random() * 0.76)
        const ry = height * (0.2 + Math.random() * 0.65)
        spawnRipple(rx, ry, 45 + Math.random() * 55, 1.4 + Math.random() * 0.8, 0.55)
        if (Math.random() > 0.45) {
          s.bubbles.push({
            x: rx,
            y: ry,
            r: 1.5 + Math.random() * 2.5,
            vy: -0.35 - Math.random() * 0.45,
            alpha: 0.6,
          })
        }
      }

      // Physics step for floating body
      const b = s.body
      b.vx *= 0.94
      b.vy *= 0.94
      b.xOffset = (b.xOffset + b.vx) * 0.96
      b.yOffset = (b.yOffset + b.vy) * 0.96
      b.vAngle = (b.vAngle - (b.angle + 0.18) * 0.03) * 0.92
      b.angle += b.vAngle
      b.vSink = (b.vSink - b.sink * 0.08) * 0.88
      b.sink += b.vSink

      // Background void
      ctx.fillStyle = '#090909'
      ctx.fillRect(0, 0, width, height)

      const pondCx = width * 0.5
      const pondCy = height * 0.56
      const pondRx = Math.min(width * 0.44, 520)
      const pondRy = Math.min(height * 0.34, 280)

      // Basin floor (revealed as pond drains!)
      ctx.save()
      ctx.beginPath()
      ctx.ellipse(pondCx, pondCy, pondRx, pondRy, 0, 0, Math.PI * 2)
      ctx.fillStyle = '#101010'
      ctx.fill()
      ctx.strokeStyle = 'rgba(255,255,255,0.08)'
      ctx.lineWidth = 2
      ctx.stroke()

      // Basin grid tiles & etched hidden message when drained
      ctx.clip()
      ctx.strokeStyle = 'rgba(255,255,255,0.035)'
      ctx.lineWidth = 1
      for (let gx = pondCx - pondRx; gx < pondCx + pondRx; gx += 44) {
        ctx.beginPath()
        ctx.moveTo(gx, pondCy - pondRy)
        ctx.lineTo(gx, pondCy + pondRy)
        ctx.stroke()
      }
      for (let gy = pondCy - pondRy; gy < pondCy + pondRy; gy += 44) {
        ctx.beginPath()
        ctx.moveTo(pondCx - pondRx, gy)
        ctx.lineTo(pondCx + pondRx, gy)
        ctx.stroke()
      }

      if (levelRatio < 0.7) {
        ctx.fillStyle = `rgba(229, 9, 47, ${0.42 * (1 - levelRatio)})`
        ctx.font = 'bold 28px "Archivo Black", Arial, sans-serif'
        ctx.textAlign = 'center'
        ctx.fillText('WRONG VEIN · 404 BASIN', pondCx, pondCy - pondRy * 0.48)
        ctx.font = 'bold 12px Arimo, sans-serif'
        ctx.fillStyle = `rgba(255,255,255,${0.35 * (1 - levelRatio)})`
        ctx.fillText(`ATTEMPTED PATH: ${location.pathname.toUpperCase()}`, pondCx, pondCy + pondRy * 0.56)
      }

      // Blood pond liquid fill scaled by pondLevel
      if (levelRatio > 0.02) {
        const curRx = pondRx * (0.35 + 0.65 * levelRatio)
        const curRy = pondRy * (0.35 + 0.65 * levelRatio)

        const pondGrad = ctx.createRadialGradient(
          pondCx - curRx * 0.15,
          pondCy - curRy * 0.15,
          20,
          pondCx,
          pondCy,
          curRx
        )
        pondGrad.addColorStop(0, `rgba(175, 10, 38, ${0.9 * levelRatio})`)
        pondGrad.addColorStop(0.55, `rgba(92, 4, 20, ${0.95 * levelRatio})`)
        pondGrad.addColorStop(0.88, `rgba(42, 2, 10, ${0.98 * levelRatio})`)
        pondGrad.addColorStop(1, 'rgba(18, 1, 5, 0.4)')

        ctx.beginPath()
        const steps = 64
        for (let i = 0; i <= steps; i++) {
          const ang = (i / steps) * Math.PI * 2
          const wobble =
            Math.sin(ang * 5 + t * 1.3) * 6 * levelRatio +
            Math.cos(ang * 3 - t * 0.9) * 5 * levelRatio
          const px = pondCx + Math.cos(ang) * (curRx + wobble)
          const py = pondCy + Math.sin(ang) * (curRy + wobble * 0.65)
          if (i === 0) ctx.moveTo(px, py)
          else ctx.lineTo(px, py)
        }
        ctx.closePath()
        ctx.fillStyle = pondGrad
        ctx.fill()

        ctx.strokeStyle = `rgba(229, 9, 47, ${0.4 * levelRatio})`
        ctx.lineWidth = 2
        ctx.stroke()

        // Ambient blood caustics
        for (let k = 0; k < 3; k++) {
          const cxOffset = Math.sin(t * 0.5 + k * 2.1) * curRx * 0.35
          const cyOffset = Math.cos(t * 0.4 + k * 1.7) * curRy * 0.25
          const sheen = ctx.createRadialGradient(
            pondCx + cxOffset,
            pondCy + cyOffset,
            4,
            pondCx + cxOffset,
            pondCy + cyOffset,
            90
          )
          sheen.addColorStop(0, `rgba(229, 9, 47, ${0.18 * levelRatio})`)
          sheen.addColorStop(1, 'rgba(229, 9, 47, 0)')
          ctx.fillStyle = sheen
          ctx.beginPath()
          ctx.arc(pondCx + cxOffset, pondCy + cyOffset, 90, 0, Math.PI * 2)
          ctx.fill()
        }
      }

      // Draw dead body in the pond
      drawDeadBody(pondCx, pondCy, t, levelRatio)

      // Draw floating forensic buoys
      s.buoys.forEach((buoy, idx) => {
        buoy.vx *= 0.95
        buoy.vy *= 0.95
        buoy.rx = Math.max(-0.4, Math.min(0.4, buoy.rx + buoy.vx))
        buoy.ry = Math.max(-0.28, Math.min(0.28, buoy.ry + buoy.vy))
        const bx = pondCx + buoy.rx * pondRx * 1.6 + Math.sin(t * 1.5 + idx) * 4
        const by = pondCy + buoy.ry * pondRy * 1.6 + Math.cos(t * 1.3 + idx) * 4

        ctx.save()
        ctx.translate(bx, by)
        ctx.rotate(buoy.rot + Math.sin(t * 1.8 + idx) * 0.06)
        ctx.fillStyle = '#1C1C1C'
        ctx.strokeStyle = 'rgba(229, 9, 47, 0.7)'
        ctx.lineWidth = 1.5
        ctx.beginPath()
        ctx.roundRect(-28, -11, 56, 22, 6)
        ctx.fill()
        ctx.stroke()

        ctx.fillStyle = '#fff'
        ctx.font = 'bold 9px Arimo, sans-serif'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(buoy.label, 0, 0)
        ctx.restore()
      })

      // Update & draw ripples
      for (let i = s.ripples.length - 1; i >= 0; i--) {
        const rp = s.ripples[i]
        rp.r += rp.speed
        rp.alpha *= 0.975
        if (rp.r >= rp.maxR || rp.alpha < 0.03) {
          s.ripples.splice(i, 1)
          continue
        }
        ctx.strokeStyle = `rgba(255, 80, 108, ${rp.alpha * Math.max(0.2, levelRatio)})`
        ctx.lineWidth = 1.4
        ctx.beginPath()
        ctx.ellipse(rp.x, rp.y, rp.r, rp.r * 0.56, 0, 0, Math.PI * 2)
        ctx.stroke()
      }

      // Update & draw rising bubbles
      for (let i = s.bubbles.length - 1; i >= 0; i--) {
        const bb = s.bubbles[i]
        bb.y += bb.vy
        bb.alpha -= 0.012
        if (bb.alpha <= 0) {
          s.bubbles.splice(i, 1)
          continue
        }
        ctx.fillStyle = `rgba(255, 160, 175, ${bb.alpha})`
        ctx.beginPath()
        ctx.arc(bb.x, bb.y, bb.r, 0, Math.PI * 2)
        ctx.fill()
      }

      // Update & draw splash droplets
      for (let i = s.droplets.length - 1; i >= 0; i--) {
        const d = s.droplets[i]
        d.x += d.vx
        d.y += d.vy
        d.vy += 0.18
        d.alpha -= 0.03
        if (d.alpha <= 0) {
          s.droplets.splice(i, 1)
          continue
        }
        ctx.fillStyle = `rgba(229, 9, 47, ${d.alpha})`
        ctx.beginPath()
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2)
        ctx.fill()
      }

      ctx.restore()

      // Forensic flashlight / UV spotlight overlay
      if (s.flashlight && s.mouseX > 0 && s.mouseY > 0) {
        const darkMask = ctx.createRadialGradient(s.mouseX, s.mouseY, 40, s.mouseX, s.mouseY, 240)
        darkMask.addColorStop(0, 'rgba(229, 9, 47, 0.08)')
        darkMask.addColorStop(0.55, 'rgba(9, 9, 9, 0.45)')
        darkMask.addColorStop(1, 'rgba(9, 9, 9, 0.88)')
        ctx.fillStyle = darkMask
        ctx.fillRect(0, 0, width, height)

        // Hidden clue text only visible inside flashlight beam
        const distCenter = Math.hypot(s.mouseX - pondCx, s.mouseY - pondCy)
        if (distCenter < 260) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.55)'
          ctx.font = 'bold 11px Arimo, sans-serif'
          ctx.textAlign = 'center'
          ctx.fillText('FORENSIC SCAN: ROUTE NOT FOUND · VITALS 0', s.mouseX, s.mouseY - 26)
        }
      }

      animationId = requestAnimationFrame(render)
    }

    animationId = requestAnimationFrame(render)
    return () => {
      cancelAnimationFrame(animationId)
      window.removeEventListener('resize', resize)
    }
  }, [location.pathname])

  function handlePointerMove(e) {
    const rect = canvasRef.current?.getBoundingClientRect()
    if (!rect) return
    const x = e.clientX - rect.left
    const y = e.clientY - rect.top
    stateRef.current.mouseX = x
    stateRef.current.mouseY = y

    const now = performance.now()
    if (now - stateRef.current.lastRippleAt > 65) {
      stateRef.current.lastRippleAt = now
      spawnRipple(x, y, 65, 1.8, 0.45)
    }
  }

  function handlePointerDown(e) {
    const canvas = canvasRef.current
    if (!canvas) return
    const rect = canvas.getBoundingClientRect()
    const x = e.clientX - rect.left
    const y = e.clientY - rect.top

    spawnRipple(x, y, 140, 2.8, 0.9)
    spawnSplash(x, y, 14)

    const pondCx = rect.width * 0.5
    const pondCy = rect.height * 0.56
    const b = stateRef.current.body
    const bodyX = pondCx + b.xOffset
    const bodyY = pondCy + b.yOffset
    const distToBody = Math.hypot(x - bodyX, y - bodyY)

    if (distToBody < 130) {
      b.vSink += 2.2
      b.vx += ((bodyX - x) / Math.max(20, distToBody)) * 2.5
      b.vy += ((bodyY - y) / Math.max(20, distToBody)) * 2.0
      b.vAngle += (x < bodyX ? 1 : -1) * 0.045
      setPokeCount((c) => {
        const next = c + 1
        setForensicNote(FORENSIC_NOTES[next % FORENSIC_NOTES.length])
        return next
      })
      triggerEcgSpike()
    }

    // Knock nearby buoys
    const pondRx = Math.min(rect.width * 0.44, 520)
    const pondRy = Math.min(rect.height * 0.34, 280)
    stateRef.current.buoys.forEach((buoy) => {
      const bx = pondCx + buoy.rx * pondRx * 1.6
      const by = pondCy + buoy.ry * pondRy * 1.6
      if (Math.hypot(x - bx, y - by) < 70) {
        buoy.vx += ((bx - x) / 1400)
        buoy.vy += ((by - y) / 900)
      }
    })
  }

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-black text-white select-none">
      {/* Interactive Full-Viewport Blood Pond Canvas */}
      <canvas
        ref={canvasRef}
        onPointerMove={handlePointerMove}
        onPointerDown={handlePointerDown}
        className="absolute inset-0 h-full w-full cursor-crosshair touch-none"
      />

      {/* Top Navigation & Forensic HUD */}
      <div className="relative z-10 pointer-events-none flex min-h-screen flex-col justify-between p-4 sm:p-8 max-w-[1200px] mx-auto">
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div className="pointer-events-auto">
            <Link
              to="/"
              className="inline-flex items-center gap-2 font-display text-xl leading-7"
            >
              <i className="size-3 bg-red rounded-[0_50%_50%_50%] -rotate-45" aria-hidden="true" />
              BloodBridge
            </Link>
            <div className="mt-3 inline-flex items-center gap-2 rounded-full border border-red/40 bg-black/75 px-3 py-1 text-xs font-bold uppercase tracking-[.08em] text-grey backdrop-blur-xs">
              <span className="size-2 rounded-full bg-red animate-blink" />
              Evidence: <span className="text-white">{location.pathname}</span>
            </div>
          </div>

          {/* Live Flatline / ECG Monitor Widget */}
          <div className="pointer-events-auto rounded-2xl border border-white/15 bg-black/80 px-4 py-3 backdrop-blur-xs min-w-[230px]">
            <div className="flex items-center justify-between gap-3 text-[11px] font-bold uppercase tracking-[.08em] text-grey">
              <span className="flex items-center gap-1.5 text-red">
                <Activity className="size-3.5" />
                Vital Monitor
              </span>
              <span className="text-white">{isSpiking ? 'ARTIFACT!' : '0 BPM'}</span>
            </div>
            <svg viewBox="0 0 180 34" className="mt-1.5 h-7 w-full" fill="none">
              <path
                d={
                  isSpiking
                    ? 'M0 17 H55 L64 5 L72 30 L80 12 L88 17 H180'
                    : 'M0 17 H180'
                }
                stroke="#E5092F"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <p className="mt-1 text-[11px] text-grey leading-snug max-w-[240px]">
              {forensicNote}
              {pokeCount > 0 && <span className="ml-1 text-white">({pokeCount} pokes)</span>}
            </p>
          </div>
        </header>

        {/* Center 404 Copy (pointer-events-none so user can splash & poke the pond freely!) */}
        <div className="my-auto py-8 text-center pointer-events-none">
          <p className="font-display text-[clamp(64px,15vw,152px)] leading-none tracking-[-0.03em] text-white/90 drop-shadow-[0_6px_32px_rgba(229,9,47,0.5)]">
            4<span className="text-red">0</span>4
          </p>
          <h1 className="mt-2 font-display text-2xl sm:text-3xl">
            Body found in the blood pond. Page wasn&rsquo;t.
          </h1>
          <p className="mx-auto mt-2 max-w-md text-sm text-grey">
            Click anywhere to splash, poke the floating body to check vitals, or use the forensic controls below.
          </p>
        </div>

        {/* Bottom Interactive Forensic Toolbar + Escape CTAs */}
        <footer className="flex flex-wrap items-center justify-between gap-4">
          <div className="pointer-events-auto flex flex-wrap items-center gap-2 rounded-2xl border border-white/15 bg-black/80 p-2 backdrop-blur-xs">
            <button
              type="button"
              onClick={() => setRainEnabled((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition cursor-pointer ${
                rainEnabled ? 'bg-red text-white' : 'bg-card text-grey hover:text-white'
              }`}
            >
              <CloudRain className="size-3.5" />
              Crimson Rain
            </button>

            <button
              type="button"
              onClick={() => setFlashlight((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition cursor-pointer ${
                flashlight ? 'bg-red text-white' : 'bg-card text-grey hover:text-white'
              }`}
            >
              <Flashlight className="size-3.5" />
              UV Beam
            </button>

            <button
              type="button"
              onClick={triggerShockwave}
              className="inline-flex items-center gap-1.5 rounded-xl bg-card px-3 py-2 text-xs font-bold text-white transition hover:bg-red cursor-pointer"
            >
              <Waves className="size-3.5" />
              Shockwave
            </button>

            <label className="inline-flex items-center gap-2 rounded-xl bg-card px-3 py-2 text-xs font-bold text-grey">
              <Droplets className="size-3.5 text-red" />
              <span>Pond {pondLevel}%</span>
              <input
                type="range"
                min={0}
                max={100}
                value={pondLevel}
                onChange={(e) => setPondLevel(Number(e.target.value))}
                className="w-20 accent-red cursor-pointer"
                aria-label="Blood pond level"
              />
            </label>

            <button
              type="button"
              onClick={toggleSound}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition cursor-pointer ${
                soundEnabled ? 'bg-red text-white' : 'bg-card text-grey hover:text-white'
              }`}
              title="Toggle flatline monitor sound"
            >
              {soundEnabled ? <Volume2 className="size-3.5" /> : <VolumeX className="size-3.5" />}
              {soundEnabled ? 'Flatline Audio' : 'Muted'}
            </button>

            <button
              type="button"
              onClick={resetPond}
              className="inline-flex items-center gap-1.5 rounded-xl bg-card px-3 py-2 text-xs font-bold text-grey transition hover:text-white cursor-pointer"
              title="Reset pond"
            >
              <RotateCcw className="size-3.5" />
              Reset
            </button>
          </div>

          <div className="pointer-events-auto flex flex-wrap items-center gap-3">
            <Link
              to="/"
              className="inline-flex items-center gap-2 rounded-full bg-red px-5 py-3 text-sm font-bold text-white shadow-[0_0_0_1px_rgba(229,9,47,.35),0_0_24px_rgba(229,9,47,.25)] transition hover:bg-red-dark"
            >
              <Home className="size-4" />
              Return to BloodBridge
            </Link>
            <Link
              to="/register"
              className="inline-flex items-center rounded-full border border-white/20 bg-black/75 px-5 py-3 text-sm font-bold text-white backdrop-blur-xs transition hover:border-red"
            >
              Become a donor
            </Link>
          </div>
        </footer>
      </div>
    </div>
  )
}
