import { useRef, useState } from 'react'

interface ShellProjectProps {
  onGoBack: () => void
}

interface ScenarioItem {
  filename: string
  src: string
  num: string
  label: string
}

const VIDEO_SRC = '/projects/shell/shell-360.mp4'
const EXPLODED_SRC = '/projects/shell/shell-exploded.png'

const SCENARIO_ITEMS: ReadonlyArray<ScenarioItem> = [
  {
    filename: 'scenario-1.jpg',
    src: '/projects/shell/scenario-1.jpg',
    num: '01',
    label: ' / DEPLOY & PREPARE',
  },
  {
    filename: 'scenario-2.jpg',
    src: '/projects/shell/scenario-2.jpg',
    num: '02',
    label: ' / ALIGN & COMPRESS',
  },
  {
    filename: 'scenario-3.jpg',
    src: '/projects/shell/scenario-3.jpg',
    num: '03',
    label: ' / TELEMETRY HANDOVER',
  },
]

const PROCESS_ITEMS: ReadonlyArray<{ filename: string; src: string }> = [
  { filename: 'process-1.jpg', src: '/projects/shell/process-1.jpg' },
  { filename: 'process-2.jpg', src: '/projects/shell/process-2.jpg' },
]

function FramedCoverImage({
  src,
  filename,
  alt,
}: {
  src: string
  filename: string
  alt: string
}) {
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState(false)

  return (
    <div
      style={{
        width: '100%',
        aspectRatio: '4 / 3',
        border: '1px solid rgba(255, 255, 255, 0.14)',
        backgroundColor: 'rgba(0, 0, 0, 0.55)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
      }}
    >
      {!error && (
        <img
          src={src}
          alt={alt}
          onLoad={() => setLoaded(true)}
          onError={() => setError(true)}
          style={{
            display: loaded ? 'block' : 'none',
            width: '100%',
            height: '100%',
            objectFit: 'cover',
          }}
        />
      )}

      {(!loaded || error) && (
        <span
          style={{
            fontFamily: "'Doto', sans-serif",
            fontWeight: 500,
            fontSize: '11px',
            color: '#666666',
            textAlign: 'center',
            padding: '0 16px',
            userSelect: 'none',
            WebkitUserSelect: 'none',
          }}
        >
          {`WAITING FOR ASSET // ${filename}`}
        </span>
      )}
    </div>
  )
}

export function ShellProject({ onGoBack }: ShellProjectProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const [videoReady, setVideoReady] = useState(false)
  const [videoError, setVideoError] = useState(false)

  const [imgReady, setImgReady] = useState(false)
  const [imgError, setImgError] = useState(false)

  const handleToggleVideo = () => {
    const video = videoRef.current
    if (!video || !videoReady || videoError) return
    if (video.paused) {
      void video.play()
    } else {
      video.pause()
    }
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

      {/* Sole fixed top-left control on project detail pages: < BACK */}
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
        {/* Main Swiss Grid Content (max-width: 1240px, padding-top: 96px, padding-bottom: 96px) */}
        <article className="shell-content">
          {/* HERO (Left purpose text + Right 360° product video — preserved verbatim) */}
          <section className="shell-hero-grid">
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
                  color: '#FFFFFF',
                  margin: 0,
                }}
              >
                SHELL
              </h1>

              <p
                style={{
                  fontFamily: "'Doto', sans-serif",
                  fontWeight: 700,
                  fontSize: '14px',
                  lineHeight: 1.2,
                  color: '#B026FF',
                  letterSpacing: '0.12em',
                  marginTop: '10px',
                }}
              >
                WHAT IS SHELL
              </p>

              <div
                style={{
                  marginTop: '24px',
                  fontFamily: "'Inter', sans-serif",
                  fontWeight: 400,
                  fontSize: '15px',
                  lineHeight: 1.72,
                  color: 'rgba(255, 255, 255, 0.82)',
                  textAlign: 'left',
                  maxWidth: '54ch',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '16px',
                }}
              >
                <p>
                  SHELL is a CPR guidance and telemetry device designed to
                  eliminate bystander hesitation, panic, and physical contact
                  barriers during sudden cardiac arrest. Its retractable clothing
                  cutter, translucent privacy bio-barrier, and self-centering
                  conical spine streamline preparation into seconds, while a
                  dual-layer haptic shell filters physical shock during
                  compressions.
                </p>
                <p>
                  Integrated sensors and real-time voice prompts guide untrained
                  rescuers to maintain clinical depth (5–6 cm) and rhythm
                  (100–120 BPM) without guesswork. Throughout the intervention,
                  it logs compression quality metrics to deliver an objective,
                  data-driven handover to arriving emergency teams.
                </p>
              </div>
            </div>

            <div
              style={{
                width: '100%',
                display: 'flex',
                flexDirection: 'column',
              }}
            >
              <div
                onClick={handleToggleVideo}
                style={{
                  width: '100%',
                  aspectRatio: '16 / 10',
                  border: '1px solid rgba(255, 255, 255, 0.14)',
                  backgroundColor: '#000000',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  overflow: 'hidden',
                  position: 'relative',
                }}
              >
                {!videoError && (
                  <video
                    ref={videoRef}
                    src={VIDEO_SRC}
                    autoPlay
                    loop
                    muted
                    playsInline
                    controls={false}
                    onLoadedData={() => setVideoReady(true)}
                    onError={() => setVideoError(true)}
                    style={{
                      display: videoReady ? 'block' : 'none',
                      width: '100%',
                      height: '100%',
                      objectFit: 'cover',
                    }}
                  />
                )}

                {(!videoReady || videoError) && (
                  <span
                    style={{
                      fontFamily: "'Doto', sans-serif",
                      fontWeight: 500,
                      fontSize: '12px',
                      color: '#666666',
                      textAlign: 'center',
                      padding: '0 20px',
                      userSelect: 'none',
                      WebkitUserSelect: 'none',
                    }}
                  >
                    {'WAITING FOR ASSET // public/projects/shell/shell-360.mp4'}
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
                }}
              >
                {'FIG 01 // 360° PRODUCT OVERVIEW'}
              </span>
            </div>
          </section>

          {/* 3-COLUMN CLINICAL STATISTICS STRIP (preserved verbatim) */}
          <section
            style={{
              marginTop: '56px',
              borderTop: '1px solid rgba(255, 255, 255, 0.14)',
              paddingTop: '40px',
            }}
          >
            <div className="shell-stats-grid">
              <div style={{ textAlign: 'left' }}>
                <div
                  style={{
                    fontFamily: "'Doto', sans-serif",
                    fontWeight: 700,
                    fontSize: 'clamp(52px, 4.2vw, 60px)',
                    lineHeight: 1.05,
                    color: '#FFFFFF',
                    whiteSpace: 'nowrap',
                  }}
                >
                  <span style={{ color: '#B026FF' }}>~</span>50
                  <span style={{ color: '#B026FF' }}>%</span>
                </div>
                <h2
                  style={{
                    marginTop: '12px',
                    fontFamily: "'Doto', sans-serif",
                    fontWeight: 700,
                    fontSize: '13px',
                    color: '#FFFFFF',
                    letterSpacing: '0.08em',
                  }}
                >
                  BYSTANDER HESITATION
                </h2>
                <p
                  style={{
                    marginTop: '10px',
                    fontFamily: "'Inter', sans-serif",
                    fontWeight: 400,
                    fontSize: '13.5px',
                    lineHeight: 1.6,
                    color: 'rgba(255, 255, 255, 0.68)',
                  }}
                >
                  Roughly half of out-of-hospital cardiac arrest victims receive
                  no bystander CPR before EMS arrives, largely due to panic and
                  fear of causing harm.
                </p>
              </div>

              <div style={{ textAlign: 'left' }}>
                <div
                  style={{
                    fontFamily: "'Doto', sans-serif",
                    fontWeight: 700,
                    fontSize: 'clamp(52px, 4.2vw, 60px)',
                    lineHeight: 1.05,
                    color: '#FFFFFF',
                    whiteSpace: 'nowrap',
                  }}
                >
                  <span style={{ color: '#B026FF' }}>-</span>7–10
                  <span style={{ color: '#B026FF' }}>%</span>
                  <span
                    style={{
                      fontSize: '20px',
                      color: '#B026FF',
                      marginLeft: '8px',
                    }}
                  >
                    / MIN
                  </span>
                </div>
                <h2
                  style={{
                    marginTop: '12px',
                    fontFamily: "'Doto', sans-serif",
                    fontWeight: 700,
                    fontSize: '13px',
                    color: '#FFFFFF',
                    letterSpacing: '0.08em',
                  }}
                >
                  SURVIVAL DROP PER MINUTE
                </h2>
                <p
                  style={{
                    marginTop: '10px',
                    fontFamily: "'Inter', sans-serif",
                    fontWeight: 400,
                    fontSize: '13.5px',
                    lineHeight: 1.6,
                    color: 'rgba(255, 255, 255, 0.68)',
                  }}
                >
                  Every minute without immediate chest compressions lowers a
                  victim's survival chance by 7% to 10%, making rapid deployment
                  critical.
                </p>
              </div>

              <div style={{ textAlign: 'left' }}>
                <div
                  style={{
                    fontFamily: "'Doto', sans-serif",
                    fontWeight: 700,
                    fontSize: 'clamp(52px, 4.2vw, 60px)',
                    lineHeight: 1.05,
                    color: '#FFFFFF',
                    whiteSpace: 'nowrap',
                  }}
                >
                  <span style={{ color: '#B026FF' }}>-</span>27
                  <span style={{ color: '#B026FF' }}>%</span>
                </div>
                <h2
                  style={{
                    marginTop: '12px',
                    fontFamily: "'Doto', sans-serif",
                    fontWeight: 700,
                    fontSize: '13px',
                    color: '#FFFFFF',
                    letterSpacing: '0.08em',
                  }}
                >
                  PUBLIC GENDER GAP
                </h2>
                <p
                  style={{
                    marginTop: '10px',
                    fontFamily: "'Inter', sans-serif",
                    fontWeight: 400,
                    fontSize: '13.5px',
                    lineHeight: 1.6,
                    color: 'rgba(255, 255, 255, 0.68)',
                  }}
                >
                  Women are 27% less likely than men to receive bystander CPR in
                  public settings due to clothing removal and physical contact
                  barriers.
                </p>
              </div>
            </div>
          </section>

          {/* 01 // EXPLODED ARCHITECTURE (preserved verbatim) */}
          <section
            style={{
              marginTop: '88px',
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
              <span style={{ color: '#FFFFFF' }}>EXPLODED ARCHITECTURE</span>
            </h2>

            <p
              style={{
                marginTop: '12px',
                fontFamily: "'Inter', sans-serif",
                fontWeight: 400,
                fontSize: '14.5px',
                lineHeight: 1.6,
                color: 'rgba(255, 255, 255, 0.72)',
                maxWidth: '68ch',
              }}
            >
              Modular layered assembly separating the replaceable dual-layer
              haptic contact shell, translucent privacy bio-barrier, retractable
              cutter mechanism, and core telemetry electronics.
            </p>

            <div
              style={{
                marginTop: '28px',
                width: '100%',
                minHeight: imgReady && !imgError ? undefined : '360px',
                border: '1px solid rgba(255, 255, 255, 0.14)',
                backgroundColor: 'rgba(0, 0, 0, 0.55)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                overflow: 'hidden',
              }}
            >
              {!imgError && (
                <img
                  src={EXPLODED_SRC}
                  alt="SHELL Exploded Architecture"
                  onLoad={() => setImgReady(true)}
                  onError={() => setImgError(true)}
                  style={{
                    display: imgReady ? 'block' : 'none',
                    width: '100%',
                    height: 'auto',
                    maxHeight: '75vh',
                    objectFit: 'contain',
                  }}
                />
              )}

              {(!imgReady || imgError) && (
                <span
                  style={{
                    fontFamily: "'Doto', sans-serif",
                    fontWeight: 500,
                    fontSize: '12px',
                    color: '#666666',
                    textAlign: 'center',
                    padding: '0 20px',
                    userSelect: 'none',
                    WebkitUserSelect: 'none',
                  }}
                >
                  {'WAITING FOR ASSET // public/projects/shell/shell-exploded.png'}
                </span>
              )}
            </div>

            <span
              style={{
                display: 'block',
                marginTop: '10px',
                fontFamily: "'Doto', sans-serif",
                fontWeight: 500,
                fontSize: '11px',
                color: 'rgba(255, 255, 255, 0.45)',
                letterSpacing: '0.04em',
              }}
            >
              {'FIG 02 // EXPLODED ASSEMBLY & INTERNAL LAYERS'}
            </span>
          </section>

          {/* 02 // SCENARIO (3 side-by-side 4/3 photos + concise 1-line sub-headings) */}
          <section
            style={{
              marginTop: '88px',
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
              <span style={{ color: '#FFFFFF' }}>SCENARIO</span>
            </h2>

            <div className="shell-scenario-grid" style={{ marginTop: '32px' }}>
              {SCENARIO_ITEMS.map((item) => (
                <div
                  key={item.filename}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'flex-start',
                  }}
                >
                  <FramedCoverImage
                    src={item.src}
                    filename={item.filename}
                    alt={`${item.num}${item.label}`}
                  />
                  <h3
                    style={{
                      marginTop: '12px',
                      fontFamily: "'Doto', sans-serif",
                      fontWeight: 700,
                      fontSize: '12px',
                      lineHeight: 1.3,
                      letterSpacing: '0.08em',
                      color: 'rgba(255, 255, 255, 0.85)',
                      textAlign: 'left',
                    }}
                  >
                    <span style={{ color: '#B026FF' }}>{item.num}</span>
                    {item.label}
                  </h3>
                </div>
              ))}
            </div>
          </section>

          {/* 03 // PROCESS (2 side-by-side 4/3 photos, zero descriptions/captions) */}
          <section
            style={{
              marginTop: '88px',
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
              <span style={{ color: '#FFFFFF' }}>PROCESS</span>
            </h2>

            <div className="shell-process-grid" style={{ marginTop: '32px' }}>
              {PROCESS_ITEMS.map((item) => (
                <FramedCoverImage
                  key={item.filename}
                  src={item.src}
                  filename={item.filename}
                  alt={item.filename}
                />
              ))}
            </div>
          </section>
        </article>
      </div>
    </>
  )
}
