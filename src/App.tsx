import { useCallback, useRef, useState } from 'react'
import { HyperspaceCanvas } from './components/HyperspaceCanvas'
import { LiquidTopographyBg } from './components/LiquidTopographyBg'
import { SquareCursor } from './components/SquareCursor'
import { ReadyScene } from './scenes/ReadyScene'
import { CmdScene, type CapturedRect } from './scenes/CmdScene'
import { MainMenuScene } from './scenes/MainMenuScene'
import './styles/scenes.css'

type AppPhase = 'intro' | 'hyperspace' | 'cmd' | 'menu'

function App() {
  const [phase, setPhase] = useState<AppPhase>('intro')
  const [yesRect, setYesRect] = useState<CapturedRect | null>(null)
  const chargeRef = useRef<number>(0)

  const handleTriggerHyperspace = useCallback(() => {
    setPhase((prev) => (prev === 'intro' ? 'hyperspace' : prev))
  }, [])

  const handleHyperspaceComplete = useCallback(() => {
    chargeRef.current = 0
    setPhase('cmd')
  }, [])

  const handleAcceptYes = useCallback((captured: CapturedRect | null) => {
    setYesRect(captured)
    setPhase((prev) => (prev === 'cmd' ? 'menu' : prev))
  }, [])

  const isIntroFlow = phase === 'intro' || phase === 'hyperspace'

  return (
    <main
      style={{
        position: 'relative',
        width: '100vw',
        height: '100vh',
        overflow: 'hidden',
        backgroundColor: '#000000',
      }}
    >
      <SquareCursor />

      {isIntroFlow && (
        <>
          <HyperspaceCanvas
            phase={phase}
            chargeRef={chargeRef}
            onHyperspaceComplete={handleHyperspaceComplete}
          />
          <ReadyScene
            phase={phase}
            chargeRef={chargeRef}
            onTriggerHyperspace={handleTriggerHyperspace}
          />
        </>
      )}

      {phase === 'cmd' && <CmdScene onAcceptYes={handleAcceptYes} />}

      {phase === 'menu' && (
        <>
          <LiquidTopographyBg />
          <MainMenuScene initialYesRect={yesRect} />
        </>
      )}
    </main>
  )
}

export default App
