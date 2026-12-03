import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'

export interface CapturedRect {
  left: number
  top: number
  width: number
  height: number
}

interface CmdSceneProps {
  onAcceptYes: (yesRect: CapturedRect | null) => void
}

type ScreenEdge = 'left' | 'right' | 'top' | 'bottom'

interface EdgePlacement {
  edge: ScreenEdge
  coordPx: number
  /** 21.5% - 23.5% outside viewport edge (76.5% - 78.5% cleanly inside) */
  clipPct: number
}

type Phase1State =
  | 'inline'
  | 'bouncing'
  | 'morphing'
  | 'nice_try_hold'
  | 'nice_try_exit'
  | 'phase2'

type Phase2State =
  | 'inactive'
  | 'waiting'
  | 'edge_init'
  | 'edge_peek'
  | 'edge_retract'

const PROMPT_TEXT = 'SHALL WE BEGIN?'
const YES_TEXT = '> /YES'
const NO_TEXT = '/NO'

const PROMPT_CHAR_MS = 72 // 15 chars -> 1080ms (~1.1s)
const OPTIONS_DELAY_MS = 280 // ~0.28s pause after title completes
const OPTIONS_FADE_MS = 500 // ~0.5s smooth fade-in

// Phase 1 constants (strictly 100% in-screen)
const PHASE1_PROXIMITY_PX = 100
const PHASE1_SPRING_MS = 380
const PHASE1_COOLDOWN_MS = 380
const PHASE1_MARGIN_RATIO = 0.1 // minimum 10% margin from all 4 screen edges
const PHASE1_MIN_DIST_PX = 160 // minimum 160px jump from previous position
const PHASE1_MAX_ESCAPES = 4 // 4 in-screen escapes -> 5th approach triggers NICE TRY

const MORPH_SEQUENCE = [
  '/NO',
  '/N',
  '/',
  '',
  'N',
  'NI',
  'NIC',
  'NICE',
  'NICE ',
  'NICE T',
  'NICE TR',
  'NICE TRY',
]
const MORPH_STEP_MS = 68 // ~748ms erase /NO & type NICE TRY
const NICE_TRY_HOLD_MS = 1300 // ~1.3s hold after typing completes
const NICE_TRY_EXIT_MS = 260 // sharp vertical CRT collapse

// Phase 2 constants (edge-peek ONLY after Phase 1 NICE TRY completely exits)
const PHASE2_INITIAL_DELAY_MS = 1200 // 1.2s pause after NICE TRY disappears
const PHASE2_PROXIMITY_PX = 95 // ~95px chase trigger on peeking /NO
const PHASE2_EMERGE_MS = 360 // spring emergence from edge
const PHASE2_ARRIVAL_LOCK_MS = 300
const PHASE2_RETRACT_MS = 160 // fast ~160ms retreat off edge
const PHASE2_MIN_REAPPEAR_MS = 800 // ~800ms - 1400ms random delay before next edge
const PHASE2_MAX_REAPPEAR_MS = 1400

const ALL_EDGES: ReadonlyArray<ScreenEdge> = ['left', 'right', 'top', 'bottom']

export function CmdScene({ onAcceptYes }: CmdSceneProps) {
  const [typedPrompt, setTypedPrompt] = useState('')
  const [optionsVisible, setOptionsVisible] = useState(false)
  const [evasionReady, setEvasionReady] = useState(false)

  // Phase 1 state (in-screen escapes + NICE TRY)
  const [phase1, setPhase1] = useState<Phase1State>('inline')
  const [phase1Text, setPhase1Text] = useState(NO_TEXT)
  const [phase1Pos, setPhase1Pos] = useState<{ x: number; y: number } | null>(null)
  const [phase1Animate, setPhase1Animate] = useState(false)

  // Phase 2 state (4-edge clipped peek loop)
  const [phase2, setPhase2] = useState<Phase2State>('inactive')
  const [edgePlacement, setEdgePlacement] = useState<EdgePlacement | null>(null)

  const titleRef = useRef<HTMLDivElement | null>(null)
  const yesRef = useRef<HTMLButtonElement | null>(null)
  const inlineNoRef = useRef<HTMLButtonElement | null>(null)
  const floatingNoRef = useRef<HTMLButtonElement | null>(null)
  const edgeNoRef = useRef<HTMLSpanElement | null>(null)

  const phase1Ref = useRef<Phase1State>('inline')
  const phase2Ref = useRef<Phase2State>('inactive')
  const escapeCountRef = useRef(0)
  const morphStartedRef = useRef(false)
  const lastPhase1JumpRef = useRef(0)
  const phase2ArmedRef = useRef(false)
  const prevEdgeRef = useRef<EdgePlacement | null>(null)
  const lastCursorRef = useRef<{ x: number; y: number } | null>(null)

  const timersRef = useRef<number[]>([])
  const rafsRef = useRef<number[]>([])

  useEffect(() => {
    phase1Ref.current = phase1
  }, [phase1])

  useEffect(() => {
    phase2Ref.current = phase2
  }, [phase2])

  const clearAllTimers = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id)
    }
    for (const id of rafsRef.current) {
      window.cancelAnimationFrame(id)
    }
    timersRef.current = []
    rafsRef.current = []
  }, [])

  const scheduleTimeout = useCallback((fn: () => void, delay: number) => {
    const id = window.setTimeout(fn, delay)
    timersRef.current.push(id)
    return id
  }, [])

  const scheduleRaf = useCallback((fn: () => void) => {
    const id = window.requestAnimationFrame(fn)
    rafsRef.current.push(id)
    return id
  }, [])

  useEffect(() => {
    return () => {
      clearAllTimers()
    }
  }, [clearAllTimers])

  // Entrance: ~1.08s typewriter -> 0.28s pause -> 0.5s options fade-in
  useEffect(() => {
    let cancelled = false
    const localTimers: number[] = []

    const later = (fn: () => void, ms: number) => {
      const id = window.setTimeout(() => {
        if (!cancelled) fn()
      }, ms)
      localTimers.push(id)
    }

    let t = 50
    for (let i = 1; i <= PROMPT_TEXT.length; i++) {
      const slice = PROMPT_TEXT.slice(0, i)
      later(() => setTypedPrompt(slice), t)
      t += PROMPT_CHAR_MS
    }

    const revealTime = t + OPTIONS_DELAY_MS
    later(() => setOptionsVisible(true), revealTime)
    later(() => setEvasionReady(true), revealTime + 260)

    return () => {
      cancelled = true
      for (const id of localTimers) {
        window.clearTimeout(id)
      }
    }
  }, [])

  // ---------------------------------------------------------------------------
  // PHASE 1: STRICTLY IN-SCREEN SAFE POSITIONING (>= 10% margin, >= 160px jump)
  // ---------------------------------------------------------------------------
  const pickPhase1SafePos = useCallback(
    (
      elemW: number,
      elemH: number,
      prevCenter: { x: number; y: number } | null,
      cursor: { x: number; y: number } | null
    ): { x: number; y: number } => {
      const vw = window.innerWidth
      const vh = window.innerHeight

      const marginX = vw * PHASE1_MARGIN_RATIO
      const marginY = vh * PHASE1_MARGIN_RATIO

      const minX = marginX
      const maxX = Math.max(minX, vw - elemW - marginX)
      const minY = marginY
      const maxY = Math.max(minY, vh - elemH - marginY)

      const titleRect = titleRef.current?.getBoundingClientRect()
      const yesRect = yesRef.current?.getBoundingClientRect()
      const pad = 36

      const overlaps = (
        x: number,
        y: number,
        w: number,
        h: number,
        rect: DOMRect | undefined
      ) => {
        if (!rect) return false
        return (
          x < rect.right + pad &&
          x + w > rect.left - pad &&
          y < rect.bottom + pad &&
          y + h > rect.top - pad
        )
      }

      let bestFallback: { x: number; y: number; score: number } | null = null

      for (let attempt = 0; attempt < 120; attempt++) {
        const candX = minX + Math.random() * (maxX - minX)
        const candY = minY + Math.random() * (maxY - minY)

        if (
          overlaps(candX, candY, elemW, elemH, titleRect) ||
          overlaps(candX, candY, elemW, elemH, yesRect)
        ) {
          continue
        }

        const candCx = candX + elemW * 0.5
        const candCy = candY + elemH * 0.5

        const distPrev = prevCenter
          ? Math.hypot(candCx - prevCenter.x, candCy - prevCenter.y)
          : Infinity
        const distCursor = cursor
          ? Math.hypot(candCx - cursor.x, candCy - cursor.y)
          : Infinity

        if (distPrev >= PHASE1_MIN_DIST_PX && distCursor >= 180) {
          return { x: Math.round(candX), y: Math.round(candY) }
        }

        const score = Math.min(distPrev, 360) + Math.min(distCursor, 300)
        if (!bestFallback || score > bestFallback.score) {
          bestFallback = { x: candX, y: candY, score }
        }
      }

      return bestFallback
        ? { x: Math.round(bestFallback.x), y: Math.round(bestFallback.y) }
        : { x: Math.round(minX), y: Math.round(minY) }
    },
    []
  )

  // ---------------------------------------------------------------------------
  // PHASE 2: 4-EDGE RANDOM PEEK POSITIONING (20%-25% clipped outside, 75%-80% inside)
  // ---------------------------------------------------------------------------
  const pickPhase2Edge = useCallback((): EdgePlacement => {
    const vw = window.innerWidth
    const vh = window.innerHeight
    const prev = prevEdgeRef.current

    const inlineRect = inlineNoRef.current?.getBoundingClientRect()
    const elemW = Math.max(inlineRect?.width ?? 110, 96)
    const elemH = Math.max(inlineRect?.height ?? 56, 48)

    const titleRect = titleRef.current?.getBoundingClientRect()
    const yesRect = yesRef.current?.getBoundingClientRect()
    const pad = 40

    const overlaps = (
      x: number,
      y: number,
      w: number,
      h: number,
      rect: DOMRect | undefined
    ) => {
      if (!rect) return false
      return (
        x < rect.right + pad &&
        x + w > rect.left - pad &&
        y < rect.bottom + pad &&
        y + h > rect.top - pad
      )
    }

    // Never repeat the same edge consecutively
    const candidateEdges = ALL_EDGES.filter((e) => e !== prev?.edge)
    const shuffled = [...candidateEdges].sort(() => Math.random() - 0.5)

    for (const edge of shuffled) {
      const isVerticalEdge = edge === 'left' || edge === 'right'
      // 21.5% - 23.5% clipped outside -> 76.5% - 78.5% inside, stays within 20%-25% during head-shake
      const clipPct = 21.5 + Math.random() * 2.0

      const minCoord = isVerticalEdge
        ? Math.max(28, vh * 0.08)
        : Math.max(28, vw * 0.08)
      const maxCoord = isVerticalEdge
        ? Math.max(minCoord, vh - elemH - Math.max(28, vh * 0.08))
        : Math.max(minCoord, vw - elemW - Math.max(28, vw * 0.08))

      for (let attempt = 0; attempt < 40; attempt++) {
        const coordPx = minCoord + Math.random() * (maxCoord - minCoord)

        // Never repeat the same alignment band along the axis
        if (prev && Math.abs(coordPx - prev.coordPx) < 120) {
          continue
        }

        let boxX = 0
        let boxY = 0
        if (edge === 'left') {
          boxX = -(elemW * (clipPct / 100))
          boxY = coordPx
        } else if (edge === 'right') {
          boxX = vw - elemW * (1 - clipPct / 100)
          boxY = coordPx
        } else if (edge === 'top') {
          boxX = coordPx
          boxY = -(elemH * (clipPct / 100))
        } else {
          boxX = coordPx
          boxY = vh - elemH * (1 - clipPct / 100)
        }

        if (
          overlaps(boxX, boxY, elemW, elemH, titleRect) ||
          overlaps(boxX, boxY, elemW, elemH, yesRect)
        ) {
          continue
        }

        const cursor = lastCursorRef.current
        if (cursor) {
          const visCx = Math.max(0, Math.min(vw, boxX + elemW * 0.5))
          const visCy = Math.max(0, Math.min(vh, boxY + elemH * 0.5))
          if (Math.hypot(visCx - cursor.x, visCy - cursor.y) < 175) {
            continue
          }
        }

        const chosen: EdgePlacement = {
          edge,
          coordPx: Math.round(coordPx),
          clipPct: Number(clipPct.toFixed(1)),
        }
        prevEdgeRef.current = chosen
        return chosen
      }
    }

    const fallbackEdge = shuffled[0]
    const isVertical = fallbackEdge === 'left' || fallbackEdge === 'right'
    const fallback: EdgePlacement = {
      edge: fallbackEdge,
      coordPx: Math.round(isVertical ? vh * 0.14 : vw * 0.12),
      clipPct: 22.5,
    }
    prevEdgeRef.current = fallback
    return fallback
  }, [])

  const schedulePhase2Peek = useCallback(
    (delayMs: number) => {
      phase2ArmedRef.current = false
      phase2Ref.current = 'waiting'
      setPhase2('waiting')

      scheduleTimeout(() => {
        if (phase1Ref.current !== 'phase2' || phase2Ref.current !== 'waiting') return

        const nextEdge = pickPhase2Edge()
        setEdgePlacement(nextEdge)
        phase2Ref.current = 'edge_init'
        setPhase2('edge_init')

        scheduleRaf(() => {
          scheduleRaf(() => {
            if (phase2Ref.current !== 'edge_init') return
            phase2Ref.current = 'edge_peek'
            setPhase2('edge_peek')

            scheduleTimeout(() => {
              if (phase2Ref.current === 'edge_peek') {
                phase2ArmedRef.current = true
              }
            }, PHASE2_ARRIVAL_LOCK_MS)
          })
        })
      }, delayMs)
    },
    [pickPhase2Edge, scheduleRaf, scheduleTimeout]
  )

  const handlePhase2Retreat = useCallback(() => {
    if (!phase2ArmedRef.current || phase2Ref.current !== 'edge_peek') return

    phase2ArmedRef.current = false
    phase2Ref.current = 'edge_retract'
    setPhase2('edge_retract')

    scheduleTimeout(() => {
      if (phase2Ref.current !== 'edge_retract') return
      const nextWait =
        PHASE2_MIN_REAPPEAR_MS +
        Math.random() * (PHASE2_MAX_REAPPEAR_MS - PHASE2_MIN_REAPPEAR_MS)
      schedulePhase2Peek(Math.round(nextWait))
    }, PHASE2_RETRACT_MS + 20)
  }, [schedulePhase2Peek, scheduleTimeout])

  // ---------------------------------------------------------------------------
  // PHASE 1: NICE TRY MORPH -> 1.3s HOLD -> SHARP EXIT -> HANDOFF TO PHASE 2
  // ---------------------------------------------------------------------------
  const startNiceTrySequence = useCallback(() => {
    if (morphStartedRef.current) return
    morphStartedRef.current = true

    phase1Ref.current = 'morphing'
    setPhase1('morphing')

    // Erase /NO and type NICE TRY letter by letter in electric purple #B026FF
    for (let i = 1; i < MORPH_SEQUENCE.length; i++) {
      const stepText = MORPH_SEQUENCE[i]
      scheduleTimeout(() => {
        setPhase1Text(stepText)
      }, i * MORPH_STEP_MS)
    }

    const morphDoneAt = (MORPH_SEQUENCE.length - 1) * MORPH_STEP_MS

    scheduleTimeout(() => {
      if (phase1Ref.current !== 'morphing') return
      phase1Ref.current = 'nice_try_hold'
      setPhase1('nice_try_hold')
      setPhase1Text('NICE TRY')
    }, morphDoneAt)

    // ~1.3s after NICE TRY finishes typing -> sharp vertical CRT exit -> Phase 2
    const exitStartAt = morphDoneAt + NICE_TRY_HOLD_MS
    scheduleTimeout(() => {
      phase1Ref.current = 'nice_try_exit'
      setPhase1('nice_try_exit')
    }, exitStartAt)

    scheduleTimeout(() => {
      phase1Ref.current = 'phase2'
      setPhase1('phase2')
      // Begin Phase 2 ONLY after Phase 1 NICE TRY has completely vanished (+ 1.2s pause)
      schedulePhase2Peek(PHASE2_INITIAL_DELAY_MS)
    }, exitStartAt + NICE_TRY_EXIT_MS + 20)
  }, [schedulePhase2Peek, scheduleTimeout])

  const handlePhase1Chase = useCallback(
    (cursorX: number, cursorY: number) => {
      const p1 = phase1Ref.current
      if (
        p1 !== 'inline' &&
        p1 !== 'bouncing' &&
        p1 !== 'morphing' &&
        p1 !== 'nice_try_hold'
      ) {
        return
      }

      const now = performance.now()
      if (now - lastPhase1JumpRef.current < PHASE1_COOLDOWN_MS) return
      lastPhase1JumpRef.current = now

      const activeBtn =
        p1 === 'inline' ? inlineNoRef.current : floatingNoRef.current
      if (!activeBtn) return

      const btnRect = activeBtn.getBoundingClientRect()
      const prevCenter = {
        x: btnRect.left + btnRect.width * 0.5,
        y: btnRect.top + btnRect.height * 0.5,
      }

      // 5th approach (after 4 completed in-screen escapes): trigger NICE TRY in a safe in-screen spot
      if (p1 === 'bouncing' && escapeCountRef.current >= PHASE1_MAX_ESCAPES && !morphStartedRef.current) {
        const niceTryW = Math.max(btnRect.width * 2.65, 290)
        const niceTryH = Math.max(btnRect.height, 48)
        const safePos = pickPhase1SafePos(niceTryW, niceTryH, prevCenter, {
          x: cursorX,
          y: cursorY,
        })

        setPhase1Animate(true)
        setPhase1Pos(safePos)
        startNiceTrySequence()
        return
      }

      // Continued in-screen escape while NICE TRY is typing or holding
      if (p1 === 'morphing' || p1 === 'nice_try_hold') {
        const niceTryW = Math.max(btnRect.width, 290)
        const niceTryH = Math.max(btnRect.height, 48)
        const safePos = pickPhase1SafePos(niceTryW, niceTryH, prevCenter, {
          x: cursorX,
          y: cursorY,
        })

        setPhase1Animate(true)
        setPhase1Pos(safePos)
        return
      }

      // Escapes 1, 2, 3, 4: strictly 100% inside screen with spring bounce
      const nextCount = escapeCountRef.current + 1
      escapeCountRef.current = nextCount

      const elemW = Math.max(btnRect.width, 96)
      const elemH = Math.max(btnRect.height, 48)
      const safePos = pickPhase1SafePos(elemW, elemH, prevCenter, {
        x: cursorX,
        y: cursorY,
      })

      if (p1 === 'inline') {
        setPhase1Animate(false)
        setPhase1Pos({ x: Math.round(btnRect.left), y: Math.round(btnRect.top) })
        phase1Ref.current = 'bouncing'
        setPhase1('bouncing')

        scheduleRaf(() => {
          scheduleRaf(() => {
            setPhase1Animate(true)
            setPhase1Pos(safePos)
          })
        })
      } else {
        setPhase1Animate(true)
        setPhase1Pos(safePos)
      }
    },
    [pickPhase1SafePos, scheduleRaf, startNiceTrySequence]
  )

  // Global proximity listener cleanly separated by active phase
  useEffect(() => {
    if (!evasionReady) return

    const handlePointerMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      lastCursorRef.current = { x: e.clientX, y: e.clientY }

      // Phase 2 proximity (~95px on visible portion of edge-peeking /NO)
      if (phase1Ref.current === 'phase2') {
        if (!phase2ArmedRef.current || phase2Ref.current !== 'edge_peek') return
        const el = edgeNoRef.current
        if (!el) return
        const rect = el.getBoundingClientRect()
        const visLeft = Math.max(0, rect.left)
        const visRight = Math.min(window.innerWidth, rect.right)
        const visTop = Math.max(0, rect.top)
        const visBottom = Math.min(window.innerHeight, rect.bottom)
        if (visRight <= visLeft || visBottom <= visTop) return

        const dx = Math.max(visLeft - e.clientX, 0, e.clientX - visRight)
        const dy = Math.max(visTop - e.clientY, 0, e.clientY - visBottom)
        if (Math.hypot(dx, dy) <= PHASE2_PROXIMITY_PX) {
          handlePhase2Retreat()
        }
        return
      }

      // Phase 1 proximity (~100px on in-screen /NO and NICE TRY)
      const p1 = phase1Ref.current
      if (
        p1 !== 'inline' &&
        p1 !== 'bouncing' &&
        p1 !== 'morphing' &&
        p1 !== 'nice_try_hold'
      ) {
        return
      }

      const activeBtn =
        p1 === 'inline' ? inlineNoRef.current : floatingNoRef.current
      if (!activeBtn) return

      const rect = activeBtn.getBoundingClientRect()
      let prox = PHASE1_PROXIMITY_PX
      if (p1 === 'inline') {
        const yesRect = yesRef.current?.getBoundingClientRect()
        if (yesRect) {
          prox = Math.min(
            PHASE1_PROXIMITY_PX,
            Math.max(36, (yesRect.left - rect.right) * 0.45)
          )
        }
      }

      const dx = Math.max(rect.left - e.clientX, 0, e.clientX - rect.right)
      const dy = Math.max(rect.top - e.clientY, 0, e.clientY - rect.bottom)
      if (Math.hypot(dx, dy) <= prox) {
        handlePhase1Chase(e.clientX, e.clientY)
      }
    }

    window.addEventListener('pointermove', handlePointerMove, { passive: true })
    return () => {
      window.removeEventListener('pointermove', handlePointerMove)
    }
  }, [evasionReady, handlePhase1Chase, handlePhase2Retreat])

  // Render helpers for Phase 1
  const showPhase1Floating =
    phase1Pos !== null &&
    (phase1 === 'bouncing' ||
      phase1 === 'morphing' ||
      phase1 === 'nice_try_hold' ||
      phase1 === 'nice_try_exit')

  const isNiceTryPurple =
    phase1 === 'morphing' ||
    phase1 === 'nice_try_hold' ||
    phase1 === 'nice_try_exit'

  // Render helpers for Phase 2
  const showPhase2Edge =
    phase1 === 'phase2' &&
    edgePlacement !== null &&
    (phase2 === 'edge_init' || phase2 === 'edge_peek' || phase2 === 'edge_retract')

  const getPhase2Transform = (): string => {
    if (!edgePlacement) return 'translate3d(0, 0, 0)'
    const { edge, clipPct } = edgePlacement
    const peeking = phase2 === 'edge_peek'

    if (edge === 'left') {
      return peeking ? `translate3d(-${clipPct}%, 0, 0)` : 'translate3d(-118%, 0, 0)'
    }
    if (edge === 'right') {
      return peeking ? `translate3d(${clipPct}%, 0, 0)` : 'translate3d(118%, 0, 0)'
    }
    if (edge === 'top') {
      return peeking ? `translate3d(0, -${clipPct}%, 0)` : 'translate3d(0, -118%, 0)'
    }
    return peeking ? `translate3d(0, ${clipPct}%, 0)` : 'translate3d(0, 118%, 0)'
  }

  const getPhase2Transition = (): string => {
    if (phase2 === 'edge_init') return 'none'
    if (phase2 === 'edge_retract') {
      return `transform ${PHASE2_RETRACT_MS}ms cubic-bezier(0.55, 0, 1, 0.45)`
    }
    return `transform ${PHASE2_EMERGE_MS}ms cubic-bezier(0.34, 1.56, 0.64, 1)`
  }

  const getPhase2PositionStyle = (): CSSProperties => {
    if (!edgePlacement) return {}
    if (edgePlacement.edge === 'left') {
      return { left: 0, top: `${edgePlacement.coordPx}px` }
    }
    if (edgePlacement.edge === 'right') {
      return { right: 0, top: `${edgePlacement.coordPx}px` }
    }
    if (edgePlacement.edge === 'top') {
      return { top: 0, left: `${edgePlacement.coordPx}px` }
    }
    return { bottom: 0, left: `${edgePlacement.coordPx}px` }
  }

  const getPhase2ShakeClass = (): string | undefined => {
    if (!edgePlacement || phase2 !== 'edge_peek') return undefined
    if (edgePlacement.edge === 'left') return 'no-edge-shake-left'
    if (edgePlacement.edge === 'right') return 'no-edge-shake-right'
    if (edgePlacement.edge === 'top') return 'no-edge-shake-top'
    return 'no-edge-shake-bottom'
  }

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        width: '100vw',
        height: '100vh',
        overflow: 'hidden',
        backgroundColor: '#000000',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '0 4vw',
        userSelect: 'none',
        WebkitUserSelect: 'none',
      }}
    >
      {/* Scaled display title: clamp(2.2rem, 5.8vw, 5.2rem) */}
      <div
        ref={titleRef}
        style={{
          position: 'relative',
          fontFamily: "'Doto', sans-serif",
          fontWeight: 700,
          fontSize: 'clamp(2.2rem, 5.8vw, 5.2rem)',
          lineHeight: 1.05,
          color: '#FFFFFF',
          whiteSpace: 'nowrap',
          marginBottom: 'clamp(2rem, 5vh, 3.8rem)',
        }}
      >
        <span style={{ visibility: 'hidden' }}>{PROMPT_TEXT}</span>
        <span
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            whiteSpace: 'nowrap',
          }}
        >
          {typedPrompt}
        </span>
      </div>

      {/* Options row: /NO on left (#FFFFFF), inverted white-boxed > /YES on right */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          width: 'min(54vw, 660px)',
          maxWidth: '100%',
          opacity: optionsVisible ? 1 : 0,
          transition: `opacity ${OPTIONS_FADE_MS}ms ease-out`,
          pointerEvents: optionsVisible ? 'auto' : 'none',
        }}
      >
        <button
          ref={inlineNoRef}
          type="button"
          onPointerEnter={(e) => {
            if (evasionReady && phase1 === 'inline') {
              handlePhase1Chase(e.clientX, e.clientY)
            }
          }}
          onPointerDown={(e) => {
            if (evasionReady && phase1 === 'inline') {
              e.preventDefault()
              handlePhase1Chase(e.clientX, e.clientY)
            }
          }}
          style={{
            fontFamily: "'Doto', sans-serif",
            fontWeight: 700,
            fontSize: 'clamp(1.7rem, 4.2vw, 3.8rem)',
            lineHeight: 1,
            color: '#FFFFFF',
            background: 'transparent',
            border: 'none',
            padding: '0.12em 0.2em',
            whiteSpace: 'nowrap',
            userSelect: 'none',
            WebkitUserSelect: 'none',
            visibility: phase1 === 'inline' ? 'visible' : 'hidden',
            pointerEvents: phase1 === 'inline' && optionsVisible ? 'auto' : 'none',
          }}
        >
          {NO_TEXT}
        </button>

        <button
          ref={yesRef}
          type="button"
          className="yes-cmd-btn"
          disabled={!optionsVisible}
          onClick={() => {
            if (!optionsVisible) return
            const rect = yesRef.current?.getBoundingClientRect()
            onAcceptYes(
              rect
                ? {
                    left: rect.left,
                    top: rect.top,
                    width: rect.width,
                    height: rect.height,
                  }
                : null
            )
          }}
        >
          {YES_TEXT}
        </button>
      </div>

      {/* PHASE 1: Strictly in-screen spring-bouncing /NO & electric-purple NICE TRY */}
      {showPhase1Floating && phase1Pos && (
        <button
          ref={floatingNoRef}
          type="button"
          onPointerEnter={(e) => {
            handlePhase1Chase(e.clientX, e.clientY)
          }}
          onPointerDown={(e) => {
            e.preventDefault()
            handlePhase1Chase(e.clientX, e.clientY)
          }}
          style={{
            position: 'fixed',
            left: 0,
            top: 0,
            transform: `translate3d(${phase1Pos.x}px, ${phase1Pos.y}px, 0)`,
            transition: phase1Animate
              ? `transform ${PHASE1_SPRING_MS}ms cubic-bezier(0.34, 1.56, 0.64, 1)`
              : 'none',
            background: 'transparent',
            border: 'none',
            padding: '0.12em 0.2em',
            whiteSpace: 'nowrap',
            userSelect: 'none',
            WebkitUserSelect: 'none',
            willChange: 'transform',
            pointerEvents: phase1 === 'nice_try_exit' ? 'none' : 'auto',
            zIndex: 10,
          }}
        >
          <span
            className={phase1 === 'nice_try_exit' ? 'nice-try-crt-off' : undefined}
            style={{
              display: 'inline-block',
              fontFamily: "'Doto', sans-serif",
              fontWeight: 700,
              fontSize: 'clamp(1.7rem, 4.2vw, 3.8rem)',
              lineHeight: 1,
              color: isNiceTryPurple ? '#B026FF' : '#FFFFFF',
              textShadow: isNiceTryPurple
                ? '0 0 12px rgba(176, 38, 255, 0.7)'
                : 'none',
              transition: 'color 160ms ease, text-shadow 160ms ease',
              whiteSpace: 'nowrap',
            }}
          >
            {phase1Text}
          </span>
        </button>
      )}

      {/* PHASE 2: 4-edge clipped /NO head-shake loop (starts ONLY after Phase 1 NICE TRY vanishes) */}
      {showPhase2Edge && edgePlacement && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            width: '100vw',
            height: '100vh',
            overflow: 'hidden',
            pointerEvents: 'none',
            zIndex: 12,
          }}
        >
          <div
            style={{
              position: 'fixed',
              ...getPhase2PositionStyle(),
              transform: getPhase2Transform(),
              transition: getPhase2Transition(),
              willChange: 'transform',
              pointerEvents: phase2 === 'edge_peek' ? 'auto' : 'none',
            }}
            onPointerEnter={handlePhase2Retreat}
            onPointerDown={(e) => {
              e.preventDefault()
              handlePhase2Retreat()
            }}
          >
            <span
              ref={edgeNoRef}
              className={getPhase2ShakeClass()}
              style={{
                display: 'inline-block',
                fontFamily: "'Doto', sans-serif",
                fontWeight: 700,
                fontSize: 'clamp(1.7rem, 4.2vw, 3.8rem)',
                lineHeight: 0.9,
                padding: 0,
                color: '#FFFFFF',
                whiteSpace: 'nowrap',
                userSelect: 'none',
                WebkitUserSelect: 'none',
              }}
            >
              {NO_TEXT}
            </span>
          </div>
        </div>
      )}
    </div>
  )
}
