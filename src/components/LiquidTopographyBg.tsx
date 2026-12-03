import { useEffect, useRef, useState } from 'react'

const VERTEX_SHADER_SOURCE = `
attribute vec2 a_position;
void main() {
  gl_Position = vec4(a_position, 0.0, 1.0);
}
`

const FRAGMENT_SHADER_SOURCE = `
precision highp float;

uniform vec2 u_resolution;
uniform float u_time;
uniform vec2 u_mouse;
uniform vec2 u_mouseVel;
uniform float u_mouseActive;
uniform vec2 u_ripples[4];
uniform float u_rippleTimes[4];

// Fast hash & 2D smooth gradient/value noise
vec2 hash22(vec2 p) {
  p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
  return -1.0 + 2.0 * fract(sin(p) * 43758.5453123);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);

  float a = dot(hash22(i + vec2(0.0, 0.0)), f - vec2(0.0, 0.0));
  float b = dot(hash22(i + vec2(1.0, 0.0)), f - vec2(1.0, 0.0));
  float c = dot(hash22(i + vec2(0.0, 1.0)), f - vec2(0.0, 1.0));
  float d = dot(hash22(i + vec2(1.0, 1.0)), f - vec2(1.0, 1.0));

  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm(vec2 p) {
  float value = 0.0;
  float amp = 0.52;
  mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
  for (int i = 0; i < 4; i++) {
    value += amp * noise(p);
    p = rot * p * 2.03 + vec2(17.3, 9.7);
    amp *= 0.5;
  }
  return value;
}

float topoField(vec2 p, float t) {
  vec2 q = vec2(
    fbm(p + vec2(0.0, 0.0) + vec2(t * 0.28, -t * 0.21)),
    fbm(p + vec2(5.2, 1.3) + vec2(-t * 0.24, t * 0.19))
  );

  vec2 r = vec2(
    fbm(p + 2.35 * q + vec2(1.7, 9.2) + vec2(t * 0.18, t * 0.14)),
    fbm(p + 2.35 * q + vec2(8.3, 2.8) + vec2(-t * 0.15, -t * 0.19))
  );

  return fbm(p + 2.05 * r);
}

// Sharp topographic ridge mask preserving wide pure #000000 black negative space
float ridgeMask(float v) {
  float wave = sin(v * 19.0);
  // Wide black valleys: only upper band forms crisp liquid contour ribbons
  return smoothstep(0.24, 0.92, wave);
}

float sharpPeak(float v) {
  float wave = sin(v * 19.0);
  return smoothstep(0.88, 0.995, wave);
}

void main() {
  vec2 uv = gl_FragCoord.xy / max(u_resolution, vec2(1.0));
  float aspect = u_resolution.x / max(u_resolution.y, 1.0);
  vec2 p = (uv - 0.5) * vec2(aspect, 1.0) * 2.15;

  float t = u_time * 0.36;

  // 1. Move to Bend (circular ~28% viewport-height organic liquid warp around cursor)
  vec2 mDiff = (uv - u_mouse) * vec2(aspect, 1.0);
  float mDist = length(mDiff);
  float bendRadius = 0.28;
  float bendFalloff = exp(-(mDist * mDist) / (bendRadius * bendRadius * 0.52)) * u_mouseActive;

  vec2 mDir = mDiff / max(mDist, 0.001);
  vec2 mSwirl = vec2(-mDir.y, mDir.x);
  p -= u_mouseVel * bendFalloff * 2.8;
  p += (mDir * 0.16 + mSwirl * 0.11) * bendFalloff * smoothstep(0.0, 0.18, mDist);

  // 2. Click to Melt (4 independent expanding shock/melt waves, ~1.4s decay)
  float meltField = 0.0;
  float meltEnergy = 0.0;
  for (int i = 0; i < 4; i++) {
    float age = u_rippleTimes[i];
    if (age > 0.0 && age < 1.4) {
      float norm = age / 1.4;
      float decay = (1.0 - norm) * (1.0 - norm);
      vec2 rDiff = (uv - u_ripples[i]) * vec2(aspect, 1.0);
      float rDist = length(rDiff);
      float front = norm * 0.72;
      float band = exp(-pow((rDist - front) * 8.5, 2.0));
      float innerMelt = exp(-pow(rDist * 4.5, 2.0)) * (1.0 - norm);
      float wave = sin((rDist - front) * 32.0) * band * decay;

      vec2 rDir = rDiff / max(rDist, 0.001);
      p += rDir * wave * 0.26;
      p += vec2(-rDir.y, rDir.x) * innerMelt * decay * 0.18;
      meltField += wave * 0.38 + innerMelt * decay * 0.22;
      meltEnergy += (band + innerMelt * 0.5) * decay;
    }
  }

  // 3. Chromatic dispersion (spatial RGB/prismatic channel separation)
  float disp = 0.022 + bendFalloff * 0.012 + min(meltEnergy, 1.0) * 0.018;
  vec2 dispVec = vec2(disp, disp * 0.62);

  float fCenter = topoField(p, t) + meltField;
  float fLead = topoField(p + dispVec, t) + meltField * 1.06;
  float fLag = topoField(p - dispVec, t) + meltField * 0.94;
  float fWide = topoField(p - dispVec * 1.65, t) + meltField * 0.88;

  // Prismatic palette:
  // Electric Cyan #00F0FF, Sharp Magenta #FF00AA, Acid Yellow #D4FF00, Electric Blue #2B4CFF
  vec3 colCyan = vec3(0.0, 0.941, 1.0);
  vec3 colMagenta = vec3(1.0, 0.0, 0.667);
  vec3 colAcid = vec3(0.831, 1.0, 0.0);
  vec3 colBlue = vec3(0.169, 0.298, 1.0);

  float rWide = ridgeMask(fWide);
  float rLag = ridgeMask(fLag);
  float rCenter = ridgeMask(fCenter);
  float rLead = ridgeMask(fLead);

  // Narrow fringe bands along each contour edge for crisp prismatic separation
  float fringeBlue = rWide * (1.0 - rCenter * 0.55);
  float fringeMagenta = rLag * (1.0 - rLead * 0.48);
  float fringeCyan = rLead * (1.0 - rLag * 0.45);
  float fringeAcid = smoothstep(0.45, 0.95, sin((fCenter + fLead) * 9.5)) * rCenter * 0.72;

  // Secondary harmonic thin contour threads inside the dark valleys
  float microThread = smoothstep(0.84, 0.98, sin(fCenter * 38.0 + 1.1)) * 0.35;

  vec3 color = vec3(0.0);
  color += colBlue * fringeBlue * 0.95;
  color += colMagenta * fringeMagenta * 0.92;
  color += colCyan * fringeCyan * 0.96;
  color += colAcid * fringeAcid * 0.78;
  color += mix(colCyan, colMagenta, 0.5 + 0.5 * sin(fCenter * 9.0)) * microThread;

  // Thin bright white highlight ONLY on the sharpest contour ridge peaks
  float crest = sharpPeak(fCenter) * sharpPeak(fLead * 0.5 + fLag * 0.5);
  color += vec3(1.0) * pow(crest, 1.6) * 0.85;

  // Keep deep valleys strictly pure #000000
  float valleyClamp = smoothstep(0.03, 0.22, max(max(rWide, rLag), max(rCenter, rLead)) + microThread);
  color *= valleyClamp;

  // 4. In-shader left-40% & top-left calm-down (keeps left menu razor-readable, right side vivid)
  float leftZone = smoothstep(0.0, 0.45, uv.x);
  float topLeftDist = length((uv - vec2(0.0, 1.0)) * vec2(1.1, 1.0));
  float topLeftCalm = smoothstep(0.06, 0.62, topLeftDist);
  float readabilityMask = mix(0.24, 1.0, leftZone * 0.68 + topLeftCalm * 0.32);
  color *= readabilityMask;

  // 5. Subtle CRT horizontal scanlines + very faint pixel grid texture
  float scanline = 0.86 + 0.14 * sin(gl_FragCoord.y * 3.14159265);
  float pixelGrid = 0.955 + 0.045 * sin(gl_FragCoord.x * 2.0943951);
  color *= scanline * pixelGrid;

  gl_FragColor = vec4(clamp(color, 0.0, 1.0), 1.0);
}
`

const MAX_RIPPLES = 4
const RIPPLE_DURATION_SEC = 1.4
const MOUSE_LERP_BASE = 0.08

function compileShader(
  gl: WebGLRenderingContext,
  type: number,
  source: string
): WebGLShader | null {
  const shader = gl.createShader(type)
  if (!shader) return null
  gl.shaderSource(shader, source)
  gl.compileShader(shader)
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader)
    return null
  }
  return shader
}

export function LiquidTopographyBg() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const [entered, setEntered] = useState(false)

  useEffect(() => {
    const rafId = window.requestAnimationFrame(() => {
      setEntered(true)
    })
    return () => window.cancelAnimationFrame(rafId)
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    let gl: WebGLRenderingContext | null = null
    try {
      gl =
        canvas.getContext('webgl', {
          alpha: false,
          antialias: false,
          depth: false,
          stencil: false,
          powerPreference: 'high-performance',
        }) ||
        (canvas.getContext('experimental-webgl') as WebGLRenderingContext | null)
    } catch {
      return
    }
    if (!gl) return

    const vertexShader = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER_SOURCE)
    const fragmentShader = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER_SOURCE)
    if (!vertexShader || !fragmentShader) {
      if (vertexShader) gl.deleteShader(vertexShader)
      if (fragmentShader) gl.deleteShader(fragmentShader)
      return
    }

    const program = gl.createProgram()
    if (!program) {
      gl.deleteShader(vertexShader)
      gl.deleteShader(fragmentShader)
      return
    }

    gl.attachShader(program, vertexShader)
    gl.attachShader(program, fragmentShader)
    gl.linkProgram(program)

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program)
      gl.deleteShader(vertexShader)
      gl.deleteShader(fragmentShader)
      return
    }

    gl.useProgram(program)

    const quadBuffer = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer)
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    )

    const posLoc = gl.getAttribLocation(program, 'a_position')
    gl.enableVertexAttribArray(posLoc)
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0)

    const uResolution = gl.getUniformLocation(program, 'u_resolution')
    const uTime = gl.getUniformLocation(program, 'u_time')
    const uMouse = gl.getUniformLocation(program, 'u_mouse')
    const uMouseVel = gl.getUniformLocation(program, 'u_mouseVel')
    const uMouseActive = gl.getUniformLocation(program, 'u_mouseActive')
    const uRipples = gl.getUniformLocation(program, 'u_ripples')
    const uRippleTimes = gl.getUniformLocation(program, 'u_rippleTimes')

    const handleResize = () => {
      if (!gl) return
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
      const width = Math.max(1, Math.floor(window.innerWidth * dpr))
      const height = Math.max(1, Math.floor(window.innerHeight * dpr))
      canvas.width = width
      canvas.height = height
      gl.viewport(0, 0, width, height)
    }

    handleResize()
    window.addEventListener('resize', handleResize)

    // Smooth mouse tracking state (Move to Bend)
    const mouseTarget = { x: 0.65, y: 0.45 }
    const mouseCurrent = { x: 0.65, y: 0.45 }
    const mouseVel = { x: 0, y: 0 }
    let mouseHasMoved = false
    let mouseActiveCurrent = 0

    // 4-slot independent click-to-melt wave ring buffer
    const rippleCoords = new Float32Array(MAX_RIPPLES * 2)
    const rippleStarts = new Float32Array(MAX_RIPPLES).fill(-100)
    const rippleAges = new Float32Array(MAX_RIPPLES).fill(-1)
    let nextRippleIdx = 0

    const startTimeMs = performance.now()
    let lastTimeMs = startTimeMs

    const handleMouseMove = (e: MouseEvent) => {
      const w = Math.max(1, window.innerWidth)
      const h = Math.max(1, window.innerHeight)
      mouseTarget.x = e.clientX / w
      mouseTarget.y = 1.0 - e.clientY / h
      mouseHasMoved = true
    }

    const handleMouseDown = (e: MouseEvent) => {
      if (e.button !== 0) return
      const targetEl = e.target as HTMLElement | null
      if (targetEl && targetEl.closest('button, a, [role="button"]')) {
        return
      }
      const w = Math.max(1, window.innerWidth)
      const h = Math.max(1, window.innerHeight)
      const nowSec = (performance.now() - startTimeMs) * 0.001
      const slot = nextRippleIdx
      nextRippleIdx = (nextRippleIdx + 1) % MAX_RIPPLES

      rippleCoords[slot * 2] = e.clientX / w
      rippleCoords[slot * 2 + 1] = 1.0 - e.clientY / h
      rippleStarts[slot] = nowSec
    }

    window.addEventListener('mousemove', handleMouseMove, { passive: true })
    window.addEventListener('mousedown', handleMouseDown, { passive: true })

    let rafId = 0

    const render = (nowMs: number) => {
      if (!gl) return
      const dt = Math.min(50, Math.max(1, nowMs - lastTimeMs))
      lastTimeMs = nowMs
      const elapsedSec = (nowMs - startTimeMs) * 0.001

      // Frame-rate normalized lerp (~0.08 at 60fps)
      const lerpAlpha = 1 - Math.pow(1 - MOUSE_LERP_BASE, dt / 16.6667)
      const prevX = mouseCurrent.x
      const prevY = mouseCurrent.y
      mouseCurrent.x += (mouseTarget.x - mouseCurrent.x) * lerpAlpha
      mouseCurrent.y += (mouseTarget.y - mouseCurrent.y) * lerpAlpha

      const instVx = (mouseCurrent.x - prevX) * (16.6667 / dt)
      const instVy = (mouseCurrent.y - prevY) * (16.6667 / dt)
      mouseVel.x += (instVx - mouseVel.x) * 0.16
      mouseVel.y += (instVy - mouseVel.y) * 0.16

      const targetActive = mouseHasMoved ? 1 : 0
      mouseActiveCurrent += (targetActive - mouseActiveCurrent) * lerpAlpha

      for (let i = 0; i < MAX_RIPPLES; i++) {
        const age = elapsedSec - rippleStarts[i]
        rippleAges[i] = age >= 0 && age < RIPPLE_DURATION_SEC ? age : -1
      }

      gl.uniform2f(uResolution, canvas.width, canvas.height)
      gl.uniform1f(uTime, elapsedSec)
      gl.uniform2f(uMouse, mouseCurrent.x, mouseCurrent.y)
      gl.uniform2f(uMouseVel, mouseVel.x, mouseVel.y)
      gl.uniform1f(uMouseActive, mouseActiveCurrent)
      gl.uniform2fv(uRipples, rippleCoords)
      gl.uniform1fv(uRippleTimes, rippleAges)

      gl.drawArrays(gl.TRIANGLES, 0, 6)
      rafId = window.requestAnimationFrame(render)
    }

    rafId = window.requestAnimationFrame(render)

    return () => {
      window.cancelAnimationFrame(rafId)
      window.removeEventListener('resize', handleResize)
      window.removeEventListener('mousemove', handleMouseMove)
      window.removeEventListener('mousedown', handleMouseDown)
      if (gl) {
        if (quadBuffer) gl.deleteBuffer(quadBuffer)
        gl.deleteProgram(program)
        gl.deleteShader(vertexShader)
        gl.deleteShader(fragmentShader)
      }
    }
  }, [])

  return (
    <div
      aria-hidden="true"
      style={{
        position: 'fixed',
        inset: 0,
        width: '100vw',
        height: '100vh',
        pointerEvents: 'none',
        zIndex: 0,
        opacity: entered ? 1 : 0,
        transition: 'opacity 900ms cubic-bezier(0.16, 1, 0.3, 1)',
        backgroundColor: '#000000',
      }}
    >
      <canvas
        ref={canvasRef}
        style={{
          position: 'fixed',
          inset: 0,
          width: '100vw',
          height: '100vh',
          display: 'block',
          pointerEvents: 'none',
          zIndex: 0,
        }}
      />

      {/* Soft readability scrim between WebGL canvas (z:0) and menu UI (z:10) */}
      <div
        style={{
          position: 'fixed',
          inset: 0,
          width: '100vw',
          height: '100vh',
          pointerEvents: 'none',
          zIndex: 5,
          background:
            'radial-gradient(ellipse 56% 60% at 0% 0%, rgba(0, 0, 0, 0.72) 0%, rgba(0, 0, 0, 0.28) 46%, rgba(0, 0, 0, 0) 78%), linear-gradient(90deg, rgba(0, 0, 0, 0.92) 0%, rgba(0, 0, 0, 0.68) 26%, rgba(0, 0, 0, 0.18) 46%, rgba(0, 0, 0, 0) 68%)',
        }}
      />
    </div>
  )
}
