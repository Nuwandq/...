import { useEffect, useRef, type MutableRefObject } from 'react'

export type ScenePhase = 'intro' | 'hyperspace' | 'step2_done'

interface HyperspaceCanvasProps {
  phase: ScenePhase
  chargeRef: MutableRefObject<number>
  onHyperspaceComplete: () => void
}

interface Star3D {
  x: number
  y: number
  z: number
  speedMult: number
  sizeBias: number
  brightness: number
  startColor: string
  endColor: string
  isGradient: boolean
}

const STAR_COUNT = 420
const Z_MAX = 1.6
const Z_MIN = 0.012
const CORE_MIN_RADIUS_PX = 12
const CORE_MAX_RADIUS_PX = 45

const SURGE_START_MS = 300
const SCANLINE_START_MS = 300
const EVAC_START_MS = 780
const SCANLINE_END_MS = 780
const VACUUM_START_MS = 950
const TOTAL_DURATION_MS = 1150

const NEON_PALETTE: ReadonlyArray<{
  start: string
  end: string
  isGradient: boolean
}> = [
  // Pure solid neon streaks
  { start: '#00F5FF', end: '#00F5FF', isGradient: false },
  { start: '#FF007A', end: '#FF007A', isGradient: false },
  { start: '#D8FF00', end: '#D8FF00', isGradient: false },
  { start: '#FF3300', end: '#FF3300', isGradient: false },
  { start: '#2952FF', end: '#2952FF', isGradient: false },
  // High-contrast two-color chromatic gradient strips
  { start: '#2952FF', end: '#00F5FF', isGradient: true },
  { start: '#FF007A', end: '#FF3300', isGradient: true },
  { start: '#00F5FF', end: '#D8FF00', isGradient: true },
  { start: '#FF3300', end: '#D8FF00', isGradient: true },
  { start: '#FF007A', end: '#00F5FF', isGradient: true },
  { start: '#2952FF', end: '#FF007A', isGradient: true },
]

function spawnStar(z: number): Star3D {
  const angle = Math.random() * Math.PI * 2
  // Spawn directly behind and around READY??? (12px - 45px screen radius at z = Z_MAX)
  const spawnScreenRadius =
    CORE_MIN_RADIUS_PX + Math.random() * (CORE_MAX_RADIUS_PX - CORE_MIN_RADIUS_PX)
  const r3d = spawnScreenRadius * Z_MAX
  const swatch = NEON_PALETTE[Math.floor(Math.random() * NEON_PALETTE.length)]

  return {
    x: Math.cos(angle) * r3d,
    y: Math.sin(angle) * r3d,
    z,
    speedMult: 0.85 + Math.random() * 0.55,
    sizeBias: Math.random(),
    brightness: 0.78 + Math.random() * 0.22,
    startColor: swatch.start,
    endColor: swatch.end,
    isGradient: swatch.isGradient,
  }
}

function createStarfield(): Star3D[] {
  const stars: Star3D[] = []
  for (let i = 0; i < STAR_COUNT; i++) {
    const z = 0.08 + Math.random() * (Z_MAX - 0.08)
    stars.push(spawnStar(z))
  }
  return stars
}

function createScanlinePattern(ctx: CanvasRenderingContext2D): CanvasPattern | null {
  const patternCanvas = document.createElement('canvas')
  patternCanvas.width = 2
  patternCanvas.height = 2
  const pCtx = patternCanvas.getContext('2d')
  if (!pCtx) return null

  pCtx.clearRect(0, 0, 2, 2)
  pCtx.fillStyle = 'rgba(0, 0, 0, 0.35)'
  pCtx.fillRect(0, 1, 2, 1)

  return ctx.createPattern(patternCanvas, 'repeat')
}

function easeInCubicExpo(t: number): number {
  if (t <= 0) return 0
  if (t >= 1) return 1
  return 0.5 * (t * t * t) + 0.5 * Math.pow(2, 8 * t - 8)
}

export function HyperspaceCanvas({
  phase,
  chargeRef,
  onHyperspaceComplete,
}: HyperspaceCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const phaseRef = useRef<ScenePhase>(phase)
  const onCompleteRef = useRef(onHyperspaceComplete)
  const hyperspaceStartRef = useRef<number | null>(null)
  const completedRef = useRef(false)
  const starsRef = useRef<Star3D[]>([])

  useEffect(() => {
    onCompleteRef.current = onHyperspaceComplete
  }, [onHyperspaceComplete])

  useEffect(() => {
    phaseRef.current = phase
    if (phase === 'hyperspace') {
      hyperspaceStartRef.current = performance.now()
      completedRef.current = false
    } else if (phase === 'intro') {
      hyperspaceStartRef.current = null
      completedRef.current = false
      starsRef.current = createStarfield()
    }
  }, [phase])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d', { alpha: false })
    if (!ctx) return

    let width = window.innerWidth
    let height = window.innerHeight
    let dpr = window.devicePixelRatio || 1
    const scanlinePattern = createScanlinePattern(ctx)

    starsRef.current = createStarfield()

    const handleResize = () => {
      width = window.innerWidth
      height = window.innerHeight
      dpr = window.devicePixelRatio || 1
      canvas.width = Math.floor(width * dpr)
      canvas.height = Math.floor(height * dpr)
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    handleResize()
    window.addEventListener('resize', handleResize)

    let rafId = 0
    let lastTime = performance.now()

    const drawNeonStreak = (
      x1: number,
      y1: number,
      x2: number,
      y2: number,
      star: Star3D,
      beamWidth: number,
      alpha: number
    ) => {
      if (alpha <= 0.005) return

      let strokeStyle: string | CanvasGradient = star.startColor
      if (star.isGradient) {
        const grad = ctx.createLinearGradient(x1, y1, x2, y2)
        grad.addColorStop(0, star.startColor)
        grad.addColorStop(1, star.endColor)
        strokeStyle = grad
      }

      // 1. Self-colored neon glow under-pass at 35% opacity (no whiteout)
      ctx.strokeStyle = strokeStyle
      ctx.lineWidth = beamWidth * 2.7
      ctx.globalAlpha = Math.min(0.35, alpha * 0.35)
      ctx.beginPath()
      ctx.moveTo(x1, y1)
      ctx.lineTo(x2, y2)
      ctx.stroke()

      // 2. Pure saturated neon core stroke (zero white)
      ctx.lineWidth = beamWidth
      ctx.globalAlpha = Math.min(1, alpha)
      ctx.beginPath()
      ctx.moveTo(x1, y1)
      ctx.lineTo(x2, y2)
      ctx.stroke()
    }

    const render = (now: number) => {
      const dt = Math.min(50, Math.max(1, now - lastTime))
      lastTime = now

      const currentPhase = phaseRef.current
      const cx = width * 0.5
      const cy = height * 0.5
      const maxDist = Math.hypot(cx, cy)
      const stars = starsRef.current

      ctx.globalCompositeOperation = 'source-over'

      if (currentPhase === 'step2_done') {
        ctx.globalAlpha = 1
        ctx.fillStyle = '#000000'
        ctx.fillRect(0, 0, width, height)
        rafId = requestAnimationFrame(render)
        return
      }

      if (currentPhase === 'intro') {
        const charge = Math.max(0, Math.min(1, chargeRef.current))
        ctx.globalAlpha = 1

        if (charge <= 0.003) {
          ctx.fillStyle = '#000000'
          ctx.fillRect(0, 0, width, height)
          rafId = requestAnimationFrame(render)
          return
        }

        const introFade = 1 - Math.pow(1 - 0.28, dt / 16.6667)
        ctx.fillStyle = `rgba(0, 0, 0, ${introFade.toFixed(4)})`
        ctx.fillRect(0, 0, width, height)

        const speed = (0.00025 + charge * charge * 0.00145) * dt
        const tailLag = 0.03 + charge * 0.11
        const masterAlpha = charge * charge * 0.58

        ctx.lineCap = 'round'

        for (let i = 0; i < stars.length; i++) {
          const s = stars[i]
          s.z -= speed * s.speedMult

          if (s.z <= Z_MIN) {
            const fresh = spawnStar(Z_MAX)
            s.x = fresh.x
            s.y = fresh.y
            s.z = fresh.z
            s.startColor = fresh.startColor
            s.endColor = fresh.endColor
            s.isGradient = fresh.isGradient
            continue
          }

          const tailZ = Math.min(Z_MAX, s.z + tailLag * s.speedMult)
          const x1 = cx + s.x / tailZ
          const y1 = cy + s.y / tailZ
          const x2 = cx + s.x / s.z
          const y2 = cy + s.y / s.z

          if (
            (x1 < -60 || x1 > width + 60 || y1 < -60 || y1 > height + 60) &&
            (x2 < -60 || x2 > width + 60 || y2 < -60 || y2 > height + 60)
          ) {
            const fresh = spawnStar(Z_MAX)
            s.x = fresh.x
            s.y = fresh.y
            s.z = fresh.z
            s.startColor = fresh.startColor
            s.endColor = fresh.endColor
            s.isGradient = fresh.isGradient
            continue
          }

          const len = Math.hypot(x2 - x1, y2 - y1)
          if (len < 0.6) continue

          const depthNorm = Math.max(0, Math.min(1, 1 - (s.z - Z_MIN) / (Z_MAX - Z_MIN)))
          const birthFade = Math.min(1, (Z_MAX - s.z) / 0.16)
          const alpha = masterAlpha * birthFade * (0.45 + depthNorm * 0.55) * s.brightness
          const w = 0.8 + Math.pow(depthNorm, 1.6) * 1.6

          drawNeonStreak(x1, y1, x2, y2, s, w, alpha)
        }

        rafId = requestAnimationFrame(render)
        return
      }

      // Phase === 'hyperspace'
      const startTime = hyperspaceStartRef.current ?? now
      const elapsed = now - startTime

      if (elapsed >= TOTAL_DURATION_MS) {
        ctx.globalAlpha = 1
        ctx.fillStyle = '#000000'
        ctx.fillRect(0, 0, width, height)
        if (!completedRef.current) {
          completedRef.current = true
          onCompleteRef.current()
        }
        rafId = requestAnimationFrame(render)
        return
      }

      // 950ms - 1150ms: exact 200ms pure #000000 vacuum
      if (elapsed >= VACUUM_START_MS) {
        ctx.globalAlpha = 1
        ctx.fillStyle = '#000000'
        ctx.fillRect(0, 0, width, height)
        rafId = requestAnimationFrame(render)
        return
      }

      // Crisp motion trail overlay: rgba(0, 0, 0, 0.28) during warp,
      // tightening smoothly between 885ms and 950ms into pure #000000
      ctx.globalAlpha = 1
      let trailFadeBase = 0.28
      if (elapsed > 885) {
        const cleanT = Math.min(1, (elapsed - 885) / (VACUUM_START_MS - 885))
        trailFadeBase = 0.28 + cleanT * cleanT * 0.72
      }
      const frameTrailAlpha =
        trailFadeBase >= 0.995
          ? 1
          : 1 - Math.pow(1 - trailFadeBase, dt / 16.6667)
      ctx.fillStyle = `rgba(0, 0, 0, ${frameTrailAlpha.toFixed(4)})`
      ctx.fillRect(0, 0, width, height)

      const isRamp = elapsed < SURGE_START_MS
      const isEvac = elapsed >= EVAC_START_MS

      // 0-300ms: exponential climb (t^3 / Ease-In-Expo)
      // 300-780ms: WHIP SURGE jump to maximum beam speed
      // 780-950ms: stop spawning & evacuate every beam cleanly off-screen in 170ms
      let zSpeedPerMs: number
      let tailLagBase: number
      let warpEnergy: number

      if (isRamp) {
        const rampT = easeInCubicExpo(elapsed / SURGE_START_MS)
        zSpeedPerMs = 0.00065 + rampT * 0.00215
        tailLagBase = 0.07 + rampT * 0.17
        warpEnergy = 0.55 + rampT * 0.4
      } else if (!isEvac) {
        const surgeKick = Math.min(1, (elapsed - SURGE_START_MS) / 45)
        zSpeedPerMs = 0.0032 + surgeKick * 0.0068
        tailLagBase = 0.24 + surgeKick * 0.34
        warpEnergy = 0.95 + surgeKick * 0.05
      } else {
        const evacT = Math.min(1, (elapsed - EVAC_START_MS) / (VACUUM_START_MS - EVAC_START_MS))
        zSpeedPerMs = 0.0175 + evacT * 0.009
        tailLagBase = 0.56 * (1 - evacT * 0.28)
        warpEnergy = 1
      }

      const zStepBase = zSpeedPerMs * dt
      const edgeLimit = maxDist * 1.25

      ctx.lineCap = 'round'

      for (let i = 0; i < stars.length; i++) {
        const s = stars[i]

        if (s.z < -2) continue

        s.z -= zStepBase * s.speedMult
        const tailZ = s.z + tailLagBase * s.speedMult

        if (tailZ <= Z_MIN) {
          if (!isEvac) {
            const fresh = spawnStar(Z_MAX)
            s.x = fresh.x
            s.y = fresh.y
            s.z = fresh.z
            s.startColor = fresh.startColor
            s.endColor = fresh.endColor
            s.isGradient = fresh.isGradient
          } else {
            s.z = -3
          }
          continue
        }

        const clampedTailZ = Math.min(Z_MAX, tailZ)
        const x1 = cx + s.x / clampedTailZ
        const y1 = cy + s.y / clampedTailZ

        const tailDist = Math.hypot(x1 - cx, y1 - cy)
        if (tailDist > edgeLimit) {
          if (!isEvac) {
            const fresh = spawnStar(Z_MAX)
            s.x = fresh.x
            s.y = fresh.y
            s.z = fresh.z
            s.startColor = fresh.startColor
            s.endColor = fresh.endColor
            s.isGradient = fresh.isGradient
          } else {
            s.z = -3
          }
          continue
        }

        let x2: number
        let y2: number
        if (s.z > Z_MIN) {
          x2 = cx + s.x / s.z
          y2 = cy + s.y / s.z
        } else {
          const rLen = Math.hypot(s.x, s.y) || 1
          x2 = cx + (s.x / rLen) * edgeLimit
          y2 = cy + (s.y / rLen) * edgeLimit
        }

        const segLen = Math.hypot(x2 - x1, y2 - y1)
        if (segLen < 0.6) continue

        const clampedHeadZ = Math.max(Z_MIN, s.z)
        const depthNorm = Math.max(0, Math.min(1, 1 - (clampedHeadZ - Z_MIN) / (Z_MAX - Z_MIN)))
        const headDist = Math.min(edgeLimit, Math.hypot(x2 - cx, y2 - cy))
        const edgeNorm = Math.min(1, headDist / maxDist)
        const proximity = Math.min(1, depthNorm * 0.65 + edgeNorm * 0.45)

        // Perspective thickening: 0.8px near core -> 4.5px near outer edges
        const beamWidth = 0.8 + Math.pow(proximity, 1.75) * (3.2 + s.sizeBias * 0.5)

        const birthFade = Math.min(1, (Z_MAX - clampedTailZ + 0.08) / 0.14)
        const alpha = warpEnergy * birthFade * (0.62 + proximity * 0.38) * s.brightness

        drawNeonStreak(x1, y1, x2, y2, s, beamWidth, alpha)
      }

      // Horizontal CRT scanlines every 2px (rgba(0, 0, 0, 0.35)) ONLY during peak (300ms - 780ms)
      if (
        elapsed >= SCANLINE_START_MS &&
        elapsed <= SCANLINE_END_MS &&
        scanlinePattern
      ) {
        ctx.globalAlpha = 1
        ctx.fillStyle = scanlinePattern
        ctx.fillRect(0, 0, width, height)
      }

      rafId = requestAnimationFrame(render)
    }

    rafId = requestAnimationFrame(render)

    return () => {
      cancelAnimationFrame(rafId)
      window.removeEventListener('resize', handleResize)
    }
  }, [chargeRef])

  return (
    <canvas
      ref={canvasRef}
      style={{
        position: 'fixed',
        inset: 0,
        width: '100vw',
        height: '100vh',
        display: 'block',
        pointerEvents: 'none',
      }}
    />
  )
}
