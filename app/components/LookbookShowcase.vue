<script setup lang="ts">
/**
 * Lookbook: pinned, scroll-driven editorial showcase.
 *
 *  ┌ info ────────┬ stage ─────────────────────────────┬ gallery ┐
 *  │ label        │   prev (small, blurred)   FEATURED │  thumb  │
 *  │ title        │                           (sharp)  │  thumb  │
 *  │ description  │          next (small, blurred)     │  thumb  │
 *  │ 03 / 07 ───  │                                    │         │
 *  └──────────────┴────────────────────────────────────┴─────────┘
 *
 * The section is tall; its inner stage is `position: sticky`, so it stays in
 * view while the page scrolls natively. Scroll progress through the section
 * → a continuous look position `p` (0 … N-1). Every look is placed from its
 * distance to `p` (d = i − p): the featured look sits at d = 0; neighbours at
 * d = ±1 are smaller, fainter and blurred behind it. Each look holds still
 * for part of its scroll segment (so the copy can be read) and transitions
 * in the middle. When the featured look changes (half-way through its
 * transition), the title, description and gallery cards fade over with timed
 * CSS transitions — out upwards, in from below (reversed when scrolling
 * back), the cards one after another. After the
 * last look the stage un-sticks and the page scrolls on normally.
 *
 * Landing on a look: Space / Shift+Space / Page Down / Page Up glide exactly
 * one look forward or back (the browser's own page step is shorter than a
 * look's scroll segment, so it would stop half-way through a transition).
 * Any other scroll that comes to rest mid-transition (trackpad, wheel,
 * scrollbar, arrows) is eased on to the next look in the direction it was
 * going (a small nudge inside a look's hold stays put). Past the first or last
 * look, keys scroll the page normally.
 *
 * Autoplay: while the stage is pinned, every AUTO_MS it glides on to the next
 * look. After the last one it starts over: the stage fades out, jumps back to
 * the first look while invisible, and fades back in (gliding back up through
 * every transition would look like a rewind). Hovering the stage with a mouse pauses it;
 * any scroll / key / chevron restarts the wait. Off for reduced motion and
 * hidden tabs.
 *
 * Mobile (≤ 767px): not scroll-driven. The stage is one screen and the page
 * scrolls past it normally; looks change by sideways swipe, the chevrons or
 * autoplay only.
 *
 * Zoom: clicking a gallery image opens it full screen on white (detail crops
 * open zoomed in on their detail); a tap/click toggles the zoom, Escape, the
 * × or a click on the white closes it. Autoplay pauses while it's open.
 *
 * All values are written straight to the DOM in a rAF (no Vue re-render
 * while scrolling, except the index counter).
 *
 * Content: /public/images/lookbooks/web — model_N.png (cut-out, featured)
 * pairs with mannequinN.jpg/.png (the piece on the stand, in the gallery).
 * The originals live in /public/images/lookbooks; every new photo needs a
 * web copy there too.
 */

type Thumb = { src: string; alt: string; label: string; zoom?: number; x?: number; y?: number }
type Look = {
  title: string
  description: string
  featured: { src: string; alt: string; cutout: boolean }
  gallery: Thumb[]
}

const DIR = '/images/lookbooks/web'
const { t } = useI18n()
type LookOpts = { hasModel?: boolean; mannequinExt?: 'jpg' | 'png' }

/**
 * One look per mannequin; the model photo is featured when it exists.
 * Mannequin shots are JPGs on a studio backdrop, except cut-outs (PNG).
 */
function look(
  n: number,
  title: string,
  description: string,
  { hasModel = true, mannequinExt = 'jpg' }: LookOpts = {},
): Look {
  const model = `${DIR}/model_${n}.png`
  const mannequin = `${DIR}/mannequin${n}.${mannequinExt}`
  const featured = hasModel
    ? { src: model, alt: t('lookbook.altWorn', { title }), cutout: true }
    : { src: mannequin, alt: t('lookbook.altStand', { title }), cutout: false }
  const detailSrc = hasModel ? model : mannequin
  return {
    title,
    description,
    featured,
    gallery: [
      ...(hasModel ? [{ src: mannequin, alt: t('lookbook.altStand', { title }), label: t('lookbook.onStand') }] : []),
      { src: detailSrc, alt: t('lookbook.altBodice', { title }), label: t('lookbook.detail'), zoom: 2.3, x: 50, y: 30 },
      { src: detailSrc, alt: t('lookbook.altFinish', { title }), label: t('lookbook.finish'), zoom: 2, x: 50, y: 78 },
    ],
  }
}

// Display order: red-carpet gowns → beaded columns → prints → cocktail → daytime,
// with no two similar colours side by side. Numbers match the image files;
// titles and descriptions live in i18n/locales/*.json under lookbook.looks.l<n>.
const ORDER: [number, LookOpts?][] = [
  [9],
  [3],
  [16],
  [7],
  [8, { mannequinExt: 'png' }],
  [13],
  [11],
  [14],
  [2],
  [6],
  [10],
  [15],
  [5],
  [12],
  [4],
  [1],
]
const looks = computed<Look[]>(() =>
  ORDER.map(([n, o]) => look(n, t(`lookbook.looks.l${n}.title`), t(`lookbook.looks.l${n}.desc`), o)),
)
const N = ORDER.length

/* ── Motion constants ───────────────────────────────────────────────────── */
const SEG_VH = 0.95 // scroll distance per look, in viewport heights
const EDGE = 0.35 // extra hold (in looks) before the first / after the last
const HOLD = 0.22 // fraction of each segment, at each end, where the look holds still
const SMOOTH_MS = 110 // light smoothing of the scroll position
const BG_SCALE = 0.56 // neighbours' scale
const BG_OPACITY = 0.38
const BG_BLUR = 5 // px
const GLIDE_MS = 900 // key step / snap glide
const SNAP_IDLE_MS = 160 // scroll must be still this long before snapping
const AUTO_MS = 5000 // autoplay: time on each look before gliding to the next
const LOOP_FADE_MS = 600 // autoplay restart: fade out → jump to look 1 → fade in

const section = ref<HTMLElement | null>(null)
const stage = ref<HTMLElement | null>(null)
const bar = ref<HTMLElement | null>(null)
const figEls = ref<HTMLElement[]>([])
const infoEls = ref<HTMLElement[]>([])
const galEls = ref<HTMLElement[]>([])
const current = ref(0) // index shown in the counter (the only reactive bit)

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const smooth = (t: number) => t * t * (3 - 2 * t)

let rafId = 0
let lastT = 0
let p = 0 // smoothed look position
let reduced = false
let compact = false // mobile composition
let mqReduced: MediaQueryList | null = null
let mqCompact: MediaQueryList | null = null
let ro: ResizeObserver | null = null
const lay = { runway: 0, stageW: 0, pinTop: 0 }
let glide: { raf: number } | null = null
let snapTimer: ReturnType<typeof setTimeout> | undefined
let autoTimer: ReturnType<typeof setTimeout> | undefined
let hovering = false
let looping = false // autoplay restart in progress
let manual = 0 // mobile: the look chosen by swipe / chevrons / autoplay (no scroll-driving)

/* ── Placement of a look at distance d from the featured position ──────── */
function figureState(d: number) {
  const a = Math.abs(d)
  const near = Math.min(a, 1)
  const far = clamp((a - 1) / 0.6) // 0…1 between one and 1.6 steps away (then gone)
  // Previous looks drift left, upcoming ones wait on the right.
  const reach = compact ? (d < 0 ? 0.62 : 0.6) : d < 0 ? 0.5 : 0.36
  const x = Math.sign(d) * (near + far * 0.35) * reach * 100 // % of stage width
  const scale = 1 - (1 - BG_SCALE) * near - 0.08 * far
  const opacity = reduced ? clamp(1 - a) : near < 1 ? 1 - (1 - BG_OPACITY) * smooth(near) : BG_OPACITY * (1 - far)
  const blur = reduced ? 0 : BG_BLUR * Math.min(a, 1.4)
  const y = (compact ? 2 : 4) * near // % — background looks sit slightly lower
  return { x, y, scale: reduced ? 1 : scale, opacity, blur, z: 100 - Math.round(a * 10), visible: a < 1.6 }
}

/** Initial (server-rendered) styles for p = 0, so first paint is correct. */
function figStyle(i: number) {
  const s = figureState(i)
  return {
    transform: `translate3d(${s.x}%, ${s.y}%, 0) scale(${s.scale})`,
    opacity: String(s.visible ? s.opacity : 0),
    filter: s.blur > 0.05 ? `blur(${s.blur}px)` : 'none',
    zIndex: String(s.z),
    visibility: s.visible ? 'visible' : 'hidden',
  } as Record<string, string>
}
/** Copy + gallery: the active look's are shown; the others wait above (past) or below (upcoming). */
const stateClass = (i: number) => (i === current.value ? 'is-active' : i < current.value ? 'is-past' : 'is-next')

/* ── Measure ────────────────────────────────────────────────────────────── */
function measure() {
  const s = section.value, st = stage.value
  if (!s || !st) return
  const vh = window.innerHeight
  lay.stageW = st.clientWidth
  lay.pinTop = parseFloat(getComputedStyle(st).top) || 0
  // Mobile: one screen, no scroll-driven stretch (the page just scrolls on).
  lay.runway = compact ? 0 : (N - 1 + 2 * EDGE) * SEG_VH * vh
  s.style.height = compact ? '' : `${st.offsetHeight + lay.runway}px`
}

/* ── Frame ──────────────────────────────────────────────────────────────── */
/** Scroll distance into the pinned stretch (0 when the stage pins, runway when it un-pins). */
function scrolledIn() {
  const s = section.value
  return s ? lay.pinTop - s.getBoundingClientRect().top : 0
}

/** Linear look position (0 … N-1) for a scroll distance into the stretch. */
function rawLook(scrolled = scrolledIn()) {
  if (!lay.runway) return 0
  return clamp(clamp(scrolled / lay.runway) * (N - 1 + 2 * EDGE) - EDGE, 0, N - 1)
}

/** Page scrollY at which look k sits at rest (centre of its hold). */
function restY(k: number) {
  const s = section.value
  if (!s) return window.scrollY
  const sectionTop = window.scrollY + s.getBoundingClientRect().top
  return sectionTop - lay.pinTop + ((k + EDGE) / (N - 1 + 2 * EDGE)) * lay.runway
}

function target() {
  if (compact) return manual
  if (!lay.runway) return 0
  const r = rawLook()
  // Hold each look still at both ends of its segment; transition in between.
  const i = Math.min(Math.floor(r), N - 2)
  const f = r - i
  return N > 1 ? i + smooth(clamp((f - HOLD) / (1 - 2 * HOLD))) : 0
}

function frame(now: number) {
  rafId = 0
  const dt = lastT ? Math.min(64, now - lastT) : 16
  lastT = now
  const t = target()
  const a = 1 - Math.exp(-dt / SMOOTH_MS)
  p += (t - p) * a
  if (Math.abs(t - p) < 0.0005) p = t
  render()
  if (p !== t) request()
}

function render() {
  for (let i = 0; i < N; i++) {
    const d = i - p
    const fig = figEls.value[i]
    if (fig) {
      const s = figureState(d)
      fig.style.visibility = s.visible ? 'visible' : 'hidden'
      if (s.visible) {
        fig.style.transform = `translate3d(${s.x.toFixed(3)}%, ${s.y.toFixed(3)}%, 0) scale(${s.scale.toFixed(4)})`
        fig.style.opacity = s.opacity.toFixed(3)
        fig.style.filter = s.blur > 0.05 ? `blur(${s.blur.toFixed(2)}px)` : 'none'
        fig.style.zIndex = String(s.z)
      }
    }
  }
  bar.value?.style.setProperty('--p', (N > 1 ? p / (N - 1) : 1).toFixed(4))
  const c = Math.round(p)
  if (current.value !== c) current.value = c
}

function request() {
  if (!rafId) rafId = requestAnimationFrame(frame)
}

/* ── Landing on looks: key steps + snap ─────────────────────────────────── */
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)

function glideTo(y: number) {
  stopGlide()
  const from = window.scrollY
  const to = clamp(y, 0, document.documentElement.scrollHeight - window.innerHeight)
  if (Math.abs(to - from) < 1) return
  const dur = reduced ? 0 : GLIDE_MS
  const t0 = performance.now()
  const g = { raf: 0 }
  glide = g
  const tick = (now: number) => {
    const t = dur ? clamp((now - t0) / dur) : 1
    window.scrollTo({ top: from + (to - from) * easeInOut(t), behavior: 'instant' as ScrollBehavior })
    if (t < 1 && glide === g) g.raf = requestAnimationFrame(tick)
    else if (glide === g) glide = null
  }
  g.raf = requestAnimationFrame(tick)
}
function stopGlide() {
  if (glide) cancelAnimationFrame(glide.raf)
  glide = null
}

/** Is the stage pinned (inside the scroll-driven stretch)? */
function inStretch(scrolled = scrolledIn()) {
  if (compact) {
    // Mobile: the stage is "active" while any of it is on screen.
    const r = stage.value?.getBoundingClientRect()
    return !!r && r.bottom > 0 && r.top < window.innerHeight
  }
  return scrolled > -24 && scrolled < lay.runway + 2 // (a few px of header border at the very top)
}

const NEXT_KEYS = new Set(['PageDown', ' ', 'Spacebar'])
const PREV_KEYS = new Set(['PageUp'])
function onKeyDown(e: KeyboardEvent) {
  if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return
  const t = e.target as HTMLElement | null
  if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(t.tagName))) return
  const dir = NEXT_KEYS.has(e.key) && !e.shiftKey ? 1 : PREV_KEYS.has(e.key) || (e.key === ' ' && e.shiftKey) ? -1 : 0
  if (!dir || compact || zoom.value || !inStretch()) return
  if (stepLook(dir)) e.preventDefault() // before the first / after the last: normal page scroll
  restartAuto()
}

/** Glide one look forward / back. Returns false when there is no such look. */
function stepLook(dir: 1 | -1) {
  if (compact) {
    const to = manual + dir
    if (to < 0 || to > N - 1) return false
    manual = to
    request()
    return true
  }
  // From the look in view (or the one being approached when mid-transition).
  const r = rawLook()
  const from = dir > 0 ? Math.floor(r + 0.001) : Math.ceil(r - 0.001)
  const to = from + dir
  if (to < 0 || to > N - 1) return false
  glideTo(restY(to))
  return true
}

/** Chevron buttons. */
function go(dir: 1 | -1) {
  stepLook(dir)
  restartAuto()
}

/*
 * Touch: a sideways swipe on the stage steps one look (left = next). The
 * stage is `touch-action: pan-y`, so vertical swipes still scroll the page
 * (and so still move through the looks) as before.
 */
const SWIPE_PX = 40
let swipeX = 0
let swipeY = 0
function onSwipeStart(e: TouchEvent) {
  const t = e.touches[0]
  if (!t) return
  swipeX = t.clientX
  swipeY = t.clientY
}
function onSwipeEnd(e: TouchEvent) {
  const t = e.changedTouches[0]
  if (!t) return
  const dx = t.clientX - swipeX
  const dy = t.clientY - swipeY
  if (Math.abs(dx) < SWIPE_PX || Math.abs(dx) < Math.abs(dy) * 1.3) return
  if (!inStretch()) return
  go(dx < 0 ? 1 : -1)
}

/**
 * After a free scroll comes to rest mid-transition, finish the move in the
 * direction the user was scrolling. (Easing to the *nearest* look instead
 * trapped mouse wheels: one notch ≈ 100px of a ~850px segment, so each pause
 * between notches was nearer the old look and pulled the user back to it.)
 */
let lastY = 0
let lastDir: 1 | -1 = 1 // direction of the most recent user scroll
function scheduleSnap() {
  clearTimeout(snapTimer)
  if (glide) return
  snapTimer = setTimeout(snap, SNAP_IDLE_MS)
}
function snap() {
  if (compact || glide || !lay.runway) return
  const scrolled = scrolledIn()
  if (!inStretch(scrolled)) return
  const r = rawLook(scrolled)
  if (Math.abs(r - Math.round(r)) <= HOLD) return // already resting on a look
  const k = clamp(lastDir > 0 ? Math.ceil(r) : Math.floor(r), 0, N - 1)
  glideTo(restY(k))
}
function onScroll() {
  const y = window.scrollY
  if (!glide && y !== lastY) lastDir = y > lastY ? 1 : -1
  lastY = y
  request()
  scheduleSnap()
  restartAuto()
}
/** The user takes over (wheel / touch): drop any glide in progress. */
function onUserScrollInput() {
  stopGlide()
  restartAuto()
}

/* ── Zoom: a gallery image opens full screen on white ────────────────── */
const zoom = ref<Thumb | null>(null)
const zoomed = ref(false) // tap / click inside the modal toggles a closer zoom
const zoomOrigin = ref('50% 50%')
const closeBtn = ref<HTMLButtonElement | null>(null)
let zoomOpener: HTMLElement | null = null

function openZoom(t: Thumb, e: Event) {
  zoomOpener = e.currentTarget as HTMLElement
  zoom.value = t
  // Detail crops open zoomed in on their detail; tap to see the whole look.
  zoomed.value = !!t.zoom
  zoomOrigin.value = t.zoom ? `${t.x}% ${t.y}%` : '50% 50%'
  clearTimeout(autoTimer)
  document.documentElement.style.overflow = 'hidden'
  nextTick(() => closeBtn.value?.focus())
}
function closeZoom() {
  if (!zoom.value) return
  zoom.value = null
  document.documentElement.style.overflow = ''
  zoomOpener?.focus({ preventScroll: true })
  zoomOpener = null
  restartAuto()
}
function toggleZoom(e: MouseEvent) {
  const img = e.currentTarget as HTMLElement
  if (!zoomed.value) {
    const r = img.getBoundingClientRect()
    zoomOrigin.value = `${(((e.clientX - r.left) / r.width) * 100).toFixed(1)}% ${(((e.clientY - r.top) / r.height) * 100).toFixed(1)}%`
  }
  zoomed.value = !zoomed.value
}
function onZoomKey(e: KeyboardEvent) {
  if (zoom.value && e.key === 'Escape') closeZoom()
}

/* ── Autoplay ───────────────────────────────────────────────────────────── */
/** (Re)start the wait before the next automatic step. */
function restartAuto() {
  if (looping) return
  clearTimeout(autoTimer)
  if (reduced || hovering || zoom.value || document.hidden) return
  autoTimer = setTimeout(autoStep, AUTO_MS)
}
function autoStep() {
  if (reduced || hovering || zoom.value || document.hidden || glide) return
  if (compact) {
    if (!inStretch()) return restartAuto()
    if (manual >= N - 1) return loopToStart()
    stepLook(1)
    return restartAuto() // no scroll events on mobile to restart the wait
  }
  if (!lay.runway) return
  const scrolled = scrolledIn()
  if (!inStretch(scrolled)) return // the lookbook isn't the stage on screen
  const r = rawLook(scrolled)
  if (Math.abs(r - Math.round(r)) > HOLD) return restartAuto() // mid-transition: wait for the snap
  if (Math.round(r) >= N - 1) return loopToStart() // last look: start over
  stepLook(1) // the glide's scroll events restart the timer once it lands
}

/** Fade out, jump back to the first look, fade back in. */
function loopToStart() {
  const st = stage.value
  if (!st || looping) return
  looping = true
  st.classList.add('is-looping')
  setTimeout(() => {
    if (compact) manual = 0
    else window.scrollTo({ top: restY(0), behavior: 'instant' as ScrollBehavior })
    p = target() // land exactly, no smoothing through the other looks
    render()
    requestAnimationFrame(() => {
      st.classList.remove('is-looping')
      looping = false
      restartAuto()
    })
  }, LOOP_FADE_MS)
}
function onPointerEnter(e: PointerEvent) {
  if (e.pointerType !== 'mouse') return
  hovering = true
  clearTimeout(autoTimer)
}
function onPointerLeave(e: PointerEvent) {
  if (e.pointerType !== 'mouse') return
  hovering = false
  restartAuto()
}
function onVisibility() {
  restartAuto()
}

function onResize() {
  const was = compact
  compact = !!mqCompact?.matches
  if (compact && !was) manual = clamp(Math.round(p), 0, N - 1)
  measure()
  render()
  request()
}

function applyPrefs() {
  reduced = !!mqReduced?.matches
  onResize()
}

onMounted(() => {
  mqReduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  mqCompact = window.matchMedia('(max-width: 767px)')
  mqReduced.addEventListener('change', applyPrefs)
  mqCompact.addEventListener('change', onResize)
  window.addEventListener('scroll', onScroll, { passive: true })
  window.addEventListener('resize', onResize)
  window.addEventListener('keydown', onKeyDown)
  window.addEventListener('keydown', onZoomKey)
  window.addEventListener('wheel', onUserScrollInput, { passive: true })
  window.addEventListener('touchstart', onUserScrollInput, { passive: true })
  document.addEventListener('visibilitychange', onVisibility)
  ro = new ResizeObserver(onResize)
  if (stage.value) ro.observe(stage.value)
  applyPrefs()
  lastY = window.scrollY
  p = target() // landing part-way down (reload / back): start in place
  render()
  restartAuto()
})

onBeforeUnmount(() => {
  window.removeEventListener('scroll', onScroll)
  window.removeEventListener('resize', onResize)
  window.removeEventListener('keydown', onKeyDown)
  window.removeEventListener('keydown', onZoomKey)
  window.removeEventListener('wheel', onUserScrollInput)
  window.removeEventListener('touchstart', onUserScrollInput)
  document.removeEventListener('visibilitychange', onVisibility)
  clearTimeout(autoTimer)
  clearTimeout(snapTimer)
  stopGlide()
  mqReduced?.removeEventListener('change', applyPrefs)
  mqCompact?.removeEventListener('change', onResize)
  ro?.disconnect()
  if (rafId) cancelAnimationFrame(rafId)
  document.documentElement.style.overflow = ''
})

const pad = (n: number) => String(n).padStart(2, '0')
</script>

<template>
  <section ref="section" class="lb" aria-labelledby="lb-heading">
    <div
      ref="stage"
      class="lb__stage"
      @pointerenter="onPointerEnter"
      @pointerleave="onPointerLeave"
      @touchstart.passive="onSwipeStart"
      @touchend.passive="onSwipeEnd"
    >
      <!-- Left: project information -->
      <div class="lb__info">
        <p id="lb-heading" class="lb__label">{{ t('lookbook.label') }}<span class="lb__label-more"> · {{ t('lookbook.labelMore') }}</span></p>
        <div class="lb__copy">
          <div
            v-for="(l, i) in looks"
            :key="l.title"
            :ref="(r) => { if (r) infoEls[i] = r as HTMLElement }"
            class="lb__copy-item"
            :class="stateClass(i)"
            :aria-hidden="i !== current ? 'true' : undefined"
          >
            <h2 class="lb__title">{{ l.title }}</h2>
            <p class="lb__desc">{{ l.description }}</p>
          </div>
        </div>
        <div class="lb__index">
          <span class="lb__count" aria-live="polite">{{ pad(current + 1) }} / {{ pad(N) }}</span>
          <span ref="bar" class="lb__bar" aria-hidden="true"><span class="lb__bar-fill" /></span>
        </div>
        <!-- AI-model note, below the index -->
        <p class="ai-note">
          <span class="ai-note__spark" aria-hidden="true">✦</span>
          {{ t('aiNote') }}
        </p>
      </div>

      <!-- Centre: featured look, with neighbours behind it -->
      <div class="lb__visual">
        <!--
          Rendered once (v-once): from then on only the scroll code moves the
          figures. Without it, every re-render (e.g. the index counter changing)
          re-applied the initial inline styles for a frame — a flash of look 1.
        -->
        <div v-once class="lb__figs" aria-hidden="true">
        <figure
          v-for="(l, i) in looks"
          :key="l.title"
          :ref="(r) => { if (r) figEls[i] = r as HTMLElement }"
          class="lb__fig"
          :class="{ 'lb__fig--photo': !l.featured.cutout }"
          :style="figStyle(i)"
        >
          <img
            :src="l.featured.src"
            :alt="l.featured.alt"
            class="lb__img"
            width="1040"
            height="1300"
            :fetchpriority="i === 0 ? 'high' : undefined"
            decoding="async"
          />
        </figure>
        </div>

        <!-- Previous / next look -->
        <button
          type="button"
          class="lb__nav lb__nav--prev"
          :disabled="current === 0"
          :aria-label="t('lookbook.prev')"
          @click="go(-1)"
        >
          <svg viewBox="0 0 24 48" aria-hidden="true"><path d="M18 4 6 24l12 20" /></svg>
        </button>
        <button
          type="button"
          class="lb__nav lb__nav--next"
          :disabled="current === N - 1"
          :aria-label="t('lookbook.next')"
          @click="go(1)"
        >
          <svg viewBox="0 0 24 48" aria-hidden="true"><path d="m6 4 12 20L6 44" /></svg>
        </button>
      </div>

      <!-- Right: supporting gallery for the featured look -->
      <div class="lb__gallery">
        <ul
          v-for="(l, i) in looks"
          :key="l.title"
          :ref="(r) => { if (r) galEls[i] = r as HTMLElement }"
          class="lb__thumbs"
          :class="stateClass(i)"
          :aria-hidden="i !== current ? 'true' : undefined"
        >
          <li v-for="(t, k) in l.gallery" :key="t.label" class="lb__thumb" :style="{ '--k': k }">
            <button
              type="button"
              class="lb__thumb-btn"
              :tabindex="i === current ? undefined : -1"
              :aria-label="t.alt"
              @click="openZoom(t, $event)"
            >
            <span class="lb__thumb-img">
              <img
                :src="t.src"
                :alt="t.alt"
                loading="lazy"
                decoding="async"
                :style="t.zoom ? { transform: `scale(${t.zoom})`, transformOrigin: `${t.x}% ${t.y}%` } : undefined"
              />
            </span>
            <span class="lb__thumb-label">{{ t.label }}</span>
            </button>
          </li>
        </ul>
      </div>
    </div>

    <!-- Zoomed gallery image: full screen on white. -->
    <Teleport to="body">
      <Transition name="lb-zoom">
        <div
          v-if="zoom"
          class="lb-zoom"
          role="dialog"
          aria-modal="true"
          :aria-label="zoom.alt"
          @click.self="closeZoom"
        >
          <img
            :src="zoom.src"
            :alt="zoom.alt"
            class="lb-zoom__img"
            :class="{ 'is-zoomed': zoomed }"
            :style="{ transformOrigin: zoomOrigin }"
            @click="toggleZoom"
          />
          <button ref="closeBtn" type="button" class="lb-zoom__close" :aria-label="t('lookbook.close')" @click="closeZoom">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5 5 19" /></svg>
          </button>
          <p class="lb-zoom__label">{{ zoom.label }}</p>
        </div>
      </Transition>
    </Teleport>
  </section>
</template>

<style scoped>
.lb {
  --bg: #f6f2ec;
  --ink: #171717;
  --muted: #6b6560;
  --accent: #6b1d1f;
  --header: 7.5rem; /* the site header is sticky above this page */
  position: relative;
  background: var(--bg);
  color: var(--ink);
}

.lb__stage {
  touch-action: pan-y; /* sideways swipes change the look (see onSwipeEnd) */
  transition: opacity 0.6s ease;
  position: sticky;
  top: var(--header);
  height: calc(100vh - var(--header));
  height: calc(100svh - var(--header));
  overflow: hidden;
  display: grid;
  grid-template-columns: minmax(16rem, 24rem) 1fr minmax(6.5rem, 9rem);
  gap: clamp(1.5rem, 3vw, 3.5rem);
  padding: 0 clamp(1.5rem, 4vw, 4rem);
}

/* Autoplay restart: briefly fade the whole stage while it jumps to look 1. */
.lb__stage.is-looping {
  opacity: 0;
}

/* ── Info ──────────────────────────────────────────────────────────────── */
.lb__info {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 2rem;
  z-index: 2;
}
.lb__label {
  font-family: 'Agrandir Wide', ui-sans-serif, system-ui, sans-serif;
  font-weight: 300;
  font-size: 0.6875rem;
  letter-spacing: 0.22em;
  text-transform: uppercase;
  color: var(--accent);
}
.lb__copy {
  display: grid;
  min-height: 15rem;
}
.lb__copy-item {
  grid-area: 1 / 1;
}

/* ── Fades on look change ──────────────────────────────────────────────── */
/* Outgoing: a quick, soft exit. Incoming: a slower rise into place. */
.lb__copy-item > *,
.lb__thumb {
  opacity: 0;
  visibility: hidden;
  filter: blur(4px);
  transition:
    opacity 0.45s ease,
    transform 0.6s ease,
    filter 0.45s ease,
    visibility 0s linear 0.6s;
}
.lb__copy-item.is-past > * {
  transform: translate3d(0, -1.25rem, 0);
}
.lb__copy-item.is-next > * {
  transform: translate3d(0, 1.5rem, 0);
}
.lb__copy-item.is-active > * {
  opacity: 1;
  visibility: visible;
  filter: blur(0);
  transform: none;
  transition:
    opacity 0.9s cubic-bezier(0.22, 1, 0.36, 1) 0.3s,
    transform 1.1s cubic-bezier(0.22, 1, 0.36, 1) 0.3s,
    filter 0.9s cubic-bezier(0.22, 1, 0.36, 1) 0.3s,
    visibility 0s;
}
.lb__copy-item.is-active > .lb__desc {
  transition-delay: 0.42s;
}

.lb__thumbs.is-past .lb__thumb {
  transform: translate3d(0, -1.5rem, 0);
}
.lb__thumbs.is-next .lb__thumb {
  transform: translate3d(0, 2rem, 0);
}
.lb__thumbs.is-active .lb__thumb {
  opacity: 1;
  visibility: visible;
  filter: blur(0);
  transform: none;
  transition:
    opacity 0.9s cubic-bezier(0.22, 1, 0.36, 1),
    transform 1.1s cubic-bezier(0.22, 1, 0.36, 1),
    filter 0.9s cubic-bezier(0.22, 1, 0.36, 1),
    visibility 0s;
  transition-delay: calc(0.35s + var(--k, 0) * 0.12s);
}

@media (prefers-reduced-motion: reduce) {
  .lb__copy-item > *,
  .lb__thumb {
    filter: none !important;
    transform: none !important;
  }
}
.lb__title {
  font-family: 'Regalia Monarch', ui-serif, Georgia, serif;
  font-weight: 400;
  font-size: clamp(2rem, 3.4vw, 3.25rem);
  line-height: 1.05;
}
.lb__desc {
  margin-top: 1.25rem;
  max-width: 22rem;
  font-size: 0.9375rem;
  line-height: 1.7;
  color: var(--muted);
}
.lb__index {
  display: flex;
  align-items: center;
  gap: 1rem;
  font-family: 'Agrandir Wide', ui-sans-serif, system-ui, sans-serif;
  font-size: 0.6875rem;
  letter-spacing: 0.22em;
  color: var(--accent);
}
.lb__count {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.lb__bar {
  position: relative;
  width: 6rem;
  height: 1px;
  background: rgb(23 23 23 / 0.12);
  overflow: hidden;
}
.lb__bar-fill {
  position: absolute;
  inset: 0;
  background: var(--accent);
  transform-origin: 0 50%;
  transform: scaleX(var(--p, 0));
}

/* AI-model note: a soft left-to-right wipe in, with a slowly twinkling spark. */
.ai-note {
  margin-top: 2rem; /* + the column gap: sits well below the index */
  display: flex;
  align-items: baseline;
  gap: 0.45rem;
  font-size: 0.8125rem;
  line-height: 1.5;
  color: var(--muted);
  -webkit-mask-image: linear-gradient(90deg, #000 40%, transparent 60%);
  mask-image: linear-gradient(90deg, #000 40%, transparent 60%);
  -webkit-mask-size: 250% 100%;
  mask-size: 250% 100%;
  -webkit-mask-position: 100% 0;
  mask-position: 100% 0;
  animation: aiNoteIn 1.8s cubic-bezier(0.22, 1, 0.36, 1) 0.6s forwards;
}
.ai-note__spark {
  flex: none;
  font-size: 0.625rem;
  color: var(--accent);
  animation: aiSpark 3.6s ease-in-out 2.4s infinite;
}
@keyframes aiNoteIn {
  to {
    -webkit-mask-position: 0 0;
    mask-position: 0 0;
  }
}
@keyframes aiSpark {
  0%,
  100% {
    opacity: 1;
    transform: scale(1) rotate(0deg);
  }
  50% {
    opacity: 0.35;
    transform: scale(0.75) rotate(45deg);
  }
}
@media (prefers-reduced-motion: reduce) {
  .ai-note {
    animation: none;
    -webkit-mask-image: none;
    mask-image: none;
  }
  .ai-note__spark {
    animation: none;
  }
}

/* ── Visual ────────────────────────────────────────────────────────────── */
.lb__visual {
  position: relative;
  min-width: 0;
  container-type: inline-size; /* figures size against this column's width */
}
.lb__fig {
  position: absolute;
  bottom: 0;
  left: 56%;
  /* Height-led, but never wider than the column (4:5 → height ≤ 1.25 × width). */
  height: min(calc(100% - 1.5rem), 118cqw);
  aspect-ratio: 4 / 5;
  translate: -50% 0;
  transform-origin: 50% 100%;
  margin: 0;
  will-change: transform, opacity, filter;
}
.lb__img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  object-position: 50% 100%;
  user-select: none;
  pointer-events: none;
}
/* A look without a cut-out shows the studio photo, its edges dissolved into
 * the page so it doesn't read as a box. */
.lb__fig--photo {
  height: min(calc(100% - 3rem), 112cqw);
  bottom: 1.5rem;
}
.lb__fig--photo .lb__img {
  object-fit: cover;
  -webkit-mask-image: radial-gradient(closest-side at 50% 50%, #000 62%, transparent 100%);
  mask-image: radial-gradient(closest-side at 50% 50%, #000 62%, transparent 100%);
}

/* ── Previous / next chevrons ──────────────────────────────────────────── */
.lb__nav {
  position: absolute;
  z-index: 200; /* above every figure */
  top: 50%;
  translate: 0 -50%;
  display: grid;
  place-items: center;
  width: 4rem;
  height: 7rem;
  padding: 0;
  background: none;
  border: 0;
  color: var(--ink);
  cursor: pointer;
  transition: opacity 0.4s ease, transform 0.4s cubic-bezier(0.22, 1, 0.36, 1);
}
.lb__nav svg {
  width: 2.25rem;
  height: 4.5rem;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.6;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.lb__nav--prev {
  left: 0;
}
.lb__nav--next {
  right: 0;
}
.lb__nav--prev:hover:not(:disabled) {
  transform: translateX(-0.35rem);
}
.lb__nav--next:hover:not(:disabled) {
  transform: translateX(0.35rem);
}
.lb__nav:disabled {
  opacity: 0.18;
  cursor: default;
}
.lb__nav:focus-visible {
  outline: 1px solid var(--ink);
  outline-offset: 4px;
}

/* ── Gallery ───────────────────────────────────────────────────────────── */
.lb__gallery {
  display: grid;
  align-content: center;
  z-index: 2;
}
.lb__thumbs {
  grid-area: 1 / 1;
  display: flex;
  flex-direction: column;
  gap: 1rem;
}
.lb__thumb-btn {
  display: block;
  width: 100%;
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  text-align: inherit;
  cursor: zoom-in;
}
.lb__thumb-btn:focus-visible {
  outline: 1px solid var(--ink);
  outline-offset: 3px;
}
.lb__thumb-btn:hover .lb__thumb-img img {
  opacity: 0.88;
}
.lb__thumb-img {
  display: block;
  aspect-ratio: 4 / 5;
  overflow: hidden;
  background: #ece5db;
}
.lb__thumb-img img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.lb__thumb-label {
  display: block;
  margin-top: 0.4rem;
  font-family: 'Agrandir Wide', ui-sans-serif, system-ui, sans-serif;
  font-size: 0.5625rem;
  letter-spacing: 0.2em;
  text-transform: uppercase;
  color: var(--muted);
}

/* ── Zoom modal ────────────────────────────────────────────────────────── */
.lb-zoom {
  position: fixed;
  inset: 0;
  z-index: 1000;
  display: grid;
  place-items: center;
  padding: clamp(3.5rem, 8vh, 5rem) clamp(1rem, 4vw, 3rem);
  background: #fff;
  overflow: hidden;
}
.lb-zoom__img {
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
  cursor: zoom-in;
  transition: transform 0.6s cubic-bezier(0.22, 1, 0.36, 1);
  user-select: none;
}
.lb-zoom__img.is-zoomed {
  transform: scale(2.2);
  cursor: zoom-out;
}
.lb-zoom__close {
  position: absolute;
  top: 1rem;
  right: 1rem;
  display: grid;
  place-items: center;
  width: 2.75rem;
  height: 2.75rem;
  border: 1px solid #e5ded8;
  border-radius: 999px;
  background: #fff;
  color: #171717;
  cursor: pointer;
}
.lb-zoom__close svg {
  width: 1.1rem;
  height: 1.1rem;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.6;
  stroke-linecap: round;
}
.lb-zoom__close:focus-visible {
  outline: 1px solid #171717;
  outline-offset: 3px;
}
.lb-zoom__label {
  position: absolute;
  left: 50%;
  bottom: 1.25rem;
  translate: -50% 0;
  font-family: 'Agrandir Wide', ui-sans-serif, system-ui, sans-serif;
  font-size: 0.625rem;
  letter-spacing: 0.22em;
  text-transform: uppercase;
  color: #6b6560;
  pointer-events: none;
}
.lb-zoom-enter-active,
.lb-zoom-leave-active {
  transition: opacity 0.35s ease;
}
.lb-zoom-enter-active .lb-zoom__img {
  transition: transform 0.6s cubic-bezier(0.22, 1, 0.36, 1), scale 0.5s cubic-bezier(0.22, 1, 0.36, 1);
}
.lb-zoom-enter-from,
.lb-zoom-leave-to {
  opacity: 0;
}
.lb-zoom-enter-from .lb-zoom__img {
  scale: 0.92;
}
@media (prefers-reduced-motion: reduce) {
  .lb-zoom__img,
  .lb-zoom-enter-active,
  .lb-zoom-leave-active {
    transition: none;
  }
}

/* ── Tablet: slimmer side regions ──────────────────────────────────────── */
@media (max-width: 1023px) {
  .lb__stage {
    grid-template-columns: minmax(12rem, 15rem) 1fr 5.5rem;
    gap: 1.25rem;
    padding: 0 1.5rem;
  }
  .lb__title {
    font-size: clamp(1.6rem, 3.6vw, 2.25rem);
  }
  .lb__desc {
    font-size: 0.875rem;
  }
  .lb__fig {
    left: 52%;
    /* portrait tablets: the look is width-limited, so centre it vertically */
    bottom: auto;
    top: 50%;
    translate: -50% -50%;
    transform-origin: 50% 60%;
  }
  .lb__thumb-label {
    display: none;
  }
}

/* ── Mobile: recomposed — big look + detail column on top, copy below ── */
@media (max-width: 767px) {
  .lb__stage {
    grid-template-columns: minmax(0, 1fr) 4.75rem;
    grid-template-rows: minmax(0, 1fr) auto;
    gap: 0.75rem;
    padding: 1rem 1.25rem 1.25rem;
  }
  .lb__visual {
    grid-column: 1;
    grid-row: 1;
  }
  .lb__gallery {
    grid-column: 2;
    grid-row: 1;
    align-content: center;
    z-index: 250; /* above a large look that spills under it */
  }
  .lb__info {
    grid-column: 1 / -1;
    grid-row: 2;
    justify-content: flex-start;
    gap: 0.6rem;
  }
  .lb__copy {
    min-height: 6.25rem;
  }
  .lb__title {
    font-size: 1.75rem;
  }
  .lb__desc {
    margin-top: 0.5rem;
    font-size: 0.8125rem;
    line-height: 1.55;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
  .lb__bar {
    width: 3rem;
  }
  /* As tall as the space allows, even if it spills a little past the column. */
  .lb__fig {
    left: 50%;
    height: min(100%, 135cqw);
    top: auto;
    bottom: 0;
    translate: -50% 0;
    transform-origin: 50% 100%;
  }
  .lb__fig--photo {
    height: min(calc(100% - 1rem), 125cqw);
    bottom: 0.5rem;
  }
  .lb__label-more {
    display: none;
  }
  .ai-note {
    margin-top: 0;
    font-size: 0.6875rem;
  }
  .lb__thumbs {
    gap: 0.75rem;
  }
  .lb__thumb-label {
    display: block;
    margin-top: 0.3rem;
    font-size: 0.5rem;
    letter-spacing: 0.14em;
    text-align: center;
  }
  .lb__nav {
    width: 2.5rem;
    height: 4.5rem;
  }
  .lb__nav svg {
    width: 1.35rem;
    height: 2.7rem;
  }
  .lb__nav--prev {
    left: -0.75rem;
  }
  .lb__nav--next {
    right: -0.5rem;
  }
}
</style>
