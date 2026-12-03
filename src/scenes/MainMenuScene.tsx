import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { CapturedRect } from './CmdScene'
import { AboutScene } from './AboutScene'
import { ShellProject } from './projects/ShellProject'

interface ProjectItem {
  id: string
  title: string
}

const PROJECT_LIST: ReadonlyArray<ProjectItem> = [
  { id: 'shell', title: '01//SHELL' },
  { id: 'la-espina', title: '02//LA ESPINA' },
  { id: 'orbit', title: '03//ORBIT' },
]

type MenuView =
  | { type: 'menu' }
  | { type: 'projects' }
  | { type: 'about' }
  | { type: 'project'; project: ProjectItem }

interface MainMenuSceneProps {
  initialYesRect: CapturedRect | null
}

export function MainMenuScene({ initialYesRect }: MainMenuSceneProps) {
  const [history, setHistory] = useState<MenuView[]>([{ type: 'menu' }])
  const [menuVisible, setMenuVisible] = useState(false)
  const badgeRef = useRef<HTMLButtonElement | null>(null)

  const currentView = history[history.length - 1]
  const isSubPage = currentView.type !== 'menu'

  const navigate = (next: MenuView) => {
    setHistory((prev) => [...prev, next])
  }

  const goToMenu = () => {
    setHistory([{ type: 'menu' }])
  }

  const goBack = () => {
    setHistory((prev) => (prev.length > 1 ? prev.slice(0, -1) : prev))
  }

  // Smooth FLIP transition for > /YES box from Scene 3 position to compact top-left badge
  useLayoutEffect(() => {
    const el = badgeRef.current
    if (!el || !initialYesRect) return

    el.style.transition = 'none'
    el.style.transform = 'none'

    const toRect = el.getBoundingClientRect()
    if (toRect.height <= 0) return

    const dx = initialYesRect.left - toRect.left
    const dy = initialYesRect.top - toRect.top
    const scale = initialYesRect.height / toRect.height

    el.style.transformOrigin = 'top left'
    el.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(${scale})`

    // Force layout flush before applying glide transition
    el.getBoundingClientRect()

    const rafId = window.requestAnimationFrame(() => {
      el.style.transition = 'transform 560ms cubic-bezier(0.22, 1, 0.36, 1)'
      el.style.transform = 'translate3d(0px, 0px, 0px) scale(1)'
    })

    return () => {
      window.cancelAnimationFrame(rafId)
      el.style.transition = 'none'
      el.style.transform = ''
    }
  }, [initialYesRect])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setMenuVisible(true)
    }, 280)
    return () => window.clearTimeout(timer)
  }, [])

  const isProjectDetail = currentView.type === 'project'
  const isAboutPage = currentView.type === 'about'
  const isDimmedPage = isProjectDetail || isAboutPage
  const isShellProject =
    currentView.type === 'project' && currentView.project.id === 'shell'

  return (
    <>
      {/* 80% dim layer active on project detail pages and ABOUT ME (above shader, below content) */}
      <div
        aria-hidden="true"
        style={{
          position: 'fixed',
          inset: 0,
          width: '100vw',
          height: '100vh',
          backgroundColor: '#000000',
          pointerEvents: 'none',
          zIndex: 6,
          opacity: isDimmedPage ? 0.8 : 0,
          transition: 'opacity 400ms ease',
        }}
      />

      {isShellProject ? (
        <ShellProject onGoBack={goBack} />
      ) : isAboutPage ? (
        <AboutScene onGoBack={goBack} />
      ) : isProjectDetail ? (
        <>
          <div
            aria-hidden="true"
            style={{
              position: 'fixed',
              top: 0,
              left: 0,
              width: '100vw',
              height: '76px',
              pointerEvents: 'none',
              zIndex: 20,
              background:
                'linear-gradient(180deg, rgba(0, 0, 0, 0.92) 0%, rgba(0, 0, 0, 0) 100%)',
            }}
          />
          <button
            type="button"
            className="back-link"
            onClick={goBack}
            style={{
              position: 'fixed',
              top: '28px',
              left: '40px',
              zIndex: 30,
            }}
          >
            {'< BACK'}
          </button>
        </>
      ) : (
        <div
          style={{
            position: 'relative',
            zIndex: 10,
            width: '100vw',
            height: '100vh',
            backgroundColor: 'transparent',
            padding: 'clamp(2.2rem, 5vh, 3.5rem) clamp(2rem, 5vw, 4rem)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'flex-start',
            justifyContent: 'flex-start',
            userSelect: 'none',
            WebkitUserSelect: 'none',
          }}
        >
      {/* Top-left persistent > /YES badge (+ < BACK to its right on sub-pages) */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '18px',
        }}
      >
        <button
          ref={badgeRef}
          type="button"
          onClick={() => {
            if (isSubPage) goToMenu()
          }}
          style={{
            fontFamily: "'Doto', sans-serif",
            fontWeight: 700,
            fontSize: '16px',
            lineHeight: 1,
            color: '#000000',
            backgroundColor: '#FFFFFF',
            border: 'none',
            borderRadius: 0,
            padding: '6px 12px',
            margin: 0,
            whiteSpace: 'nowrap',
            willChange: 'transform',
          }}
        >
          {'> /YES'}
        </button>

        {isSubPage && (
          <button type="button" className="back-link" onClick={goBack}>
            {'< BACK'}
          </button>
        )}
      </div>

      {/* Main menu (untouched hover-expanding PROJECTS list + ABOUT ME) */}
      {currentView.type === 'menu' && (
        <nav
          aria-label="Main menu"
          style={{
            marginTop: '28px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'flex-start',
            gap: 'clamp(0.35rem, 1vh, 0.85rem)',
            opacity: menuVisible ? 1 : 0,
            transition: 'opacity 360ms ease-out',
          }}
        >
          <div className="projects-hover-group">
            <button
              type="button"
              className="menu-link"
              onClick={() => navigate({ type: 'projects' })}
            >
              PROJECTS
            </button>

            <div className="projects-submenu">
              <div className="projects-submenu-inner">
                <div className="projects-submenu-list">
                  {PROJECT_LIST.map((project) => (
                    <button
                      key={project.id}
                      type="button"
                      className="project-sublink"
                      onClick={() => navigate({ type: 'project', project })}
                    >
                      {project.title}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <button
            type="button"
            className="menu-link"
            onClick={() => navigate({ type: 'about' })}
          >
            ABOUT ME
          </button>
        </nav>
      )}

      {/* General PROJECTS page: > /YES -> PROJECTS -> clickable project list */}
      {currentView.type === 'projects' && (
        <section
          style={{
            marginTop: '10px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'flex-start',
          }}
        >
          <h1 className="cmd-path-current">PROJECTS</h1>

          <div
            style={{
              marginTop: '24px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'flex-start',
              gap: '0.6rem',
            }}
          >
            {PROJECT_LIST.map((project) => (
              <button
                key={project.id}
                type="button"
                className="project-sublink"
                onClick={() => navigate({ type: 'project', project })}
              >
                {project.title}
              </button>
            ))}
          </div>
        </section>
      )}
        </div>
      )}
    </>
  )
}
