import { useCallback, useEffect, useRef, useState } from 'react'

export interface CapturedRect {
  left: number
  top: number
  width: number
  height: number
}

interface CmdSceneProps {
  onAcceptYes: (yesRect: CapturedRect | null) => void
}

const PROMPT_TEXT = 'SHALL WE BEGIN?'
const YES_TEXT = '> /YES'
const NO_TEXT = '/NO'

const PROMPT_CHAR_MS = 72 // 15 chars -> 1080ms (~1.1s)
const OPTIONS_DELAY_MS = 280 // ~0.28s pause after title completes
const OPTIONS_FADE_MS = 500 // ~0.5s smooth fade-in
const ESCAPE_TRANSITION_MS = 400
const ESCAPE_COOLDOWN_MS = 420
const ESCAPE_PROXIMITY_PX = 34
const MAX_ESCAPES = 4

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
const MORPH_STEP_MS = 70 // 11 steps -> 770ms gradual morph
const NICE_TRY_HOLD_MS = 1000 // 1.0s hold
const NICE_TRY_FADE_MS = 400 // 0.4s smooth fade-out
const PEEK_WAIT_MS = 2600 // ~2.6s fixed interval between peek cycles
const PEEK_SLIDE_IN_MS = 720
const PEEK_WIGGLE_MS = 1100
const PEEK_SLIDE_OUT_MS = 620
const PEEK_FLEE_MS = 150 // rapid 150ms snap retreat when chased
const PEEK_PROXIMITY_PX = 110

const VIEWPORT_MARGIN_PX = 40

type NoPhase =
  | 'inline'
  | 'escaping'
  | 'morphing'
  | 'nice_try'
  | 'fading_out'
  | 'waiting_peek'
  | 'peek_init'
  | 'peek_in'
  | 'peek_wiggle'
  | 'peek_out'
  | 'peek_flee'
  | 'done'

export function CmdScene({ onAcceptYes }: CmdSceneProps) {
  const [typedPrompt, setTypedPrompt] = useState('')
  const [optionsVisible, setOptionsVisible] = useState(false)
  const [evasionReady, setEvasionReady] = useState(false)

  const [noPhase, setNoPhase] = useState<NoPhase>('inline')
  const [noText, setNoText] = useState(NO_TEXT)
  const [noPos, setNoPos] = useState<{ x: number; y: number } | null>(null)
  const [noAnimateMove, setNoAnimateMove] = useState(false)
  const [noOpacity, setNoOpacity] = useState(1)
  const [peekSide, setPeekSide] = useState<'left' | 'right'>('right')

  const titleRef = useRef<HTMLDivElement | null>(null)
  const yesRef = useRef<HTMLButtonElement | null>(null)
  const inlineNoRef = useRef<HTMLButtonElement | null>(null)
  const floatingNoRef = useRef<HTMLButtonElement | null>(null)
  const peekTextRef = useRef<HTMLSpanElement | null>(null)

  const noPhaseRef = useRef<NoPhase>('inline')
  const escapeCountRef = useRef(0)
  const morphStartedRef = useRef(false)
  const lastEscapeTimeRef = useRef(0)
  const timersRef = useRef<number[]>([])
  const peekTimersRef = useRef<number[]>([])
  const rafsRef = useRef<number[]>([])

  useEffect(() => {
    noPhaseRef.current = noPhase
  }, [noPhase])

  const scheduleTimeout = useCallback((fn: () => void, delay: number) => {
    const id = window.setTimeout(fn, delay)
    timersRef.current.push(id)
    return id
  }, [])

  const schedulePeekTimeout = useCallback((fn: () => void, delay: number) => {
    const id = window.setTimeout(fn, delay)
    peekTimersRef.current.push(id)
    return id
  }, [])

  const clearPeekTimers = useCallback(() => {
    for (const id of peekTimersRef.current) {
      window.clearTimeout(id)
    }
    peekTimersRef.current = []
  }, [])

  const scheduleRaf = useCallback((fn: () => void) => {
    const id = window.requestAnimationFrame(fn)
    rafsRef.current.push(id)
    return id
  }, [])

  useEffect(() => {
    return () => {
      for (const id of timersRef.current) {
        window.clearTimeout(id)
      }
      for (const id of peekTimersRef.current) {
        window.clearTimeout(id)
      }
      for (const id of rafsRef.current) {
        window.cancelAnimationFrame(id)
      }
      timersRef.current = []
      peekTimersRef.current = []
      rafsRef.current = []
    }
  }, [])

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

  const scheduleNextPeek = useCallback(
    (delayMs: number) => {
      clearPeekTimers()
      noPhaseRef.current = 'waiting_peek'
      setNoPhase('waiting_peek')

      schedulePeekTimeout(() => {
        if (noPhaseRef.current !== 'waiting_peek') return
        const chosenSide: 'left' | 'right' = Math.random() > 0.5 ? 'right' : 'left'
        setPeekSide(chosenSide)
        noPhaseRef.current = 'peek_init'
        setNoPhase('peek_init')

        scheduleRaf(() => {
          scheduleRaf(() => {
            if (noPhaseRef.current !== 'peek_init') return
            noPhaseRef.current = 'peek_in'
            setNoPhase('peek_in')

            schedulePeekTimeout(() => {
              if (noPhaseRef.current !== 'peek_in') return
              noPhaseRef.current = 'peek_wiggle'
              setNoPhase('peek_wiggle')

              schedulePeekTimeout(() => {
                if (noPhaseRef.current !== 'peek_wiggle') return
                noPhaseRef.current = 'peek_out'
                setNoPhase('peek_out')

                schedulePeekTimeout(() => {
                  if (noPhaseRef.current !== 'peek_out') return
                  scheduleNextPeek(PEEK_WAIT_MS)
                }, PEEK_SLIDE_OUT_MS + 30)
              }, PEEK_WIGGLE_MS)
            }, PEEK_SLIDE_IN_MS + 30)
          })
        })
      }, delayMs)
    },
    [clearPeekTimers, schedulePeekTimeout, scheduleRaf]
  )

  const triggerPeekFlee = useCallback(() => {
    const phase = noPhaseRef.current
    if (phase !== 'peek_in' && phase !== 'peek_wiggle') return

    clearPeekTimers()
    noPhaseRef.current = 'peek_flee'
    setNoPhase('peek_flee')

    schedulePeekTimeout(() => {
      if (noPhaseRef.current !== 'peek_flee') return
      scheduleNextPeek(PEEK_WAIT_MS)
    }, PEEK_FLEE_MS + 30)
  }, [clearPeekTimers, scheduleNextPeek, schedulePeekTimeout])

  const startMorphAndPeekSequence = useCallback(() => {
    if (morphStartedRef.current) return
    morphStartedRef.current = true

    noPhaseRef.current = 'morphing'
    setNoPhase('morphing')

    // Gradual transformation /NO -> NICE TRY (~770ms)
    for (let i = 1; i < MORPH_SEQUENCE.length; i++) {
      const stepText = MORPH_SEQUENCE[i]
      const stepOpacity =
        i <= 3 ? Math.max(0.45, 1 - i * 0.16) : Math.min(1, 0.55 + (i - 3) * 0.08)
      scheduleTimeout(() => {
        setNoText(stepText)
        setNoOpacity(stepOpacity)
      }, i * MORPH_STEP_MS)
    }

    const morphDoneAt = (MORPH_SEQUENCE.length - 1) * MORPH_STEP_MS

    // Hold NICE TRY for 1.0s (evasion stays active!)
    scheduleTimeout(() => {
      noPhaseRef.current = 'nice_try'
      setNoPhase('nice_try')
      setNoText('NICE TRY')
      setNoOpacity(1)
    }, morphDoneAt)

    // Smooth fade-out over 0.4s (evasion still active until vanished!)
    const fadeStartAt = morphDoneAt + NICE_TRY_HOLD_MS
    scheduleTimeout(() => {
      noPhaseRef.current = 'fading_out'
      setNoPhase('fading_out')
      setNoOpacity(0)
    }, fadeStartAt)

    const vanishedAt = fadeStartAt + NICE_TRY_FADE_MS
    scheduleTimeout(() => {
      scheduleNextPeek(PEEK_WAIT_MS)
    }, vanishedAt)
  }, [scheduleNextPeek, scheduleTimeout])

  const triggerEscape = useCallback(
    (cursorX: number, cursorY: number) => {
      const phase = noPhaseRef.current
      const canEvade =
        phase === 'inline' ||
        phase === 'escaping' ||
        phase === 'morphing' ||
        phase === 'nice_try' ||
        phase === 'fading_out'
      if (!canEvade) return

      const now = performance.now()
      if (now - lastEscapeTimeRef.current < ESCAPE_COOLDOWN_MS) return
      lastEscapeTimeRef.current = now

      const activeBtn =
        phase === 'inline' ? inlineNoRef.current : floatingNoRef.current
      if (!activeBtn) return

      const btnRect = activeBtn.getBoundingClientRect()
      const titleRect = titleRef.current?.getBoundingClientRect()
      const yesRect = yesRef.current?.getBoundingClientRect()

      const nextCount = escapeCountRef.current + 1
      escapeCountRef.current = nextCount
      const shouldStartMorph = !morphStartedRef.current && nextCount >= MAX_ESCAPES
      const reserveNiceTryWidth =
        shouldStartMorph ||
        morphStartedRef.current ||
        phase === 'morphing' ||
        phase === 'nice_try' ||
        phase === 'fading_out'

      const targetWidth = reserveNiceTryWidth
        ? Math.max(btnRect.width, 260)
        : Math.max(btnRect.width, 96)
      const targetHeight = Math.max(btnRect.height, 48)

      const minX = VIEWPORT_MARGIN_PX
      const maxX = Math.max(minX, window.innerWidth - targetWidth - VIEWPORT_MARGIN_PX)
      const minY = VIEWPORT_MARGIN_PX
      const maxY = Math.max(minY, window.innerHeight - targetHeight - VIEWPORT_MARGIN_PX)

      let nextX = minX
      let nextY = minY

      const overlapsRect = (
        x: number,
        y: number,
        w: number,
        h: number,
        rect: DOMRect | undefined,
        pad: number
      ) => {
        if (!rect) return false
        return (
          x < rect.right + pad &&
          x + w > rect.left - pad &&
          y < rect.bottom + pad &&
          y + h > rect.top - pad
        )
      }

      for (let attempt = 0; attempt < 40; attempt++) {
        const candX = minX + Math.random() * (maxX - minX)
        const candY = minY + Math.random() * (maxY - minY)

        const candCx = candX + targetWidth * 0.5
        const candCy = candY + targetHeight * 0.5

        const distCursor = Math.hypot(candCx - cursorX, candCy - cursorY)
        const distPrev = Math.hypot(
          candCx - (btnRect.left + btnRect.width * 0.5),
          candCy - (btnRect.top + btnRect.height * 0.5)
        )

        const hitsTitle = overlapsRect(candX, candY, targetWidth, targetHeight, titleRect, 24)
        const hitsYes = overlapsRect(candX, candY, targetWidth, targetHeight, yesRect, 32)

        nextX = candX
        nextY = candY

        if (distCursor > 210 && distPrev > 160 && !hitsTitle && !hitsYes) {
          break
        }
      }

      const roundedNext = { x: Math.round(nextX), y: Math.round(nextY) }

      if (phase === 'inline') {
        setNoAnimateMove(false)
        setNoPos({ x: Math.round(btnRect.left), y: Math.round(btnRect.top) })
        noPhaseRef.current = 'escaping'
        setNoPhase('escaping')

        scheduleRaf(() => {
          scheduleRaf(() => {
            setNoAnimateMove(true)
            setNoPos(roundedNext)
          })
        })
      } else {
        setNoAnimateMove(true)
        setNoPos(roundedNext)
      }

      if (shouldStartMorph) {
        scheduleTimeout(() => {
          startMorphAndPeekSequence()
        }, 220)
      }
    },
    [scheduleRaf, scheduleTimeout, startMorphAndPeekSequence]
  )

  // Global proximity listener for both floating /NO (including NICE TRY) and peeking /NO reflex
  useEffect(() => {
    if (!evasionReady) return

    const handlePointerMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      const phase = noPhaseRef.current

      // Active escape reflex while peeking from screen edge
      if (phase === 'peek_in' || phase === 'peek_wiggle') {
        const peekEl = peekTextRef.current
        if (!peekEl) return
        const rect = peekEl.getBoundingClientRect()
        const dx = Math.max(rect.left - e.clientX, 0, e.clientX - rect.right)
        const dy = Math.max(rect.top - e.clientY, 0, e.clientY - rect.bottom)
        if (Math.hypot(dx, dy) <= PEEK_PROXIMITY_PX) {
          triggerPeekFlee()
        }
        return
      }

      // Active evasion during /NO and NICE TRY until completely vanished
      const canEvade =
        phase === 'inline' ||
        phase === 'escaping' ||
        phase === 'morphing' ||
        phase === 'nice_try' ||
        phase === 'fading_out'
      if (!canEvade) return

      const activeBtn =
        phase === 'inline' ? inlineNoRef.current : floatingNoRef.current
      if (!activeBtn) return

      const rect = activeBtn.getBoundingClientRect()
      const dx = Math.max(rect.left - e.clientX, 0, e.clientX - rect.right)
      const dy = Math.max(rect.top - e.clientY, 0, e.clientY - rect.bottom)

      if (Math.hypot(dx, dy) <= ESCAPE_PROXIMITY_PX) {
        triggerEscape(e.clientX, e.clientY)
      }
    }

    window.addEventListener('pointermove', handlePointerMove, { passive: true })
    return () => {
      window.removeEventListener('pointermove', handlePointerMove)
    }
  }, [evasionReady, triggerEscape, triggerPeekFlee])

  const showFloatingNo =
    noPos !== null &&
    (noPhase === 'escaping' ||
      noPhase === 'morphing' ||
      noPhase === 'nice_try' ||
      noPhase === 'fading_out')

  const showPeek =
    noPhase === 'peek_init' ||
    noPhase === 'peek_in' ||
    noPhase === 'peek_wiggle' ||
    noPhase === 'peek_out' ||
    noPhase === 'peek_flee'

  const getPeekTransform = () => {
    if (peekSide === 'right') {
      if (noPhase === 'peek_in' || noPhase === 'peek_wiggle') {
        return 'translate3d(44%, -50%, 0)'
      }
      return 'translate3d(105%, -50%, 0)'
    }
    if (noPhase === 'peek_in' || noPhase === 'peek_wiggle') {
      return 'translate3d(-44%, -50%, 0)'
    }
    return 'translate3d(-105%, -50%, 0)'
  }

  const getPeekTransition = () => {
    if (noPhase === 'peek_init') return 'none'
    if (noPhase === 'peek_flee') {
      return `transform ${PEEK_FLEE_MS}ms cubic-bezier(0.2, 0, 1, 1)`
    }
    if (noPhase === 'peek_out') {
      return `transform ${PEEK_SLIDE_OUT_MS}ms cubic-bezier(0.55, 0, 1, 0.45)`
    }
    return `transform ${PEEK_SLIDE_IN_MS}ms cubic-bezier(0.22, 1, 0.36, 1)`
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
            if (evasionReady && noPhase === 'inline') {
              triggerEscape(e.clientX, e.clientY)
            }
          }}
          onPointerDown={(e) => {
            if (evasionReady && noPhase === 'inline') {
              e.preventDefault()
              triggerEscape(e.clientX, e.clientY)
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
            visibility: noPhase === 'inline' ? 'visible' : 'hidden',
            pointerEvents: noPhase === 'inline' && optionsVisible ? 'auto' : 'none',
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

      {/* Gliding /NO and NICE TRY (evasion stays active until fully vanished) */}
      {showFloatingNo && noPos && (
        <button
          ref={floatingNoRef}
          type="button"
          onPointerEnter={(e) => {
            triggerEscape(e.clientX, e.clientY)
          }}
          onPointerDown={(e) => {
            e.preventDefault()
            triggerEscape(e.clientX, e.clientY)
          }}
          style={{
            position: 'fixed',
            left: 0,
            top: 0,
            transform: `translate3d(${noPos.x}px, ${noPos.y}px, 0)`,
            transition: [
              noAnimateMove
                ? `transform ${ESCAPE_TRANSITION_MS}ms cubic-bezier(0.22, 1, 0.36, 1)`
                : 'none',
              noPhase === 'fading_out'
                ? `opacity ${NICE_TRY_FADE_MS}ms ease-out`
                : 'opacity 140ms ease-out',
            ]
              .filter((v) => v !== 'none')
              .join(', '),
            opacity: noOpacity,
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
            willChange: 'transform, opacity',
            zIndex: 10,
          }}
        >
          {noText}
        </button>
      )}

      {/* Side-edge half-clipped peek with rapid escape reflex if chased */}
      {showPeek && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            overflow: 'hidden',
            pointerEvents: 'none',
            zIndex: 12,
          }}
        >
          <div
            style={{
              position: 'fixed',
              top: '56%',
              right: peekSide === 'right' ? 0 : undefined,
              left: peekSide === 'left' ? 0 : undefined,
              transform: getPeekTransform(),
              transition: getPeekTransition(),
              willChange: 'transform',
              pointerEvents:
                noPhase === 'peek_in' || noPhase === 'peek_wiggle' ? 'auto' : 'none',
            }}
            onPointerEnter={triggerPeekFlee}
            onPointerDown={(e) => {
              e.preventDefault()
              triggerPeekFlee()
            }}
          >
            <span
              ref={peekTextRef}
              className={
                noPhase === 'peek_wiggle'
                  ? peekSide === 'right'
                    ? 'no-peek-wiggle-right'
                    : 'no-peek-wiggle-left'
                  : undefined
              }
              style={{
                display: 'inline-block',
                fontFamily: "'Doto', sans-serif",
                fontWeight: 700,
                fontSize: 'clamp(1.7rem, 4.2vw, 3.8rem)',
                lineHeight: 1,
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
