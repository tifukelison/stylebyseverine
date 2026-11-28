<script setup lang="ts">
/**
 * Hero: video → sunglasses.
 *
 *  Stage 0  The video fills the whole screen (it is the view *through* the
 *           founder's left lens, with the camera pushed all the way in).
 *  Stage 1  One scroll / swipe / key press plays a smooth, spring-driven fold: the
 *           camera pulls back, the video settles into the left lens, the right
 *           lens slides in with the same footage and the portrait fades in.
 *           The header is still hidden.
 *  On mobile (phones, touch tablets) stage 0 is skipped: the hero always
 *  starts on the folded portrait and never unfolds back to the full-screen video.
 *  After that the page scrolls natively: the next downward gesture glides the
 *  work section in, and the header appears once that white panel reaches it.
 *  Scrolling up at the top of the page steps back: 1 → 0. Arriving back
 *  at the top from further down, the first upward scroll is ignored (a beat
 *  to stop on the composition); the next one brings the video back.
 *  While the video fills the screen, a "Scroll" hint with a chevron bobs
 *  slowly at the bottom.
 *
 * The full-screen intro plays once per browser session (tab). Coming back to
 * the home page afterwards (Back button, logo, "Home") starts on the folded
 * portrait, with the footage playing in her glasses; one scroll up still
 * brings the full-screen video back. Back/forward also restores the scroll
 * position (Nuxt's router does this), so visitors land where they left.
 *
 * Only ONE <video> decodes/plays. The second lens is a <canvas> that copies
 * every decoded frame from it.
 *
 * A subtle inverse mouse parallax moves the founder (and the lens footage
 * with her) opposite to the cursor, via the CSS `translate` property so it
 * stacks with the camera transform instead of replacing it.
 *
 * ── Shared coordinate space ────────────────────────────────────────────────
 * Everything lives in the background's native pixel space (2688 × 1541):
 *  - bg_chair.webp fills the scene (WebP copy of bg_chair.png, ~30× smaller).
 *  - Close_up_founder.webp (1784 × 1370, transparent) is scaled to the scene height,
 *    centred horizontally and bottom-aligned.
 *  - glasses_video_object.svg (viewBox 346 × 107) is authored 1:1 in the
 *    founder image's pixel space; its top-left sits at (730, 397) there
 *    (measured by fitting the SVG lens paths to the dark lens pixels).
 * The lens shapes (clip paths + geometry) are read from that SVG file itself.
 *
 * ── Scanlines ──────────────────────────────────────────────────────────────
 * Thick white lines on a canvas inside the scene, between the background and
 * the founder (so she covers them). Driven by the fold progress: they open
 * from the screen's centre line like barn doors — top half up, bottom half
 * down — with a wave that flattens, and fade out completely by the time
 * she's in focus. Redrawn only while the fold is moving.
 *
 * ── Lookbook teaser ────────────────────────────────────────────────────────
 * Once the hero's images have loaded and the fold has settled, a right-aligned
 * heading explaining the lookbook fades up on the right, followed by a
 * "See lookbook" link. Unfolding hides it again; the next fold replays it.
 */
import glassesSvg from '~~/public/images/glasses_video_object.svg?raw'

const SCENE_W = 2688
const SCENE_H = 1541

const FOUNDER_W = 1784
const FOUNDER_H = 1370
const FOUNDER_SCALE = SCENE_H / FOUNDER_H
const FOUNDER_LEFT = (SCENE_W - FOUNDER_W * FOUNDER_SCALE) / 2

const LENS_SVG_W = 346 // = SVG viewBox size, in founder-image pixels
const LENS_SVG_H = 107
const LENS_SVG_X = 730 // SVG position in founder-image pixels
const LENS_SVG_Y = 397

/** Glasses box (the SVG's viewBox) in scene pixels. */
const GLASSES = {
  x: FOUNDER_LEFT + LENS_SVG_X * FOUNDER_SCALE,
  y: LENS_SVG_Y * FOUNDER_SCALE,
  w: LENS_SVG_W * FOUNDER_SCALE,
  h: LENS_SVG_H * FOUNDER_SCALE,
}

/* ── Backdrop word (behind her head) ─────────────────────────────────────── */
// Each line is a long strip (far wider than the scene) that drifts left ↔ right.
const SEP = '   ·   '
/** Repeat `words` on both sides of `centre` so the strip stays symmetric. */
const strip = (centre: string, words: string[], reps = 2) => {
  const side = Array.from({ length: reps }, () => words).flat()
  return [...[...side].reverse(), centre, ...side].join(SEP)
}
const { t } = useI18n()
const WORD_LINES = computed(() => [
  // Behind her head: "UNFORGETTABLE" sits in the middle at rest.
  { text: strip(t('hero.wordTop'), [t('hero.wordTop2'), t('hero.wordTop')]), top: '8%', reverse: false },
  // Lower line, behind her shoulders and the sofa (no sheen).
  { text: strip(t('hero.wordLow'), [t('hero.wordLow2'), t('hero.wordLow')]), top: '70%', reverse: true },
])

/* Lens inner shadow, in glasses-SVG units (≈ founder-image pixels). */
const RIM_WIDTH = 14 // stroke width; about half of it shows inside the lens
const RIM_BLUR = 5 // softness
const RIM_OPACITY = 0.35

/** Vertical focal point used when "cover" crops the scene top/bottom. */
const FOCAL_Y = 0.35

const pct = (v: number, of: number) => `${((v / of) * 100).toFixed(4)}%`
const sceneStyle = {
  '--scene-ar': `${SCENE_W / SCENE_H}`,
  '--focal-y': `${FOCAL_Y}`,
}
const founderStyle = {
  left: pct(FOUNDER_LEFT, SCENE_W),
  width: pct(FOUNDER_W * FOUNDER_SCALE, SCENE_W),
}

/* ── Fold timeline (fractions of the fold animation) ─────────────────────── */
const T = {
  camera: [0, 1] as const, // full-screen video → final composition
  portrait: [0.06, 0.3] as const, // portrait fades in around the lenses
  statement: [0.72, 1] as const, // positioning statement fades in
}
/*
 * The fold is driven by a critically damped spring: it starts from rest,
 * accelerates, then settles softly into place (spring-in/out, no overshoot,
 * so the image edges never show). Interruptible: reversing mid-fold keeps
 * the current velocity. ~95% there after ≈1.2s (desktop).
 */
const SPRING_W = 4.2 // angular frequency (higher = faster)
/** Same query as the CSS that pre-paints the folded hero on mobile. */
const MOBILE_QUERY = '(max-width: 767px), (pointer: coarse)'
const AT_TOP_PX = 1 // tolerate fractional scroll positions at the top
const SWIPE_PX = 24 // touch distance that counts as a swipe

/* ── Mouse parallax ───────────────────────────────────────────────────────── */
const PARALLAX_X = 14 // max screen px at the hero's edge
const PARALLAX_Y = 9
const PARALLAX_EASE_MS = 140 // smoothing time constant

/* ── Scanlines ────────────────────────────────────────────────────────────── */
const LINE_GAP = 14 // screen px between lines
const LINE_WIDTH = 3.5 // screen px
const LINE_FLOW = 3 // gaps each line drifts outward over the fold
const WAVE_AMP = 26 // px of wave at the start of the fold (0 at the end)
const WAVE_LEN = 340 // px wavelength along the line
const WAVE_TURNS = 1.5 // wave phase cycles over the fold
const LINE_ALPHA = 0.55
const LINE_FADE = [0.45, 0.95] as const // fold range over which the lines fade out
const LINE_OPEN = 1.6 // >1: the centre opens faster than linear (the "doors")

/* ── Lookbook teaser ──────────────────────────────────────────────────────── */
const INTRO_KEY = 'sbs:hero-intro-seen' // sessionStorage: intro already watched this session
const TOP_SETTLE_MS = 600 // after arriving at the top, ignore scrolls this long (momentum)

const uid = String(useId()).replace(/[^\w-]/g, '')
const clipIds = [`lens-clip-a-${uid}`, `lens-clip-b-${uid}`]

const section = ref<HTMLElement | null>(null)
const stage = ref<HTMLElement | null>(null)
const scene = ref<HTMLElement | null>(null)
const founder = ref<HTMLImageElement | null>(null)
const statement = ref<HTMLElement | null>(null)
const defs = ref<SVGDefsElement | null>(null)
const lensA = ref<HTMLElement | null>(null)
const lensB = ref<HTMLElement | null>(null)
const sheenA = ref<HTMLElement | null>(null)
const sheenB = ref<HTMLElement | null>(null)
let rims: SVGSVGElement[] = [] // inner-shadow overlays, one per lens (built with the clip paths)
const video = ref<HTMLVideoElement | null>(null)
const mirror = ref<HTMLCanvasElement | null>(null)
const lines = ref<HTMLCanvasElement | null>(null)
const teaser = ref<HTMLElement | null>(null)
const hint = ref<HTMLElement | null>(null)

const reducedMotion = ref(false)

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const seg = (p: number, [a, b]: readonly [number, number]) => clamp((p - a) / (b - a))
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
const lerp = (a: number, b: number, t: number) => a + (b - a) * t

type Pt = { x: number; y: number }
type Box = { x: number; y: number; w: number; h: number }

/** Lens outlines as fractions (0–1) of the glasses box, left lens first. */
let lensPolys: Pt[][] = []

// Plain (non-reactive) state so animation never triggers Vue re-renders.
const geo = {
  ready: false,
  w: 0,
  h: 0,
  ox: 0, // scene layout origin within the stage
  oy: 0,
  sw: 0, // scene layout size
  sh: 0,
  s0: 1, // camera scale at which the left lens covers the screen
  f0: { x: 0, y: 0 } as Pt, // scene point at screen centre at the start
}

let progress = 0 // 0 = full-screen video, 1 = video in the glasses
let heroStage: 0 | 1 = 0 // 0 = full-screen video, 1 = folded into the glasses
let gestureLocked = false
let heroCovered = false
let fold: { to: 0 | 1 } | null = null // active spring target
let foldVel = 0 // spring velocity, progress units / s
let rafId = 0
let lastFrame = 0
const isNewWheelGesture = createWheelGesture()
let touchStartY = 0
let touchHandled = false
let isMobile = false
let cameFromBelow = false // folded, scrolled down, and came back to the top
let arrivedTopAt = 0
let arrivedAtTop = true
const parallax = { x: 0, y: 0, tx: 0, ty: 0 } // current + target, screen px

/* ── SVG parsing: build clip paths + lens polygons from the asset ───────── */
function buildLensesFromSvg() {
  const doc = new DOMParser().parseFromString(glassesSvg, 'image/svg+xml')
  const root = doc.documentElement as unknown as SVGSVGElement
  const [vbX, vbY, vbW, vbH] = (root.getAttribute('viewBox') || `0 0 ${LENS_SVG_W} ${LENS_SVG_H}`)
    .split(/[\s,]+/)
    .map(Number) as [number, number, number, number]
  const ns = 'http://www.w3.org/2000/svg'
  const tmpSvg = document.createElementNS(ns, 'svg')

  const lenses = Array.from(doc.querySelectorAll('path')).map((src) => {
    // Compose the transforms of the path and all its ancestors.
    let m = new DOMMatrix()
    const chain: Element[] = []
    for (let el: Element | null = src; el && el !== root; el = el.parentElement) chain.unshift(el)
    for (const el of chain) {
      const t = el.getAttribute('transform')
      if (!t) continue
      const g = document.createElementNS(ns, 'g')
      g.setAttribute('transform', t)
      const c = g.transform.baseVal.consolidate()
      if (c) m = m.multiply(DOMMatrix.fromMatrix(c.matrix))
    }
    // viewBox units → 0–1 of the glasses box
    const toBox = new DOMMatrix([1 / vbW, 0, 0, 1 / vbH, -vbX / vbW, -vbY / vbH]).multiply(m)

    const path = document.createElementNS(ns, 'path')
    path.setAttribute('d', src.getAttribute('d') || '')
    tmpSvg.appendChild(path)
    const len = path.getTotalLength()
    const poly: Pt[] = []
    const N = 96
    for (let i = 0; i < N; i++) {
      const pt = path.getPointAtLength((i / N) * len)
      const q = toBox.transformPoint(new DOMPoint(pt.x, pt.y))
      poly.push({ x: q.x, y: q.y })
    }
    path.setAttribute(
      'transform',
      `matrix(${toBox.a} ${toBox.b} ${toBox.c} ${toBox.d} ${toBox.e} ${toBox.f})`,
    )
    const cx = poly.reduce((s, p) => s + p.x, 0) / poly.length
    return { path, poly, cx }
  })

  lenses.sort((a, b) => a.cx - b.cx) // left lens first
  lenses.slice(0, 2).forEach((l, i) => {
    const clip = document.createElementNS(ns, 'clipPath')
    clip.setAttribute('id', clipIds[i]!)
    clip.setAttribute('clipPathUnits', 'objectBoundingBox')
    clip.appendChild(l.path)
    defs.value?.appendChild(clip)
  })
  lensPolys = lenses.slice(0, 2).map((l) => l.poly)

  // Inner shadow along each lens edge: the lens outline as a blurred dark
  // stroke. The lens box is already clipped to the outline, so only the inner
  // half of the stroke shows. Drawn in viewBox units (uniform scale, since the
  // box keeps the glasses' aspect), between the footage and the sheen.
  rims.forEach((r) => r.remove())
  rims = []
  lenses.slice(0, 2).forEach((l, i) => {
    const box = [lensA.value, lensB.value][i]
    if (!box) return
    const svg = document.createElementNS(ns, 'svg')
    svg.setAttribute('class', 'hero__rim')
    // Inline: scoped component styles don't reach script-created elements.
    svg.style.cssText =
      'position:absolute;inset:0;width:100%;height:100%;opacity:0;overflow:visible;pointer-events:none'
    svg.setAttribute('viewBox', `0 0 ${vbW} ${vbH}`)
    svg.setAttribute('preserveAspectRatio', 'none')
    svg.setAttribute('aria-hidden', 'true')
    const filterId = `${clipIds[i]}-rim`
    const filter = document.createElementNS(ns, 'filter')
    filter.setAttribute('id', filterId)
    filter.setAttribute('x', '-20%')
    filter.setAttribute('y', '-20%')
    filter.setAttribute('width', '140%')
    filter.setAttribute('height', '140%')
    const blur = document.createElementNS(ns, 'feGaussianBlur')
    blur.setAttribute('stdDeviation', String(RIM_BLUR))
    filter.appendChild(blur)
    const defsEl = document.createElementNS(ns, 'defs')
    defsEl.appendChild(filter)
    const g = document.createElementNS(ns, 'g')
    g.setAttribute('transform', `scale(${vbW} ${vbH})`)
    const edge = l.path.cloneNode() as SVGPathElement
    edge.setAttribute('fill', 'none')
    edge.setAttribute('stroke', '#000')
    edge.setAttribute('stroke-opacity', String(RIM_OPACITY))
    edge.setAttribute('stroke-width', String(RIM_WIDTH))
    edge.setAttribute('filter', `url(#${filterId})`)
    g.appendChild(edge)
    svg.append(defsEl, g)
    box.insertBefore(svg, [sheenA.value, sheenB.value][i] ?? null)
    rims.push(svg)
  })
}

function inside(p: Pt, poly: Pt[]) {
  let c = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i]!, b = poly[j]!
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) c = !c
  }
  return c
}

/** Largest rectangle of the given aspect inside the polygon → centre + half height. */
function inscribedRect(poly: Pt[], aspect: number) {
  const xs = poly.map((p) => p.x), ys = poly.map((p) => p.y)
  const minX = Math.min(...xs), maxX = Math.max(...xs)
  const minY = Math.min(...ys), maxY = Math.max(...ys)
  const probe = [-1, -0.5, 0, 0.5, 1]
  const fits = (c: Pt, hh: number) => {
    const hw = hh * aspect
    for (const u of probe)
      for (const v of [-1, 1])
        if (!inside({ x: c.x + u * hw, y: c.y + v * hh }, poly) || !inside({ x: c.x + v * hw, y: c.y + u * hh }, poly))
          return false
    return true
  }
  let best = { c: { x: (minX + maxX) / 2, y: (minY + maxY) / 2 }, hh: 0 }
  for (let i = 0; i <= 12; i++) {
    for (let j = 0; j <= 8; j++) {
      const c = { x: lerp(minX, maxX, 0.25 + 0.5 * (i / 12)), y: lerp(minY, maxY, 0.25 + 0.5 * (j / 8)) }
      if (!inside(c, poly)) continue
      let lo = best.hh, hi = (maxY - minY) / 2
      if (!fits(c, lo || 1e-6)) continue
      for (let k = 0; k < 18; k++) {
        const mid = (lo + hi) / 2
        if (fits(c, mid)) lo = mid
        else hi = mid
      }
      if (lo > best.hh) best = { c, hh: lo }
    }
  }
  return best
}

/* ── Geometry ────────────────────────────────────────────────────────────── */
/** Glasses box in scene-local layout px. */
function glassesLocal(): Box {
  return {
    x: geo.sw * (GLASSES.x / SCENE_W),
    y: geo.sh * (GLASSES.y / SCENE_H),
    w: geo.sw * (GLASSES.w / SCENE_W),
    h: geo.sh * (GLASSES.h / SCENE_H),
  }
}

function measure() {
  const st = stage.value, sc = scene.value
  if (!st || !sc || !lensPolys.length) return
  geo.w = st.clientWidth
  geo.h = st.clientHeight
  geo.ox = sc.offsetLeft
  geo.oy = sc.offsetTop
  geo.sw = sc.offsetWidth
  geo.sh = sc.offsetHeight

  // Left lens polygon in scene-local px, then the biggest screen-shaped
  // rectangle that fits inside it: zooming that rectangle to the viewport
  // makes the lens (and therefore the video) cover the entire screen.
  const g = glassesLocal()
  const poly = lensPolys[0]!.map((p) => ({ x: g.x + p.x * g.w, y: g.y + p.y * g.h }))
  const r = inscribedRect(poly, geo.w / geo.h)
  geo.s0 = Math.max(1, (geo.h / 2 / r.hh) * 1.02)
  geo.f0 = r.c
  geo.ready = true
  sizeLines()
}

/* ── Video ──────────────────────────────────────────────────────────────── */
function playVideo() {
  const v = video.value
  if (!v || !v.paused) return
  v.muted = true // must be set as a property for autoplay policies
  v.play()?.catch(() => {})
}

/** Copy every decoded frame of the single video into the second lens. */
let frameHandle = 0
let useVfc = false
function drawMirror() {
  const v = video.value, c = mirror.value
  if (!v || !c || v.readyState < 2) return
  if (c.width !== v.videoWidth || c.height !== v.videoHeight) {
    c.width = v.videoWidth
    c.height = v.videoHeight
  }
  c.getContext('2d')?.drawImage(v, 0, 0, c.width, c.height)
}
function mirrorLoop() {
  drawMirror()
  const v = video.value
  if (!v) return
  frameHandle = useVfc
    ? (v as any).requestVideoFrameCallback(mirrorLoop)
    : requestAnimationFrame(mirrorLoop)
}
function stopMirror() {
  const v = video.value
  if (!frameHandle) return
  if (useVfc && v) (v as any).cancelVideoFrameCallback(frameHandle)
  else cancelAnimationFrame(frameHandle)
  frameHandle = 0
}

/* ── Scanlines ─────────────────────────────────────────────────────────────
 * The canvas lives INSIDE the scene, between the background and the founder,
 * so she naturally covers it. It is counter-positioned so that, after the
 * scene's camera transform, it covers exactly the screen at 1:1 pixels.
 */
let linesCtx: CanvasRenderingContext2D | null = null
let linesDpr = 1
let linesT = -1 // last drawn fold value (redraw only when it changes)

function sizeLines() {
  const c = lines.value
  if (!c) return
  linesDpr = Math.min(1.5, window.devicePixelRatio || 1)
  c.width = Math.max(1, Math.round(geo.w * linesDpr))
  c.height = Math.max(1, Math.round(geo.h * linesDpr))
  linesCtx = c.getContext('2d')
  linesT = -1
}

/** Draw the lines for fold progress t (0 → 1). Nothing is left at t = 1. */
function drawScanlines(t: number) {
  const ctx = linesCtx, c = lines.value
  if (!ctx || !c || t === linesT) return
  linesT = t
  const { w, h } = geo
  ctx.setTransform(linesDpr, 0, 0, linesDpr, 0, 0)
  ctx.clearRect(0, 0, w, h)

  const fade = 1 - ease(seg(t, LINE_FADE))
  c.style.visibility = fade > 0 ? 'visible' : 'hidden'
  if (fade <= 0) return

  const moving = 1 - t
  const amp = WAVE_AMP * moving * moving
  const phase = -t * WAVE_TURNS * Math.PI * 2
  const cy = h / 2
  // The centre opens like barn doors: top half goes up, bottom half goes
  // down, and the gap grows until every line has left the screen.
  const open = Math.pow(t, LINE_OPEN) * (cy + amp)
  const drift = t * LINE_FLOW * LINE_GAP
  const k = (Math.PI * 2) / WAVE_LEN
  const step = 20

  ctx.strokeStyle = '#fff'
  ctx.lineWidth = LINE_WIDTH
  ctx.lineCap = 'round'
  ctx.globalAlpha = LINE_ALPHA * fade
  ctx.beginPath()
  for (let i = 0; ; i++) {
    const d = open + drift + i * LINE_GAP + LINE_GAP / 2
    if (d > cy + amp + LINE_WIDTH) break
    // Wave grows with distance from the centre so the opening reads as a fold.
    const a = amp * (0.4 + 0.6 * Math.min(1, d / cy))
    for (const dir of [-1, 1]) {
      const y0 = cy + dir * d
      if (a < 0.1) {
        ctx.moveTo(0, y0)
        ctx.lineTo(w, y0)
        continue
      }
      for (let x = -step; x <= w + step; x += step) {
        const y = y0 + dir * a * Math.sin(x * k + phase + i * 0.35)
        if (x === -step) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
    }
  }
  ctx.stroke()
}

/** Keep the canvas covering the screen 1:1 under the scene's camera transform. */
function placeLines(tx: number, ty: number, s: number) {
  const c = lines.value
  if (!c) return
  c.style.left = `${-tx / s - geo.ox / s}px`
  c.style.top = `${-ty / s - geo.oy / s}px`
  c.style.width = `${geo.w / s}px`
  c.style.height = `${geo.h / s}px`
}

/* ── Intro once per session ─────────────────────────────────────────────── */
function introSeen() {
  try {
    return sessionStorage.getItem(INTRO_KEY) === '1'
  } catch {
    return false // storage blocked: just play the intro
  }
}
function markIntroSeen() {
  try {
    sessionStorage.setItem(INTRO_KEY, '1')
  } catch {}
}

/* ── Lookbook teaser ────────────────────────────────────────────────────── */
let teaserShown = false
let heroLoaded = false // background and portrait decoded

/** Show the teaser once the hero's images have loaded and she's in focus. */
function maybeShowFrame() {
  if (teaserShown || !heroLoaded || fold || progress < 1) return
  teaserShown = true
  teaser.value?.classList.add('is-shown')
}

function hideFrame() {
  if (!teaserShown) return
  teaserShown = false
  teaser.value?.classList.remove('is-shown')
}

/** Wait for the hero's own images (background, portrait). */
function waitForHeroImages() {
  const imgs = Array.from(scene.value?.querySelectorAll('img') ?? [])
  Promise.all(
    imgs.map((img) =>
      img.complete
        ? Promise.resolve()
        : new Promise<void>((done) => {
            img.addEventListener('load', () => done(), { once: true })
            img.addEventListener('error', () => done(), { once: true })
          }),
    ),
  ).then(() => {
    heroLoaded = true
    maybeShowFrame()
  })
}

/* ── Stage machine: one gesture = one step ──────────────────────────────── */
// The header is not controlled here: it appears when <WorkSection> scrolls in.
function animateFold(to: 0 | 1) {
  if (progress === to && !fold) return
  fold = { to }
  requestFrame()
}

/** True while the fold is visibly moving (the spring's last ~2% doesn't block gestures). */
function folding() {
  return !!fold && Math.abs(fold.to - progress) > 0.02
}

function setStage(s: 0 | 1) {
  heroStage = s
}

/** Jump straight to the final composition (no fold animation). */
function settleFolded() {
  fold = null
  foldVel = 0
  heroStage = 1
  progress = 1
}

/** Would a gesture in this direction be handled by the hero (block native scroll)? */
function captures(dir: 1 | -1) {
  if (reducedMotion.value) return false
  // Swallow the rest of the gesture that started a fold (trackpad inertia),
  // so it can't carry straight on into the next section.
  if (folding() || gestureLocked) return true
  if (heroStage === 0) return true
  if (isMobile) return false // mobile never unfolds: native scroll only
  return dir < 0 && window.scrollY <= AT_TOP_PX // at the top: scrolling up unfolds
}

/** Fold (dir 1) or unfold (dir -1). Folded + down = native scroll onwards. */
function step(dir: 1 | -1) {
  if (reducedMotion.value || folding()) return
  if (dir > 0 && heroStage === 0) {
    setStage(1)
    animateFold(1)
    gestureLocked = true
  } else if (dir < 0 && heroStage === 1 && !isMobile && window.scrollY <= AT_TOP_PX) {
    if (cameFromBelow) {
      // Back at the top from further down: hold here. Momentum right after
      // arriving doesn't count; the first deliberate scroll only disarms.
      if (performance.now() - arrivedTopAt >= TOP_SETTLE_MS) cameFromBelow = false
      gestureLocked = true
      return
    }
    hideFrame()
    setStage(0)
    animateFold(0)
    gestureLocked = true
  }
}

function onWheel(e: WheelEvent) {
  if (e.ctrlKey || Math.abs(e.deltaY) < Math.abs(e.deltaX)) return // pinch-zoom / sideways
  const fresh = isNewWheelGesture(e) // one swipe + its momentum = one gesture
  if (fresh && !folding()) gestureLocked = false
  const dir = e.deltaY > 0 ? 1 : -1
  if (Math.abs(e.deltaY) < 1) {
    if (captures(dir)) e.preventDefault() // tiny momentum deltas must not leak
    return
  }
  if (fresh) step(dir)
  if (captures(dir)) e.preventDefault()
}

function onTouchStart(e: TouchEvent) {
  touchStartY = e.touches[0]?.clientY ?? 0
  touchHandled = false
  if (!folding()) gestureLocked = false
}
function onTouchMove(e: TouchEvent) {
  const dy = touchStartY - (e.touches[0]?.clientY ?? touchStartY)
  if (Math.abs(dy) < 4) return
  const dir = dy > 0 ? 1 : -1
  if (!touchHandled && Math.abs(dy) > SWIPE_PX) {
    touchHandled = true
    step(dir)
  }
  if (captures(dir) && e.cancelable) e.preventDefault()
}

const DOWN_KEYS = new Set(['ArrowDown', 'PageDown', ' ', 'Spacebar'])
const UP_KEYS = new Set(['ArrowUp', 'PageUp'])
function onKeyDown(e: KeyboardEvent) {
  const t = e.target as HTMLElement | null
  if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(t.tagName))) return
  const dir = DOWN_KEYS.has(e.key) && !e.shiftKey ? 1 : UP_KEYS.has(e.key) || (e.key === ' ' && e.shiftKey) ? -1 : 0
  if (!dir) return
  if (!e.repeat) {
    gestureLocked = false
    step(dir)
  }
  if (captures(dir)) e.preventDefault()
}

/** Scrollbar drags / anchor jumps past the hero: finish the fold. */
function onScroll() {
  const y = window.scrollY
  if (heroStage === 1) {
    if (y > AT_TOP_PX) cameFromBelow = true
    else if (cameFromBelow && !arrivedAtTop) arrivedTopAt = performance.now()
    arrivedAtTop = y <= AT_TOP_PX
  }
  if (y > 0 && heroStage === 0 && !reducedMotion.value) {
    setStage(1)
    animateFold(1)
  }
  // The hero stays pinned under the next section; pause once it's fully covered.
  const covered = y >= (stage.value?.offsetHeight ?? window.innerHeight)
  if (covered !== heroCovered) {
    heroCovered = covered
    if (covered) video.value?.pause()
    else playVideo()
  }
}

/* ── Mouse parallax (inverse) ───────────────────────────────────────────── */
function onPointerMove(e: PointerEvent) {
  if (e.pointerType !== 'mouse' || !stage.value) return
  const r = stage.value.getBoundingClientRect()
  const nx = clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1, 1) // -1 … 1 from centre
  const ny = clamp(((e.clientY - r.top) / r.height) * 2 - 1, -1, 1)
  parallax.tx = -nx * PARALLAX_X
  parallax.ty = -ny * PARALLAX_Y
  requestFrame()
}
function onPointerLeave() {
  parallax.tx = 0
  parallax.ty = 0
  requestFrame()
}

/* ── Frame loop ─────────────────────────────────────────────────────────── */
function requestFrame() {
  if (!rafId) {
    lastFrame = performance.now()
    rafId = requestAnimationFrame(frame)
  }
}

function frame(now: number) {
  rafId = 0
  const dt = clamp(now - lastFrame, 0, 64)
  lastFrame = now

  if (fold) {
    // Critically damped spring, integrated in small fixed sub-steps.
    const w = SPRING_W
    let remaining = dt / 1000
    while (remaining > 0) {
      const h = Math.min(remaining, 1 / 240)
      const acc = w * w * (fold.to - progress) - 2 * w * foldVel
      foldVel += acc * h
      progress += foldVel * h
      remaining -= h
    }
    progress = clamp(progress)
    if (Math.abs(fold.to - progress) < 0.0006 && Math.abs(foldVel) < 0.01) {
      progress = fold.to
      foldVel = 0
      fold = null
      if (progress === 1) {
        markIntroSeen()
        maybeShowFrame()
      }
    }
  }

  // Frame-rate independent smoothing towards the cursor target.
  const a = 1 - Math.exp(-dt / PARALLAX_EASE_MS)
  parallax.x += (parallax.tx - parallax.x) * a
  parallax.y += (parallax.ty - parallax.y) * a
  const settled = Math.abs(parallax.tx - parallax.x) < 0.01 && Math.abs(parallax.ty - parallax.y) < 0.01
  if (settled) {
    parallax.x = parallax.tx
    parallax.y = parallax.ty
  }

  render()
  if (fold || !settled) requestFrame()
}

function render() {
  if (!geo.ready) return
  const p = reducedMotion.value ? 1 : progress

  // Camera: scale eases from s0 → 1 in log space (constant-feeling zoom),
  // while the focus point glides from the left lens to the frame centre.
  const t = seg(p, T.camera) // easing comes from the spring
  const s = Math.exp(Math.log(geo.s0) * (1 - t))
  // Move the focus in proportion to the visible window size (1/s), so the
  // lens stays anchored while zoomed in and only drifts to centre at the end.
  const k = geo.s0 > 1 ? (1 / s - 1 / geo.s0) / (1 - 1 / geo.s0) : 1
  const f1 = { x: geo.w / 2 - geo.ox, y: geo.h / 2 - geo.oy }
  const fx = lerp(geo.f0.x, f1.x, k), fy = lerp(geo.f0.y, f1.y, k)
  const tx = geo.w / 2 - geo.ox - s * fx
  const ty = geo.h / 2 - geo.oy - s * fy

  const portrait = ease(seg(p, T.portrait))
  const sc = scene.value!
  sc.style.transform = t < 1 ? `translate3d(${tx}px, ${ty}px, 0) scale(${s})` : ''
  sc.style.opacity = String(portrait)
  sc.style.visibility = portrait > 0 ? 'visible' : 'hidden'

  // Inverse parallax, in screen px. Only active once the portrait is in view;
  // the founder's local offset is divided by the camera scale so the on-screen
  // movement stays small at every zoom level. (The artwork never gets this
  // offset — it stays perfectly still, unaffected by the pointer.)
  const px = parallax.x * t, py = parallax.y * t
  if (founder.value) founder.value.style.translate = px || py ? `${px / s}px ${py / s}px` : ''

  // Scanlines (inside the scene, behind her). Only redrawn while the fold moves.
  if (portrait > 0) {
    placeLines(tx, ty, s)
    drawScanlines(t)
  }

  // "Scroll" hint: only while the video fills the screen.
  if (hint.value) {
    const h = 1 - clamp(p / 0.12)
    hint.value.style.opacity = h.toFixed(3)
    hint.value.style.visibility = h > 0 ? 'visible' : 'hidden'
  }

  const st = ease(seg(p, T.statement))
  if (statement.value) {
    statement.value.style.opacity = String(st)
    statement.value.style.translate = `0 ${(1 - st) * 12}px`
    statement.value.style.visibility = st > 0 ? 'visible' : 'hidden'
  }

  // Glasses box on screen (same mapping as the scene transform + parallax),
  // so the lens footage always moves with the founder.
  const gl = glassesLocal()
  const G: Box = {
    x: geo.ox + tx + s * gl.x + px,
    y: geo.oy + ty + s * gl.y + py,
    w: s * gl.w,
    h: s * gl.h,
  }

  const layers = [
    { box: lensA.value, media: video.value, sheen: sheenA.value },
    { box: lensB.value, media: mirror.value, sheen: sheenB.value },
  ]
  lensPolys.forEach((poly, i) => {
    const { box, media, sheen } = layers[i] ?? {}
    if (!box || !media) return
    box.style.left = `${G.x}px`
    box.style.top = `${G.y}px`
    box.style.width = `${G.w}px`
    box.style.height = `${G.h}px`
    box.style.clipPath = `url(#${clipIds[i]})`

    // Frame the footage on the visible part of this lens: the whole screen at
    // the start, the lens's own bounds at the end.
    const xs = poly.map((q) => G.x + q.x * G.w), ys = poly.map((q) => G.y + q.y * G.h)
    const L = Math.max(0, Math.min(...xs)), R = Math.min(geo.w, Math.max(...xs))
    const Tp = Math.max(0, Math.min(...ys)), B = Math.min(geo.h, Math.max(...ys))
    const visible = R > L && B > Tp
    box.style.visibility = visible ? 'visible' : 'hidden'
    if (!visible) return
    media.style.left = `${L - G.x}px`
    media.style.top = `${Tp - G.y}px`
    media.style.width = `${R - L}px`
    media.style.height = `${B - Tp}px`
    if (sheen) sheen.style.opacity = String(portrait)
    const rim = rims[i]
    if (rim) rim.style.opacity = String(portrait)
  })
}

function onResize() {
  measure()
  render()
  maybeShowFrame()
}

let ro: ResizeObserver | null = null
let mq: MediaQueryList | null = null
let mqMobile: MediaQueryList | null = null

function applyMotionPreference() {
  reducedMotion.value = !!mq?.matches
  if (reducedMotion.value) {
    // No fold animation: final composition with the video in the lenses.
    settleFolded()
  }
  nextTick(onResize)
}

/** Mobile skips the full-screen video: always the folded portrait. */
function onMobileChange() {
  isMobile = !!mqMobile?.matches
  if (isMobile && (heroStage === 0 || fold)) {
    settleFolded()
    nextTick(onResize)
  }
}

const listenOpts = { passive: false } as const

onMounted(() => {
  buildLensesFromSvg()

  // The portrait is hidden behind the video at first; decode its large images
  // up front so the first frames of the fold don't stall on decoding.
  scene.value?.querySelectorAll('img').forEach((img) => img.decode?.().catch(() => {}))

  // The photo frame waits for the hero's images to finish loading.
  waitForHeroImages()

  mqMobile = window.matchMedia(MOBILE_QUERY)
  isMobile = mqMobile.matches

  // Mobile, intro already watched this session, or landing part-way down the
  // page (scroll restoration): start folded, on the portrait.
  if (isMobile || introSeen() || window.scrollY > 0) {
    heroStage = 1
    progress = 1
  }

  const v = video.value
  if (v) {
    v.muted = true
    useVfc = 'requestVideoFrameCallback' in v
    v.addEventListener('loadeddata', drawMirror)
    mirrorLoop()
    playVideo()
  }

  onScroll()

  window.addEventListener('wheel', onWheel, listenOpts)
  window.addEventListener('touchstart', onTouchStart, { passive: true })
  window.addEventListener('touchmove', onTouchMove, listenOpts)
  window.addEventListener('keydown', onKeyDown)
  window.addEventListener('scroll', onScroll, { passive: true })

  mqMobile.addEventListener('change', onMobileChange)

  mq = window.matchMedia('(prefers-reduced-motion: reduce)')
  mq.addEventListener('change', applyMotionPreference)
  ro = new ResizeObserver(onResize)
  if (stage.value) ro.observe(stage.value)
  applyMotionPreference()
})

onBeforeUnmount(() => {
  window.removeEventListener('wheel', onWheel)
  window.removeEventListener('touchstart', onTouchStart)
  window.removeEventListener('touchmove', onTouchMove)
  window.removeEventListener('keydown', onKeyDown)
  window.removeEventListener('scroll', onScroll)
  mq?.removeEventListener('change', applyMotionPreference)
  mqMobile?.removeEventListener('change', onMobileChange)
  ro?.disconnect()
  if (rafId) cancelAnimationFrame(rafId)
  stopMirror()
  const v = video.value
  if (v) {
    v.removeEventListener('loadeddata', drawMirror)
    v.pause()
  }
})
</script>

<template>
  <section
    ref="section"
    class="hero"
    :class="{ 'hero--static': reducedMotion }"
    @pointermove="onPointerMove"
    @pointerleave="onPointerLeave"
  >
    <div ref="stage" class="hero__stage">
      <!-- Clip paths generated from /images/glasses_video_object.svg -->
      <svg class="hero__defs" aria-hidden="true" focusable="false"><defs ref="defs" /></svg>

      <div ref="scene" class="hero__scene" :style="sceneStyle">
        <img
          class="hero__bg"
          :src="asset('/images/bg_chair.webp')"
          fetchpriority="high"
          :width="SCENE_W"
          :height="SCENE_H"
          alt=""
          decoding="async"
        />
        <span class="hero__headfade" aria-hidden="true" />
        <!-- Scanlines: over the background, behind her (placed by the script). -->
        <canvas ref="lines" class="hero__lines" aria-hidden="true" />

        <!--
          Backdrop words: one line across the full scene width, behind her head.
          The strip drifts left ↔ right; extra words either side keep the line
          filled edge to edge, and a sheen glides across the letters.
        -->
        <div class="hero__words" aria-hidden="true">
          <span
            v-for="(line, i) in WORD_LINES"
            :key="i"
            class="hero__words-track"
            :class="{ 'hero__words-track--reverse': line.reverse }"
            :style="{ top: line.top }"
          >{{ line.text }}</span>
        </div>

        <img
          ref="founder"
          class="hero__founder"
          :style="founderStyle"
          :src="asset('/images/Close_up_founder.webp')"
          fetchpriority="high"
          :width="FOUNDER_W"
          :height="FOUNDER_H"
          :alt="t('hero.founderAlt')"
          decoding="async"
        />
      </div>

      <!-- Left lens: the one real video (full screen on first paint). -->
      <div ref="lensA" class="hero__lens hero__lens--primary" aria-hidden="true">
        <video
          ref="video"
          class="hero__media"
          :src="asset('/videos/adtest.mp4')"
          muted
          autoplay
          loop
          playsinline
          webkit-playsinline
          preload="auto"
          disablepictureinpicture
          disableremoteplayback
          tabindex="-1"
        />
        <span ref="sheenA" class="hero__sheen" />
      </div>

      <!-- Right lens: a canvas mirroring the same video's frames. -->
      <div ref="lensB" class="hero__lens" aria-hidden="true">
        <canvas ref="mirror" class="hero__media" width="1280" height="720" />
        <span ref="sheenB" class="hero__sheen" />
      </div>

      <!-- Positioning statement: in the headroom above her head. -->
      <div ref="statement" class="hero__statement">
        <p class="hero__eyebrow">
          <span class="hero__eyebrow-brand">{{ t('hero.eyebrowBrand') }}</span><span class="hero__eyebrow-sep"> · </span><span>{{ t('hero.eyebrowTag') }}</span>
        </p>
        <h1 class="hero__headline">{{ t('hero.headline1') }}<br />{{ t('hero.headline2') }}</h1>
        <!-- Phones only: the teaser line moves up here (the teaser block is hidden). -->
        <p class="hero__tagline">{{ t('hero.teaser') }}</p>
        <p class="hero__sub">{{ t('hero.sub') }}</p>
        <NuxtLinkLocale to="/enquire" class="hero__cta hero__cta--wide">
          {{ t('hero.cta') }} <span aria-hidden="true">&rarr;</span>
        </NuxtLinkLocale>
        <NuxtLinkLocale to="/lookbook" class="hero__cta hero__cta--phone">
          {{ t('hero.teaserCta') }} <span aria-hidden="true">&rarr;</span>
        </NuxtLinkLocale>
      </div>

      <!-- "Scroll" hint over the full-screen video. -->
      <div ref="hint" class="hero__hint" aria-hidden="true">
        <span class="hero__hint-bob">
          <span class="hero__hint-label">{{ t('hero.scroll') }}</span>
          <svg class="hero__hint-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
            <path d="m6 9 6 6 6-6" />
          </svg>
        </span>
      </div>

      <!-- Lookbook teaser: right-aligned heading + link, fades up after the fold. -->
      <div ref="teaser" class="hero__teaser">
        <h2 class="hero__teaser-heading">{{ t('hero.teaser') }}</h2>
        <p class="hero__teaser-sub">{{ t('hero.teaserSub') }}</p>
        <NuxtLinkLocale to="/lookbook" class="hero__cta hero__teaser-cta">
          {{ t('hero.teaserCta') }} <span aria-hidden="true">&rarr;</span>
        </NuxtLinkLocale>
      </div>
    </div>
  </section>
</template>

<style scoped>
.hero {
  --band: #1c0305; /* deep curtain red behind the statement */
  /* Pinned: the next section (WorkSection) slides up over it. */
  position: sticky;
  top: 0;
  z-index: 0;
  /*
   * Large viewport height: on phones the browser bar often stays hidden when
   * scrolling back up, so a 100svh hero would leave the top of the next
   * section peeking in below it.
   */
  height: 100vh;
  height: 100lvh;
  background: var(--band);
}
.hero--static {
  height: auto;
}

.hero__stage {
  position: sticky;
  top: 0;
  height: 100vh;
  height: 100lvh;
  overflow: hidden;
  container-type: size;
  background: var(--band);
}

.hero__defs {
  position: absolute;
  width: 0;
  height: 0;
  overflow: hidden;
}

/*
 * "Cover"-fit the 2688×1541 scene below an optional headroom band.
 * Portrait screens reserve headroom above her head for the statement (the
 * header later sits in the top of that band). Landscape screens have none.
 */
.hero__scene {
  --headroom: 0px;
  --avail-h: calc(100cqh - var(--headroom));
  --sw: max(100cqw, var(--avail-h) * var(--scene-ar));
  --sh: calc(var(--sw) / var(--scene-ar));
  position: absolute;
  width: var(--sw);
  height: var(--sh);
  left: calc((100cqw - var(--sw)) * 0.5);
  top: calc(var(--headroom) + (var(--avail-h) - var(--sh)) * var(--focal-y));
  transform-origin: 0 0;
  opacity: 0;
  visibility: hidden;
}

.hero__bg,
.hero__founder {
  position: absolute;
  top: 0;
  height: 100%;
  max-width: none;
  user-select: none;
  pointer-events: none;
}
.hero__bg {
  left: 0;
  width: 100%;
}

/* Blends the top of the curtain into the headroom band (portrait only). */
.hero__headfade {
  display: none;
  position: absolute;
  inset: 0 0 auto;
  height: 14%;
  background: linear-gradient(to bottom, var(--band), transparent);
  pointer-events: none;
}

/*
 * Lens layers. Positioned in screen pixels by the script; clipped to the
 * exact lens outline from the SVG. Initial (pre-script) state: the primary
 * lens is the full stage, so the video fills the screen on first paint.
 */
.hero__lens {
  position: absolute;
  inset: 0;
  overflow: hidden;
  visibility: hidden;
  pointer-events: none;
}
.hero__lens--primary {
  visibility: visible;
}
/*
 * Mobile skips the full-screen video: first paint is already the folded
 * portrait (the script then places the lenses in her glasses). Same query as
 * MOBILE_QUERY in the script.
 */
@media (max-width: 767px), (pointer: coarse) {
  /* .hero__stage prefix: beats the base rules defined further down */
  .hero__stage .hero__scene,
  .hero__stage .hero__statement {
    opacity: 1;
    visibility: visible;
  }
  .hero__stage .hero__lens--primary,
  .hero__stage .hero__hint {
    visibility: hidden;
  }
}

.hero__media {
  position: absolute;
  inset: 0;
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  pointer-events: none;
}

/* Faint lens sheen so the footage reads as a reflection on glass. */
.hero__sheen {
  position: absolute;
  inset: 0;
  opacity: 0;
  background: linear-gradient(115deg, rgb(255 255 255 / 0.16) 0%, rgb(255 255 255 / 0) 38%),
    linear-gradient(0deg, rgb(0 0 0 / 0.18), rgb(0 0 0 / 0) 45%);
  pointer-events: none;
}

/* ── Positioning statement ─────────────────────────────────────────────── */
.hero__statement {
  position: absolute;
  z-index: 2;
  color: #f6ede4;
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
  /* Landscape: on the curtain, left of the founder, below the header. */
  left: 5cqw;
  top: max(24cqh, 8.5rem);
  max-width: min(30cqw, 26rem);
  text-align: left;
}
.hero__eyebrow {
  font-family: 'Agrandir Wide', ui-sans-serif, system-ui, sans-serif;
  font-weight: 300;
  font-size: 0.6875rem;
  letter-spacing: 0.22em;
  text-transform: uppercase;
  opacity: 0.8;
  margin-bottom: 0.875rem;
}
.hero__headline {
  font-family: 'Regalia Monarch', ui-serif, Georgia, serif;
  font-weight: 400;
  font-size: clamp(1.75rem, 2.6cqw, 2.75rem);
  line-height: 1.08;
  text-shadow: 0 1px 24px rgb(0 0 0 / 0.35);
}
/* Phone-only pieces (shown by the phone container query below). */
.hero__tagline,
.hero__cta.hero__cta--phone {
  display: none;
}
.hero__tagline {
  margin-top: 0.5rem;
  font-size: 0.8125rem;
  line-height: 1.45;
  opacity: 0.9;
  text-shadow: 0 1px 16px rgb(0 0 0 / 0.4);
}
.hero__sub {
  margin-top: 0.875rem;
  max-width: 24rem;
  font-size: 0.875rem;
  line-height: 1.6;
  opacity: 0.9;
  text-shadow: 0 1px 16px rgb(0 0 0 / 0.4);
}

/* Portrait screens: headroom band above her head holds the statement. */
@container (max-aspect-ratio: 4 / 5) {
  .hero__scene {
    --headroom: max(30cqh, 15rem);
  }
  .hero__headfade {
    display: block;
  }
  .hero__statement {
    left: 50%;
    top: auto;
    margin-top: 0;
    /* sits just above her head, clear of the header (≈ 7.6rem tall) */
    bottom: calc(100cqh - max(30cqh, 15rem) + 0.5rem);
    width: calc(100cqw - 3rem);
    max-width: 34rem;
    transform: translateX(-50%);
    text-align: center;
  }
  .hero__headline {
    font-size: clamp(1.6rem, 7cqw, 2.5rem);
  }
  .hero__sub {
    margin-inline: auto;
  }
}

/*
 * Phones: moderate zoom on the founder (glasses ≈ 42% of the screen width) so
 * her shoulders show, centred on the glasses, head just below the statement.
 * 2.9 ≈ 0.42 / glasses-width-fraction-of-scene (389.2 / 2688);
 * 0.5046 = glasses centre as a fraction of the scene width.
 * The max() keeps the scene covering down to the bottom of the screen.
 */
@container (max-aspect-ratio: 4 / 5) and (max-width: 640px) {
  .hero__scene {
    --headroom: max(24cqh, 11rem);
    --sw: max(100cqw * 2.9, var(--avail-h) * var(--scene-ar));
    left: calc(50cqw - var(--sw) * 0.5046);
    top: var(--headroom);
  }
  .hero__statement {
    left: 1.25rem;
    width: auto;
    right: 1.25rem;
    bottom: calc(100cqh - max(24cqh, 11rem) + 0.5rem);
    transform: none;
    text-align: left;
  }
  .hero__eyebrow {
    font-size: 0.5625rem;
    margin-bottom: 0.5rem;
  }
  .hero__headline {
    font-size: clamp(1.2rem, 5.6cqw, 1.6rem);
  }
  /* Just "Red-carpet dresses, Cameroon" (no brand name, no separator). */
  .hero__eyebrow-brand,
  .hero__eyebrow-sep {
    display: none;
  }
  .hero__tagline {
    display: block;
  }
  /* No room above her head on phones: headline, tagline + lookbook CTA only. */
  /* (.hero__stage prefix: beats the teaser's own `display: flex` further down) */
  .hero__sub,
  .hero__cta.hero__cta--wide,
  .hero__stage .hero__teaser {
    display: none;
  }
  .hero__cta.hero__cta--phone {
    display: inline-flex;
  }
  .hero__statement .hero__cta {
    margin-top: 0.75rem;
    padding: 0.6rem 1rem;
    font-size: 0.5625rem;
  }
}

/* ── CTA ───────────────────────────────────────────────────────────────── */
.hero__cta {
  pointer-events: auto;
  display: inline-flex;
  align-items: center;
  gap: 0.75rem;
  margin-top: 1.25rem;
  padding: 0.8rem 1.4rem;
  border: 1px solid rgb(246 237 228 / 0.7);
  color: inherit;
  font-family: 'Agrandir Wide', ui-sans-serif, system-ui, sans-serif;
  font-weight: 300;
  font-size: 0.6875rem;
  letter-spacing: 0.22em;
  text-transform: uppercase;
  transition: background-color 0.3s ease, color 0.3s ease, border-color 0.3s ease;
}
.hero__cta:hover,
.hero__cta:focus-visible {
  background: #f6ede4;
  border-color: #f6ede4;
  color: #1c0305;
}
.hero__cta:focus-visible {
  outline: 2px solid #f6ede4;
  outline-offset: 3px;
}

/* ── Backdrop words ────────────────────────────────────────────────────── */
/* Sized from the scene width (--sw), so it scales with the camera like the photo. */
.hero__words {
  position: absolute;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
  user-select: none;
}
.hero__words-track {
  position: absolute;
  left: 50%;
  top: 8%;
  white-space: pre;
  font-family: 'Agrandir Wide', ui-sans-serif, system-ui, sans-serif;
  font-weight: 300;
  font-size: calc(var(--sw) * 0.09);
  line-height: 1;
  color: transparent;
  /* Faint letters with a brighter band that glides across them. */
  background: linear-gradient(
      90deg,
      rgb(246 237 228 / 0.13) 0 46%,
      rgb(246 237 228 / 0.65) 50%,
      rgb(246 237 228 / 0.13) 54% 100%
    )
    0 0 / 300% 100%;
  -webkit-background-clip: text;
  background-clip: text;
  transform: translateX(-50%);
  animation:
    hero-words-drift 14s ease-in-out infinite alternate,
    hero-words-sheen 9s ease-in-out infinite alternate;
}
/* Lower line: plain faint letters (no sheen), drifting the other way and a little slower. */
.hero__words-track--reverse {
  background: none;
  color: rgb(246 237 228 / 0.13);
  animation: hero-words-drift 17s ease-in-out infinite alternate-reverse;
}
@keyframes hero-words-drift {
  from { transform: translateX(calc(-50% - var(--sw) * var(--drift, 0.18))); }
  to { transform: translateX(calc(-50% + var(--sw) * var(--drift, 0.18))); }
}
@keyframes hero-words-sheen {
  from { background-position: 0% 0; }
  to { background-position: 100% 0; }
}
@media (prefers-reduced-motion: reduce) {
  .hero__words-track {
    animation: none;
  }
}
/* Portrait tablets: the scene is far wider than the screen, so the line would be cropped. */
@container (max-aspect-ratio: 4 / 5) and (min-width: 641px) {
  .hero__words {
    display: none;
  }
}
/*
 * Phones: keep the drifting words. The scene is ~2.9× the screen width here,
 * so size and drift are scaled down to read at phone size.
 */
@container (max-aspect-ratio: 4 / 5) and (max-width: 640px) {
  .hero__words-track {
    font-size: calc(var(--sw) * 0.065);
    --drift: 0.07;
  }
}

/* ── Scanlines ─────────────────────────────────────────────────────────── */
.hero__lines {
  position: absolute;
  left: 0;
  top: 0;
  pointer-events: none;
}

/* ── Lookbook teaser ───────────────────────────────────────────────────── */
.hero__teaser {
  position: absolute;
  z-index: 2;
  right: 5cqw;
  top: 57%;
  width: min(24cqw, 24rem);
  transform: translateY(-50%);
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  text-align: right;
  color: #f6ede4;
  pointer-events: none;
  visibility: hidden;
  transition: visibility 0s linear 0.6s;
}
.hero__teaser.is-shown {
  visibility: visible;
  transition: visibility 0s;
}

.hero__teaser-heading {
  /* Same display serif as the main headline. */
  font-family: 'Regalia Monarch', ui-serif, Georgia, serif;
  font-weight: 400;
  font-size: clamp(1.6rem, 2.3cqw, 2.6rem);
  line-height: 1.12;
  text-shadow: 0 1px 24px rgb(0 0 0 / 0.4);
}
.hero__teaser-sub {
  margin-top: 0.75rem;
  font-size: 0.9375rem;
  line-height: 1.5;
  opacity: 0.9;
  text-shadow: 0 1px 16px rgb(0 0 0 / 0.4);
}
.hero__teaser .hero__teaser-cta {
  margin-top: 1.5rem;
  white-space: nowrap;
}

/* Hidden → fades up, the heading first and then the link. */
.hero__teaser-heading,
.hero__teaser-sub,
.hero__teaser .hero__teaser-cta {
  opacity: 0;
  translate: 0 1rem;
  filter: blur(4px);
  transition:
    opacity 0.5s ease,
    translate 0.5s ease,
    filter 0.5s ease,
    background-color 0.3s ease,
    color 0.3s ease,
    border-color 0.3s ease;
}
.hero__teaser.is-shown .hero__teaser-heading,
.hero__teaser.is-shown .hero__teaser-sub,
.hero__teaser.is-shown .hero__teaser-cta {
  opacity: 1;
  translate: 0 0;
  filter: blur(0);
  transition:
    opacity 0.7s cubic-bezier(0.22, 1, 0.36, 1),
    translate 0.9s cubic-bezier(0.22, 1, 0.36, 1),
    filter 0.7s cubic-bezier(0.22, 1, 0.36, 1),
    background-color 0.3s ease,
    color 0.3s ease,
    border-color 0.3s ease;
}
.hero__teaser.is-shown .hero__teaser-sub {
  transition-delay: 0.12s, 0.12s, 0.12s, 0s, 0s, 0s;
}
.hero__teaser.is-shown .hero__teaser-cta {
  pointer-events: auto;
  transition-delay: 0.24s, 0.24s, 0.24s, 0s, 0s, 0s;
}

/* Portrait screens: smaller, in the bottom-right corner. */
@container (max-aspect-ratio: 4 / 5) {
  .hero__teaser {
    top: auto;
    right: 1.25rem;
    bottom: 1.5rem;
    width: min(62cqw, 20rem);
    transform: none;
  }
  .hero__teaser-heading {
    font-size: clamp(1rem, 4.6cqw, 1.6rem);
  }
  .hero__teaser .hero__teaser-cta {
    margin-top: 0.875rem;
    padding: 0.6rem 0.9rem;
    font-size: 0.5625rem;
  }
}

@media (prefers-reduced-motion: reduce) {
  .hero__teaser-heading,
  .hero__teaser .hero__teaser-cta {
    filter: none;
    translate: none;
  }
}

/* ── "Scroll" hint (over the full-screen video) ────────────────────────── */
.hero__hint {
  position: absolute;
  z-index: 3;
  left: 50%;
  bottom: clamp(1.5rem, 4cqh, 2.75rem);
  bottom: calc(clamp(1.5rem, 4cqh, 2.75rem) + (100lvh - 100svh)); /* clear of the phone's browser bar */
  translate: -50% 0;
  color: #f6ede4;
  pointer-events: none;
  filter: drop-shadow(0 1px 10px rgb(0 0 0 / 0.45));
}
.hero__hint-bob {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.35rem;
  animation: heroHintBob 3.2s cubic-bezier(0.45, 0, 0.55, 1) infinite;
}
.hero__hint-label {
  font-family: 'Agrandir Wide', ui-sans-serif, system-ui, sans-serif;
  font-weight: 300;
  font-size: 0.75rem;
  letter-spacing: 0.32em;
  text-transform: uppercase;
  padding-left: 0.32em; /* optically centre the tracked letters */
}
.hero__hint-chevron {
  width: 1.6rem;
  height: 1.6rem;
}
/* Slow, floating drift down and back up. */
@keyframes heroHintBob {
  0%,
  100% {
    transform: translateY(0);
    opacity: 0.75;
  }
  50% {
    transform: translateY(0.65rem);
    opacity: 1;
  }
}
@media (prefers-reduced-motion: reduce) {
  .hero__hint-bob {
    animation: none;
  }
}
</style>

