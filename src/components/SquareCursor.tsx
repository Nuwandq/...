import { useEffect, useRef } from 'react'

const CURSOR_SIZE_PX = 8
const HALF_SIZE_PX = CURSOR_SIZE_PX / 2

export function SquareCursor() {
  const cursorRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const el = cursorRef.current
    if (!el) return

    const handlePointerMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') {
        el.style.opacity = '0'
        return
      }
      el.style.opacity = '1'
      el.style.transform = `translate3d(${e.clientX - HALF_SIZE_PX}px, ${e.clientY - HALF_SIZE_PX}px, 0)`
    }

    const handleMouseLeave = () => {
      el.style.opacity = '0'
    }

    const handleMouseEnter = (e: MouseEvent) => {
      el.style.opacity = '1'
      el.style.transform = `translate3d(${e.clientX - HALF_SIZE_PX}px, ${e.clientY - HALF_SIZE_PX}px, 0)`
    }

    window.addEventListener('pointermove', handlePointerMove, { passive: true })
    document.documentElement.addEventListener('mouseleave', handleMouseLeave)
    document.documentElement.addEventListener('mouseenter', handleMouseEnter)

    return () => {
      window.removeEventListener('pointermove', handlePointerMove)
      document.documentElement.removeEventListener('mouseleave', handleMouseLeave)
      document.documentElement.removeEventListener('mouseenter', handleMouseEnter)
    }
  }, [])

  return (
    <div
      ref={cursorRef}
      aria-hidden="true"
      style={{
        position: 'fixed',
        left: 0,
        top: 0,
        width: `${CURSOR_SIZE_PX}px`,
        height: `${CURSOR_SIZE_PX}px`,
        backgroundColor: '#FFFFFF',
        borderRadius: 0,
        mixBlendMode: 'difference',
        pointerEvents: 'none',
        opacity: 0,
        zIndex: 9999,
        willChange: 'transform',
      }}
    />
  )
}
