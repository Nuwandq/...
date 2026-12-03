import { useEffect, useRef, type MutableRefObject, type PointerEvent } from 'react'
import type { ScenePhase } from '../components/HyperspaceCanvas'

interface ReadySceneProps {
  phase: ScenePhase
  chargeRef: MutableRefObject<number>
  onTriggerHyperspace: () => void
}

const INTRO_DELAY_MS = 300
const BLINK_ON_MS = 550
const BLINK_OFF_MS = 450
const BLINK_CYCLE_MS = BLINK_ON_MS + BLINK_OFF_MS
const PROXIMITY_RADIUS_PX = 300
const BASE_LERP = 0.12
const CHARGE_DURATION_MS = 650
const DISCHARGE_DURATION_MS = 250
const LAUNCH_DURATION_MS = 360
const LAUNCH_TARGET_SCALE = 32
const LAUNCH_FADE_SCALE_THRESHOLD = 10

function easeInExpoZoom(t: number): number {
  if (t <= 0) return 0
  if (t >= 1) return 1
  return (Math.pow(2, 4.5 * t) - 1) / (Math.pow(2, 4.5) - 1)
}

export function ReadyScene({
  phase,
  chargeRef,
  onTriggerHyperspace,
}: ReadySceneProps) {
  const textRef = useRef<HTMLSpanElement | null>(null)
  const hitAreaRef = useRef<HTMLDivElement | null>(null)

  const phaseRef = useRef<ScenePhase>(phase)
  const onTriggerRef = useRef(onTriggerHyperspace)

  const mountTimeRef = useRef<number>(performance.now())
  const isVisibleRef = useRef<boolean>(false)
  const isHoveringRef = useRef<boolean>(false)
  const triggeredRef = useRef<boolean>(false)

  const pointerPosRef = useRef<{ x: number; y: number; active: boolean }>({
    x: -9999,
    y: -9999,
    active: false,
  })

  const currentScaleRef = useRef<number>(1)
  const chargeValRef = useRef<number>(0)
  const launchStartTimeRef = useRef<number | null>(null)
  const launchStartScaleRef = useRef<number>(2.3)

  useEffect(() => {
    onTriggerRef.current = onTriggerHyperspace
  }, [onTriggerHyperspace])

  useEffect(() => {
    phaseRef.current = phase
    if (phase === 'hyperspace') {
      launchStartTimeRef.current = performance.now()
      launchStartScaleRef.current = currentScaleRef.current
      triggeredRef.current = true
      isHoveringRef.current = false
      if (hitAreaRef.current) {
        hitAreaRef.current.style.pointerEvents = 'none'
      }
    }
  }, [phase])

  useEffect(() => {
    mountTimeRef.current = performance.now()
    isVisibleRef.current = false
    isHoveringRef.current = false
    triggeredRef.current = false
    currentScaleRef.current = 1
    chargeValRef.current = 0
    chargeRef.current = 0
    launchStartTimeRef.current = null

    const handlePointerMove = (e: globalThis.PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      pointerPosRef.current.x = e.clientX
      pointerPosRef.current.y = e.clientY
      pointerPosRef.current.active = true
    }

    const handlePointerLeaveWindow = () => {
      pointerPosRef.current.active = false
      isHoveringRef.current = false
    }

    window.addEventListener('pointermove', handlePointerMove, { passive: true })
    document.documentElement.addEventListener('mouseleave', handlePointerLeaveWindow)

    let rafId = 0
    let lastTime = performance.now()

    const tick = (now: number) => {
      const dt = Math.min(50, Math.max(1, now - lastTime))
      lastTime = now

      const textEl = textRef.current
      const hitEl = hitAreaRef.current
      const currentPhase = phaseRef.current

      if (currentPhase === 'intro') {
        const sinceMount = now - mountTimeRef.current

        if (sinceMount < INTRO_DELAY_MS) {
          if (textEl) {
            textEl.style.opacity = '0'
            textEl.style.transform = 'translate3d(0px, 0px, 0px) scale(1)'
          }
          if (hitEl) {
            hitEl.style.pointerEvents = 'none'
          }
          chargeRef.current = 0
          rafId = requestAnimationFrame(tick)
          return
        }

        if (!isVisibleRef.current) {
          isVisibleRef.current = true
          if (hitEl) {
            hitEl.style.pointerEvents = 'auto'
          }
        }

        // Update charge state (650ms charge up, 250ms discharge down)
        if (isHoveringRef.current) {
          chargeValRef.current = Math.min(
            1,
            chargeValRef.current + dt / CHARGE_DURATION_MS
          )
        } else if (chargeValRef.current > 0) {
          chargeValRef.current = Math.max(
            0,
            chargeValRef.current - dt / DISCHARGE_DURATION_MS
          )
        }

        const charge = chargeValRef.current
        chargeRef.current = charge

        // Proximity scale (300px radius -> 1.0x to 1.6x)
        let proximityScale = 1
        if (pointerPosRef.current.active) {
          const cx = window.innerWidth * 0.5
          const cy = window.innerHeight * 0.5
          const dist = Math.hypot(
            pointerPosRef.current.x - cx,
            pointerPosRef.current.y - cy
          )
          if (dist < PROXIMITY_RADIUS_PX) {
            const proximity = 1 - dist / PROXIMITY_RADIUS_PX
            proximityScale = 1 + proximity * 0.6
          }
        }

        // Target scale: proximity (1.0x..1.6x) or charge ramp (1.6x..2.3x)
        let targetScale = proximityScale
        if (isHoveringRef.current || charge > 0) {
          const chargeScale = 1.6 + charge * 0.7
          targetScale = isHoveringRef.current
            ? chargeScale
            : proximityScale + (chargeScale - proximityScale) * charge
        }

        // Frame-rate normalized lerp (~0.12 at 60fps)
        const lerpAlpha = 1 - Math.pow(1 - BASE_LERP, dt / 16.6667)
        currentScaleRef.current +=
          (targetScale - currentScaleRef.current) * lerpAlpha

        // Opacity: crisp binary CMD cursor blink (550ms ON / 450ms OFF), locked at 1 while charging
        const visibleElapsed = sinceMount - INTRO_DELAY_MS
        const blinkOn = (visibleElapsed % BLINK_CYCLE_MS) < BLINK_ON_MS
        const opacity = isHoveringRef.current || charge > 0 ? 1 : blinkOn ? 1 : 0

        // Micro jitter (1px -> 2px as charge climbs 0 -> 1)
        let jitterX = 0
        let jitterY = 0
        if (charge > 0.005) {
          const jitterAmp =
            charge < 0.08 ? (charge / 0.08) * 1.0 : 1.0 + ((charge - 0.08) / 0.92) * 1.0
          jitterX = (Math.random() * 2 - 1) * jitterAmp
          jitterY = (Math.random() * 2 - 1) * jitterAmp
        }

        if (textEl) {
          textEl.style.opacity = opacity.toFixed(4)
          textEl.style.transform = `translate3d(${jitterX.toFixed(2)}px, ${jitterY.toFixed(2)}px, 0px) scale(${currentScaleRef.current.toFixed(4)})`
        }

        // Trigger hyperspace immediately upon reaching 650ms full charge
        if (charge >= 1 && !triggeredRef.current) {
          triggeredRef.current = true
          onTriggerRef.current()
        }
      } else if (currentPhase === 'hyperspace') {
        const start = launchStartTimeRef.current ?? now
        const elapsed = now - start

        if (elapsed >= LAUNCH_DURATION_MS) {
          if (textEl) {
            textEl.style.opacity = '0'
            textEl.style.textShadow = 'none'
          }
        } else {
          const p = Math.max(0, Math.min(1, elapsed / LAUNCH_DURATION_MS))
          const eased = easeInExpoZoom(p)
          const startScale = launchStartScaleRef.current
          const scale = startScale + (LAUNCH_TARGET_SCALE - startScale) * eased
          const opacity =
            scale <= LAUNCH_FADE_SCALE_THRESHOLD
              ? 1
              : Math.max(
                  0,
                  1 -
                    Math.pow(
                      (scale - LAUNCH_FADE_SCALE_THRESHOLD) /
                        (LAUNCH_TARGET_SCALE - LAUNCH_FADE_SCALE_THRESHOLD),
                      0.85
                    )
                )

          if (textEl) {
            textEl.style.opacity = opacity.toFixed(4)
            textEl.style.textShadow = '0 0 14px rgba(176, 38, 255, 0.7)'
            textEl.style.transform = `translate3d(0px, 0px, 0px) scale(${scale.toFixed(4)})`
          }
        }
      }

      rafId = requestAnimationFrame(tick)
    }

    rafId = requestAnimationFrame(tick)

    return () => {
      cancelAnimationFrame(rafId)
      window.removeEventListener('pointermove', handlePointerMove)
      document.documentElement.removeEventListener('mouseleave', handlePointerLeaveWindow)
    }
  }, [chargeRef])

  const handlePointerEnter = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse') return
    if (phaseRef.current !== 'intro' || !isVisibleRef.current) return
    isHoveringRef.current = true
  }

  const handlePointerMoveHit = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse') return
    if (phaseRef.current !== 'intro' || !isVisibleRef.current) return
    isHoveringRef.current = true
  }

  const handlePointerLeave = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse') return
    isHoveringRef.current = false
  }

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (phaseRef.current !== 'intro' || !isVisibleRef.current) return
    if (e.pointerType === 'mouse' && e.button !== 0) return
    if (triggeredRef.current) return
    triggeredRef.current = true
    isHoveringRef.current = false
    onTriggerRef.current()
  }

  if (phase === 'step2_done') {
    return null
  }

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        pointerEvents: 'none',
        zIndex: 1,
      }}
    >
      <div
        ref={hitAreaRef}
        onPointerEnter={handlePointerEnter}
        onPointerMove={handlePointerMoveHit}
        onPointerLeave={handlePointerLeave}
        onPointerDown={handlePointerDown}
        style={{
          width: '120px',
          height: '60px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: 'pointer',
          pointerEvents: 'none',
          userSelect: 'none',
          WebkitUserSelect: 'none',
          touchAction: 'manipulation',
        }}
      >
        <span
          ref={textRef}
          style={{
            fontFamily: "'Doto', sans-serif",
            fontWeight: 700,
            fontSize: '14px',
            color: '#B026FF',
            userSelect: 'none',
            WebkitUserSelect: 'none',
            whiteSpace: 'nowrap',
            opacity: 0,
            willChange: 'transform, opacity',
            pointerEvents: 'none',
          }}
        >
          READY???
        </span>
      </div>
    </div>
  )
}
