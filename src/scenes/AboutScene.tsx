import { useEffect, useRef, useState } from 'react'

interface AboutSceneProps {
  onGoBack: () => void
}

const CONTACT_INFO = {
  email: 'hello@sinabati.com',
  linkedin: 'https://www.linkedin.com/',
  behance: 'https://www.behance.net/',
  github: 'https://github.com/Nuwandq',
  cvPath: '/cv/sina-bati-cv.pdf',
} as const

const PORTRAIT_SRC = '/about/portrait.jpg'

const TOOLS_SOFTWARE: ReadonlyArray<string> = [
  'Rhino 3D',
  'Blender',
  'KeyShot',
  'Fusion 360',
  'Figma',
]

const AI_CAPABILITIES: ReadonlyArray<string> = [
  'Vizcom',
  'Gemini',
  'Claude',
  'ChatGPT',
]

export function AboutScene({ onGoBack }: AboutSceneProps) {
  const [portraitReady, setPortraitReady] = useState(false)
  const [portraitError, setPortraitError] = useState(false)
  const [copied, setCopied] = useState(false)
  const copyTimerRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current)
      }
    }
  }, [])

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(CONTACT_INFO.email)
    } catch {
      // Clipboard API may be restricted in some contexts; still provide clean UI feedback
    }

    setCopied(true)
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current)
    }
    copyTimerRef.current = window.setTimeout(() => {
      setCopied(false)
      copyTimerRef.current = null
    }, 1500)
  }

  return (
    <>
      {/* Top 76px soft black curtain so scrolling content never clashes behind < BACK */}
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

      {/* Sole fixed top-left control: < BACK */}
      <button
        type="button"
        className="back-link"
        onClick={onGoBack}
        style={{
          position: 'fixed',
          top: '28px',
          left: '40px',
          zIndex: 30,
        }}
      >
        {'< BACK'}
      </button>

      <div className="project-scroll-container">
        <article className="shell-content">
          {/* TOP BLOCK: HERO, MANIFESTO & PURPLE-FRAMED PORTRAIT */}
          <section className="about-hero-grid">
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'flex-start',
                textAlign: 'left',
              }}
            >
              <h1
                style={{
                  fontFamily: "'Doto', sans-serif",
                  fontWeight: 700,
                  fontSize: 'clamp(44px, 3.8vw, 52px)',
                  lineHeight: 1.0,
                  letterSpacing: '0.04em',
                  color: '#FFFFFF',
                  margin: 0,
                }}
              >
                SINA BATI
              </h1>

              <p
                style={{
                  fontFamily: "'Doto', sans-serif",
                  fontWeight: 700,
                  fontSize: '13px',
                  lineHeight: 1.3,
                  color: '#B026FF',
                  letterSpacing: '0.12em',
                  marginTop: '10px',
                }}
              >
                {'INDUSTRIAL DESIGNER // CONSUMER ELECTRONICS'}
              </p>

              <p
                style={{
                  marginTop: '28px',
                  fontFamily: "'Inter', sans-serif",
                  fontWeight: 400,
                  fontSize: '15px',
                  lineHeight: 1.75,
                  color: 'rgba(255, 255, 255, 0.84)',
                  textAlign: 'left',
                  maxWidth: '56ch',
                }}
              >
                I am an industrial designer focused on consumer electronics,
                driven by bold forms and unconventional functional solutions.
                Rather than relying on safe industry templates, I explore
                tactile interfaces and expressive hardware that challenge how
                people interact with everyday technology. From concept sketching
                and 3D surfacing to physical prototyping, I combine engineering
                logic with a distinct visual identity.
              </p>
            </div>

            <div className="about-portrait-col">
              <div
                style={{
                  width: '100%',
                  aspectRatio: '3 / 4',
                  border: '1.5px solid #B026FF',
                  backgroundColor: 'rgba(0, 0, 0, 0.55)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  overflow: 'hidden',
                }}
              >
                {!portraitError && (
                  <img
                    src={PORTRAIT_SRC}
                    alt="Sina Batı Profile"
                    onLoad={() => setPortraitReady(true)}
                    onError={() => setPortraitError(true)}
                    style={{
                      display: portraitReady ? 'block' : 'none',
                      width: '100%',
                      height: '100%',
                      objectFit: 'cover',
                    }}
                  />
                )}

                {(!portraitReady || portraitError) && (
                  <span
                    style={{
                      fontFamily: "'Doto', sans-serif",
                      fontWeight: 500,
                      fontSize: '11px',
                      color: '#666666',
                      textAlign: 'center',
                      padding: '0 20px',
                      userSelect: 'none',
                      WebkitUserSelect: 'none',
                    }}
                  >
                    {'WAITING FOR ASSET // public/about/portrait.jpg'}
                  </span>
                )}
              </div>

              <span
                style={{
                  marginTop: '10px',
                  fontFamily: "'Doto', sans-serif",
                  fontWeight: 500,
                  fontSize: '11px',
                  color: 'rgba(255, 255, 255, 0.45)',
                  letterSpacing: '0.04em',
                  textAlign: 'left',
                }}
              >
                {'ID // 00 — PROFILE'}
              </span>
            </div>
          </section>

          {/* SECTION 01 // CAPABILITIES */}
          <section
            style={{
              marginTop: '72px',
              borderTop: '1px solid rgba(255, 255, 255, 0.14)',
              paddingTop: '40px',
              textAlign: 'left',
            }}
          >
            <h2
              style={{
                fontFamily: "'Doto', sans-serif",
                fontWeight: 700,
                fontSize: '20px',
                lineHeight: 1.2,
                margin: 0,
              }}
            >
              <span style={{ color: '#B026FF' }}>{'01 // '}</span>
              <span style={{ color: '#FFFFFF' }}>CAPABILITIES</span>
            </h2>

            <div
              className="about-capabilities-grid"
              style={{ marginTop: '32px' }}
            >
              {/* Column 1: TOOLS & SOFTWARE */}
              <div>
                <h3
                  style={{
                    fontFamily: "'Doto', sans-serif",
                    fontWeight: 700,
                    fontSize: '13px',
                    color: '#B026FF',
                    letterSpacing: '0.08em',
                    marginBottom: '16px',
                  }}
                >
                  {'TOOLS & SOFTWARE'}
                </h3>
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: '10px',
                  }}
                >
                  {TOOLS_SOFTWARE.map((tool) => (
                    <span key={tool} className="capability-tag">
                      {tool}
                    </span>
                  ))}
                </div>
              </div>

              {/* Column 2: AI CAPABILITIES */}
              <div>
                <h3
                  style={{
                    fontFamily: "'Doto', sans-serif",
                    fontWeight: 700,
                    fontSize: '13px',
                    color: '#B026FF',
                    letterSpacing: '0.08em',
                    marginBottom: '16px',
                  }}
                >
                  AI CAPABILITIES
                </h3>
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: '10px',
                  }}
                >
                  {AI_CAPABILITIES.map((ai) => (
                    <span key={ai} className="capability-tag">
                      {ai}
                    </span>
                  ))}
                </div>
              </div>

              {/* Column 3: LANGUAGES */}
              <div>
                <h3
                  style={{
                    fontFamily: "'Doto', sans-serif",
                    fontWeight: 700,
                    fontSize: '13px',
                    color: '#B026FF',
                    letterSpacing: '0.08em',
                    marginBottom: '16px',
                  }}
                >
                  LANGUAGES
                </h3>
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '12px',
                    fontFamily: "'Inter', sans-serif",
                    fontWeight: 400,
                    fontSize: '14px',
                    color: '#FFFFFF',
                  }}
                >
                  <div>
                    Turkish{' '}
                    <span style={{ color: 'rgba(255, 255, 255, 0.55)' }}>
                      — Native / Fluent
                    </span>
                  </div>
                  <div>
                    English{' '}
                    <span style={{ color: 'rgba(255, 255, 255, 0.55)' }}>
                      — Fluent
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* SECTION 02 // EXPERIENCE & EDUCATION */}
          <section
            style={{
              marginTop: '72px',
              borderTop: '1px solid rgba(255, 255, 255, 0.14)',
              paddingTop: '40px',
              textAlign: 'left',
            }}
          >
            <h2
              style={{
                fontFamily: "'Doto', sans-serif",
                fontWeight: 700,
                fontSize: '20px',
                lineHeight: 1.2,
                margin: 0,
              }}
            >
              <span style={{ color: '#B026FF' }}>{'02 // '}</span>
              <span style={{ color: '#FFFFFF' }}>{'EXPERIENCE & EDUCATION'}</span>
            </h2>

            <div className="about-exp-grid" style={{ marginTop: '32px' }}>
              {/* Left Column: WORK EXPERIENCE */}
              <div>
                <h3
                  style={{
                    fontFamily: "'Doto', sans-serif",
                    fontWeight: 700,
                    fontSize: '13px',
                    color: 'rgba(255, 255, 255, 0.5)',
                    letterSpacing: '0.1em',
                    marginBottom: '24px',
                  }}
                >
                  WORK EXPERIENCE
                </h3>

                {/* Entry 1 */}
                <div>
                  <div
                    style={{
                      fontFamily: "'Doto', sans-serif",
                      fontWeight: 700,
                      fontSize: '12px',
                      color: '#B026FF',
                      letterSpacing: '0.06em',
                    }}
                  >
                    2025 — PRESENT
                  </div>
                  <div
                    style={{
                      marginTop: '6px',
                      fontFamily: "'Doto', sans-serif",
                      fontWeight: 700,
                      fontSize: '17px',
                      color: '#FFFFFF',
                    }}
                  >
                    FREELANCE DESIGNER
                  </div>
                  <div
                    style={{
                      marginTop: '4px',
                      fontFamily: "'Inter', sans-serif",
                      fontWeight: 400,
                      fontSize: '13px',
                      color: 'rgba(255, 255, 255, 0.55)',
                    }}
                  >
                    Independent / Remote
                  </div>
                  <p
                    style={{
                      marginTop: '10px',
                      fontFamily: "'Inter', sans-serif",
                      fontWeight: 400,
                      fontSize: '13.5px',
                      lineHeight: 1.6,
                      color: 'rgba(255, 255, 255, 0.75)',
                    }}
                  >
                    Product visualization, 3D modeling, custom hardware
                    prototyping, and minimalist web interfaces for independent
                    clients.
                  </p>
                </div>

                {/* Entry 2 */}
                <div
                  style={{
                    marginTop: '24px',
                    paddingTop: '24px',
                    borderTop: '1px solid rgba(255, 255, 255, 0.14)',
                  }}
                >
                  <div
                    style={{
                      fontFamily: "'Doto', sans-serif",
                      fontWeight: 700,
                      fontSize: '12px',
                      color: '#B026FF',
                      letterSpacing: '0.06em',
                    }}
                  >
                    2025
                  </div>
                  <div
                    style={{
                      marginTop: '6px',
                      fontFamily: "'Doto', sans-serif",
                      fontWeight: 700,
                      fontSize: '17px',
                      color: '#FFFFFF',
                    }}
                  >
                    {'SPONSORSHIP & EVENT ORGANIZATION'}
                  </div>
                  <div
                    style={{
                      marginTop: '4px',
                      fontFamily: "'Inter', sans-serif",
                      fontWeight: 400,
                      fontSize: '13px',
                      color: 'rgba(255, 255, 255, 0.55)',
                    }}
                  >
                    ESTÜ Design Club — Eskişehir, TR
                  </div>
                  <p
                    style={{
                      marginTop: '10px',
                      fontFamily: "'Inter', sans-serif",
                      fontWeight: 400,
                      fontSize: '13.5px',
                      lineHeight: 1.6,
                      color: 'rgba(255, 255, 255, 0.75)',
                    }}
                  >
                    Led industry outreach and sponsorship coordination for the
                    11th Design Club Sector Meeting.
                  </p>
                </div>
              </div>

              {/* Right Column: EDUCATION */}
              <div>
                <h3
                  style={{
                    fontFamily: "'Doto', sans-serif",
                    fontWeight: 700,
                    fontSize: '13px',
                    color: 'rgba(255, 255, 255, 0.5)',
                    letterSpacing: '0.1em',
                    marginBottom: '24px',
                  }}
                >
                  EDUCATION
                </h3>

                <div>
                  <div
                    style={{
                      fontFamily: "'Doto', sans-serif",
                      fontWeight: 700,
                      fontSize: '12px',
                      color: '#B026FF',
                      letterSpacing: '0.06em',
                    }}
                  >
                    2022 — PRESENT
                  </div>
                  <div
                    style={{
                      marginTop: '6px',
                      fontFamily: "'Doto', sans-serif",
                      fontWeight: 700,
                      fontSize: '17px',
                      color: '#FFFFFF',
                    }}
                  >
                    B.SC. IN INDUSTRIAL DESIGN
                  </div>
                  <div
                    style={{
                      marginTop: '4px',
                      fontFamily: "'Inter', sans-serif",
                      fontWeight: 400,
                      fontSize: '13px',
                      color: 'rgba(255, 255, 255, 0.55)',
                    }}
                  >
                    Eskişehir Technical University (ESTÜ) — Eskişehir, TR
                  </div>
                  <p
                    style={{
                      marginTop: '10px',
                      fontFamily: "'Inter', sans-serif",
                      fontWeight: 400,
                      fontSize: '13.5px',
                      lineHeight: 1.6,
                      color: 'rgba(255, 255, 255, 0.75)',
                    }}
                  >
                    Focus on consumer electronics, functional ergonomics,
                    physical prototyping, and 3D surfacing.
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* SECTION 03 // CONTACT (no form) */}
          <section
            style={{
              marginTop: '72px',
              borderTop: '1px solid rgba(255, 255, 255, 0.14)',
              paddingTop: '40px',
              textAlign: 'left',
            }}
          >
            <h2
              style={{
                fontFamily: "'Doto', sans-serif",
                fontWeight: 700,
                fontSize: '20px',
                lineHeight: 1.2,
                margin: 0,
              }}
            >
              <span style={{ color: '#B026FF' }}>{'03 // '}</span>
              <span style={{ color: '#FFFFFF' }}>CONTACT</span>
            </h2>

            {/* Live CMD status row */}
            <div
              style={{
                marginTop: '24px',
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
              }}
            >
              <span className="status-blink-square" aria-hidden="true" />
              <span
                style={{
                  fontFamily: "'Doto', sans-serif",
                  fontWeight: 700,
                  fontSize: '13px',
                  letterSpacing: '0.08em',
                  color: 'rgba(255, 255, 255, 0.85)',
                }}
              >
                {'STATUS // AVAILABLE FOR WORK'}
              </span>
            </div>

            {/* One-click copyable email */}
            <div
              style={{
                marginTop: '20px',
                display: 'flex',
                alignItems: 'baseline',
                flexWrap: 'wrap',
                gap: '18px',
              }}
            >
              <button
                type="button"
                className="contact-email-btn"
                onClick={handleCopyEmail}
              >
                {CONTACT_INFO.email}
              </button>

              {copied && (
                <span
                  style={{
                    fontFamily: "'Doto', sans-serif",
                    fontWeight: 700,
                    fontSize: '13px',
                    color: '#B026FF',
                    letterSpacing: '0.06em',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {'> COPIED TO CLIPBOARD'}
                </span>
              )}
            </div>

            {/* Social & CV links strip */}
            <div
              style={{
                marginTop: '32px',
                display: 'flex',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '32px',
              }}
            >
              <a
                href={CONTACT_INFO.linkedin}
                target="_blank"
                rel="noopener noreferrer"
                className="contact-social-link"
              >
                LINKEDIN ↗
              </a>
              <a
                href={CONTACT_INFO.behance}
                target="_blank"
                rel="noopener noreferrer"
                className="contact-social-link"
              >
                BEHANCE ↗
              </a>
              <a
                href={CONTACT_INFO.github}
                target="_blank"
                rel="noopener noreferrer"
                className="contact-social-link"
              >
                GITHUB ↗
              </a>
              <a
                href={CONTACT_INFO.cvPath}
                download
                className="contact-social-link"
              >
                {'DOWNLOAD CV [PDF] ↓'}
              </a>
            </div>
          </section>
        </article>
      </div>
    </>
  )
}
