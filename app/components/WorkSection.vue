<script setup lang="ts">
/**
 * White "work" section that scrolls up over the pinned hero.
 *
 *  - Its top edge enters on a diagonal (high on the right, low on the left)
 *    that flattens as the section rises.
 *  - The site header is revealed once this section reaches the top of the
 *    viewport (white header on a white panel), and hidden again above that.
 *
 *  Desktop (≥ 1024px), "one card at a time":
 *    1. Arrive   One scroll from the hero glides the section into place and
 *                holds it there, so the copy can be read (like the hero fold).
 *    2. Browse   Each scroll / swipe / arrow key shows ONE card — the current
 *                card drifts away, the next floats in and settles on its
 *                tilt. Prev / next buttons do the same for mouse users.
 *    3. Leave    At the last card it stops; the next deliberate scroll glides
 *                on to the following section. Going back, it stops at the
 *                first card; the next deliberate scroll returns to the hero.
 *    Coming back up from below lands on the last card.
 *    Leaving the page remembers the card in view; coming back with the Back
 *    button (scroll position restored by the router) shows that card again.
 *    A trackpad swipe + its momentum counts as one gesture, and a gesture
 *    that just caused a stop can never also leave the section.
 *
 *  Smaller screens: one swipe from the hero glides the section into place
 *  (and one swipe up from its top glides back); the copy and each frame then
 *  fade + rise in as they scroll into view. Reduced motion: everything is
 *  simply shown.
 *
 * Photos: /public/images/lookbook/web (1.webp … N.webp), WebP web copies of
 * the originals in /public/images/lookbook.
 */
const el = ref<HTMLElement | null>(null)
const intro = ref<HTMLElement | null>(null)
const slotEls = ref<HTMLElement[]>([])
const headerHidden = useHeaderHidden()

const LOOKBOOK = asset('/images/lookbook/web') // web-sized copies of /images/lookbook (originals kept)

// One photo per woman (no repeated person or outfit), event dressing first.
// Fixed, irregular tilts (deterministic so server and client render the same).
// Text: work.items.<key> in i18n/locales/*.json.
const { t } = useI18n()
const WORK = [
  { no: '01', key: 'evening', tilt: -2.4, photo: 5 },
  { no: '02', key: 'occasion', tilt: 1.6, photo: 2 },
  { no: '03', key: 'milestones', tilt: -0.9, photo: 1 },
  { no: '04', key: 'tailoring', tilt: 2.8, photo: 3 },
  { no: '05', key: 'bar', tilt: -1.7, photo: 7 },
]
const work = computed(() =>
  WORK.map(({ key, photo, ...w }) => ({
    ...w,
    title: t(`work.items.${key}.title`),
    note: t(`work.items.${key}.note`),
    img: `${LOOKBOOK}/${photo}.webp`,
  })),
)
const N = WORK.length

const enhanced = ref(false) // JS is running: hidden-until-revealed styles apply
const pinned = ref(false) // desktop one-card mode
const arrived = ref(false) // desktop: intro shown
const active = ref(0) // desktop: index of the card in view
const seen = reactive<Record<string, boolean>>({}) // small screens: in-view reveals

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)

const GLIDE_MS = 1000 // section glide into / out of place
const STEP_MS = 750 // minimum time between two cards
const LEAVE_PAUSE_MS = 1000 // after stopping at an end, wait this long before a gesture can leave
const SWIPE_PX = 40
const STATE_KEY = 'sbs:work-state' // sessionStorage: { card, y } when the page was left
const AT_PX = 2 // section counts as "in place" within this many px

let engaged = false // section in place and owning the scroll input
let glide: { raf: number } | null = null
let lastStep = 0
let lastStop = 0 // when we last stopped at an edge (arrival / first / last card)
let gestureUsed = false // the current gesture already did something
const isNewWheelGesture = createWheelGesture()
let touchY = 0
let touchX = 0
let touchUsed = false
let rafId = 0
let reduced = false
let mqReduced: MediaQueryList | null = null
let mqWide: MediaQueryList | null = null
let io: IntersectionObserver | null = null
let restore: { card: number; y: number } | null = null // pending Back-button restore

/* ── Geometry ───────────────────────────────────────────────────────────── */
const sectionTop = () => el.value?.getBoundingClientRect().top ?? Infinity
const restY = () => window.scrollY + sectionTop() // scrollY at which the section is in place
const maxY = () => document.documentElement.scrollHeight - window.innerHeight

/* ── Glide: a calm eased scroll to a target (input is held meanwhile) ──── */
function glideTo(y: number, done?: () => void) {
  if (glide) cancelAnimationFrame(glide.raf)
  const from = window.scrollY
  const to = clamp(y, 0, maxY())
  const dur = reduced ? 0 : GLIDE_MS
  const t0 = performance.now()
  const g = { raf: 0 }
  glide = g
  const tick = (now: number) => {
    const t = dur ? clamp((now - t0) / dur) : 1
    window.scrollTo({ top: from + (to - from) * easeInOut(t), behavior: 'instant' as ScrollBehavior })
    if (t < 1) g.raf = requestAnimationFrame(tick)
    else {
      glide = null
      done?.()
    }
  }
  g.raf = requestAnimationFrame(tick)
}

/* ── State machine ──────────────────────────────────────────────────────── */
function engage(card: number) {
  restore = null
  arrived.value = true
  active.value = card
  glideTo(restY(), () => {
    engaged = true
    lastStop = performance.now()
  })
}

function leave(dir: 1 | -1) {
  engaged = false
  const y = dir > 0 ? restY() + (el.value?.offsetHeight ?? window.innerHeight) : restY() - window.innerHeight
  glideTo(y)
}

function show(i: number) {
  const next = clamp(i, 0, N - 1)
  if (next === active.value) return
  active.value = next
  lastStep = performance.now()
  if (next === 0 || next === N - 1) lastStop = lastStep
}

/**
 * One input "intent" (wheel gesture, swipe, key). Returns true when the
 * browser must NOT scroll.  `fresh` = start of a new gesture.
 */
function intent(dir: 1 | -1, fresh: boolean): boolean {
  if (!pinned.value) return false
  if (glide) return true
  if (fresh) gestureUsed = false
  const top = sectionTop()
  const vh = window.innerHeight
  const now = performance.now()

  if (!engaged) {
    // The rest of a gesture that just glided us somewhere must not leak.
    if (!fresh && gestureUsed) return true
    // Approaching from above (section below, e.g. from the hero): glide in.
    if (dir > 0 && top > AT_PX && top <= vh + AT_PX) {
      if (fresh && !gestureUsed) {
        gestureUsed = true
        engage(0)
      }
      return true
    }
    // Approaching from below: glide back in, on the last card.
    if (dir < 0 && top < -AT_PX && top >= -vh - AT_PX) {
      if (fresh && !gestureUsed) {
        gestureUsed = true
        engage(N - 1)
      }
      return true
    }
    return false
  }

  // Engaged: every input is ours. Only the first part of a gesture acts.
  if (!fresh || gestureUsed) return true
  if (now - lastStep < STEP_MS) return true
  const atEdge = dir > 0 ? active.value === N - 1 : active.value === 0
  if (!atEdge) {
    gestureUsed = true
    show(active.value + dir)
    return true
  }
  // At an edge: leave only on a deliberate, new gesture after the stop.
  if (now - lastStop < LEAVE_PAUSE_MS) return true
  gestureUsed = true
  leave(dir)
  return true
}

/* ── Input ──────────────────────────────────────────────────────────────── */
function onWheel(e: WheelEvent) {
  if (!pinned.value || e.ctrlKey) return
  const horizontal = Math.abs(e.deltaX) > Math.abs(e.deltaY)
  const delta = horizontal ? e.deltaX : e.deltaY
  const fresh = isNewWheelGesture({ deltaY: delta })
  if (e.defaultPrevented) return // the hero used it (e.g. its own fold)
  if (horizontal && !engaged) return // sideways swipes only browse the cards
  if (Math.abs(delta) < 1) {
    if (engaged || glide) e.preventDefault() // tiny momentum deltas must not leak
    return
  }
  if (intent(delta > 0 ? 1 : -1, fresh)) e.preventDefault()
}

function onTouchStart(e: TouchEvent) {
  touchY = e.touches[0]?.clientY ?? 0
  touchX = e.touches[0]?.clientX ?? 0
  touchUsed = false
  if (!glide) gestureUsed = false // a new touch is a new gesture
}
/**
 * Smaller screens: only the arrival is scroll-driven. Between the hero and
 * this section, one swipe down glides the section up into place, and one
 * swipe up from its top glides back to the hero. The cards below scroll
 * natively. Returns true when the touch must not scroll the page.
 */
function stackedTouch(dy: number, dx: number): boolean {
  if (reduced || Math.abs(dy) < 6 || Math.abs(dx) > Math.abs(dy)) return !!glide || touchUsed
  if (glide || touchUsed) return true // this touch already glided: hold the page still
  const dir = dy > 0 ? 1 : -1
  const top = sectionTop()
  // The hero is one *large* viewport tall, which is taller than the screen
  // while the phone's browser bar is showing.
  const reach = Math.max(window.innerHeight, restY())
  const between =
    dir > 0
      ? top > AT_PX && top <= reach + AT_PX // hero (partly) in view below → bring the section up
      : top >= -AT_PX && top < reach - AT_PX && window.scrollY > 0 // at / below its top → back to the hero
  if (!between) return false
  touchUsed = true
  glideTo(dir > 0 ? restY() : 0)
  return true
}

function onTouchMove(e: TouchEvent) {
  if (e.defaultPrevented) return // the hero used it (e.g. its own fold)
  const t = e.touches[0]
  if (!t) return
  if (!pinned.value) {
    if (stackedTouch(touchY - t.clientY, touchX - t.clientX) && e.cancelable) e.preventDefault()
    return
  }
  const dy = touchY - t.clientY
  const dx = touchX - t.clientX
  const horizontal = Math.abs(dx) > Math.abs(dy)
  const d = horizontal ? dx : dy
  if (Math.abs(d) < 6) return
  if (horizontal && !engaged) return
  const dir = d > 0 ? 1 : -1
  let block: boolean
  if (!touchUsed && Math.abs(d) > SWIPE_PX) {
    touchUsed = true
    block = intent(dir, true)
  } else {
    block = engaged || !!glide || intent(dir, false)
  }
  if (block && e.cancelable) e.preventDefault()
}

const NEXT_KEYS = new Set(['ArrowDown', 'ArrowRight', 'PageDown', ' ', 'Spacebar'])
const PREV_KEYS = new Set(['ArrowUp', 'ArrowLeft', 'PageUp'])
function onKeyDown(e: KeyboardEvent) {
  if (!pinned.value || e.defaultPrevented) return
  const t = e.target as HTMLElement | null
  if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(t.tagName))) return
  const dir = NEXT_KEYS.has(e.key) && !e.shiftKey ? 1 : PREV_KEYS.has(e.key) || (e.key === ' ' && e.shiftKey) ? -1 : 0
  if (!dir) return
  // Left/right only browse while the section is in place.
  if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !engaged) return
  if (intent(dir, !e.repeat)) e.preventDefault()
}

/** Prev / next buttons: browse, never leave. */
function go(dir: 1 | -1) {
  if (!engaged || glide) return
  show(active.value + dir)
}

/* ── Scroll-linked bits (diagonal edge, header, jumps) ──────────────────── */
function update() {
  rafId = 0
  const s = el.value
  if (!s) return
  const vh = window.innerHeight
  const top = s.getBoundingClientRect().top

  // Diagonal entry: 0 when the top is at the bottom of the screen, 1 at the top.
  const enter = clamp((vh - top) / vh)
  const maxSlant = Math.min(window.innerWidth * 0.35, vh * 0.25)
  s.style.setProperty('--slant', `${(reduced ? 0 : maxSlant * (1 - enter)).toFixed(1)}px`)

  // Reveal the header once the white panel has reached it.
  const headerH = document.querySelector('header')?.offsetHeight ?? 124
  const hidden = top > headerH
  if (headerHidden.value !== hidden) headerHidden.value = hidden

  if (!pinned.value || glide) return
  // Arrived without a gesture (an anchor link to #work, or the Back
  // button restoring the scroll position — then show the card from before).
  if (!engaged && Math.abs(top) <= AT_PX) {
    if (restore && Math.abs(window.scrollY - restore.y) < 4) active.value = clamp(restore.card, 0, N - 1)
    restore = null
    arrived.value = true
    engaged = true
    lastStop = performance.now()
  }
  // Moved away by other means (scrollbar drag, anchor, find-in-page).
  if (engaged && Math.abs(top) > AT_PX * 4) engaged = false
  // Far below the screen again: reset so the entrance replays.
  if (!engaged && top > vh * 0.9 && arrived.value) {
    arrived.value = false
    active.value = 0
  }
}

function requestUpdate() {
  if (!rafId) rafId = requestAnimationFrame(update)
}

/* ── Small screens: reveal on view ──────────────────────────────────────── */
function observeReveals() {
  io?.disconnect()
  if (pinned.value || reduced) return
  io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue
        const key = (e.target as HTMLElement).dataset.reveal
        if (key) seen[key] = true
        io?.unobserve(e.target)
      }
    },
    { rootMargin: '0px 0px -12% 0px', threshold: 0.15 },
  )
  if (intro.value) io.observe(intro.value)
  slotEls.value.forEach((s) => io?.observe(s))
}

function applyMode() {
  reduced = !!mqReduced?.matches
  pinned.value = !!mqWide?.matches && !reduced
  if (!pinned.value) engaged = false
  nextTick(() => {
    observeReveals()
    requestUpdate()
  })
}

const introIn = computed(() => (pinned.value ? arrived.value : reduced || !!seen.intro))
const slotIn = (i: number) => reduced || !!seen[`slot-${i}`]
const slotState = (i: number) =>
  !pinned.value ? '' : i === active.value ? 'is-active' : i < active.value ? 'is-past' : 'is-next'

const listen = { passive: false } as const

function saveState() {
  try {
    sessionStorage.setItem(STATE_KEY, JSON.stringify({ card: active.value, y: Math.round(window.scrollY) }))
  } catch {}
}
function readState() {
  try {
    const v = JSON.parse(sessionStorage.getItem(STATE_KEY) || 'null')
    sessionStorage.removeItem(STATE_KEY)
    return v && typeof v.card === 'number' && typeof v.y === 'number' ? v : null
  } catch {
    return null
  }
}

onMounted(() => {
  restore = readState()
  enhanced.value = true
  mqReduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  mqWide = window.matchMedia('(min-width: 1024px)')
  mqReduced.addEventListener('change', applyMode)
  mqWide.addEventListener('change', applyMode)
  window.addEventListener('wheel', onWheel, listen)
  window.addEventListener('touchstart', onTouchStart, { passive: true })
  window.addEventListener('touchmove', onTouchMove, listen)
  window.addEventListener('keydown', onKeyDown)
  window.addEventListener('scroll', requestUpdate, { passive: true })
  window.addEventListener('resize', requestUpdate)
  applyMode()
  nextTick(finishEarlySwipe)
})

/**
 * A swipe made before the page's script was running scrolled natively and
 * left the section stuck part-way over the hero (no glide, no reveals).
 * Finish the move: glide the section into place, as the swipe would have.
 */
function finishEarlySwipe() {
  if (restore || reduced || glide) return // Back-button restore / no motion / already gliding
  const top = sectionTop()
  if (window.scrollY > 0 && top > AT_PX && top < window.innerHeight) {
    if (pinned.value) engage(0)
    else glideTo(restY())
  }
}

onBeforeUnmount(() => {
  saveState()
  window.removeEventListener('wheel', onWheel)
  window.removeEventListener('touchstart', onTouchStart)
  window.removeEventListener('touchmove', onTouchMove)
  window.removeEventListener('keydown', onKeyDown)
  window.removeEventListener('scroll', requestUpdate)
  window.removeEventListener('resize', requestUpdate)
  mqReduced?.removeEventListener('change', applyMode)
  mqWide?.removeEventListener('change', applyMode)
  io?.disconnect()
  if (glide) cancelAnimationFrame(glide.raf)
  if (rafId) cancelAnimationFrame(rafId)
  headerHidden.value = false
})
</script>

<template>
  <section
    id="work"
    ref="el"
    class="work"
    :class="{ 'work--pinned': pinned, 'work--enhanced': enhanced }"
    aria-labelledby="work-title"
  >
    <div class="work__pin">
      <div class="work__layout">
        <div ref="intro" class="work__intro-block" data-reveal="intro" :class="{ 'is-in': introIn }">
          <p class="work__eyebrow">{{ t('work.eyebrow') }}</p>
          <h2 id="work-title" class="work__title">
            {{ t('work.title') }}
          </h2>
          <p class="work__intro">
            {{ t('work.intro') }}
          </p>
          <NuxtLinkLocale to="/enquire" class="work__cta">
            {{ t('work.cta') }} <span aria-hidden="true">&rarr;</span>
          </NuxtLinkLocale>
        </div>

        <ul class="work__frames" :class="{ 'is-in': introIn }" aria-live="polite">
          <li
            v-for="(item, i) in work"
            :key="item.no"
            :ref="(r) => { if (r) slotEls[i] = r as HTMLElement }"
            class="work__slot"
            :data-reveal="`slot-${i}`"
            :class="[{ 'is-in': slotIn(i) }, slotState(i)]"
            :aria-hidden="pinned && i !== active ? 'true' : undefined"
          >
            <div class="work__frame" :style="{ '--tilt': `${item.tilt}deg` }">
              <div class="work__photo">
                <img
                  :src="item.img"
                  :alt="`${item.title} — ${item.note}`"
                  class="work__photo-img"
                  :loading="i < 2 ? 'eager' : 'lazy'"
                  decoding="async"
                />
                <span class="work__no">{{ item.no }}</span>
              </div>
              <div class="work__caption">
                <h3 class="work__frame-title">{{ item.title }}</h3>
                <p class="work__frame-note">{{ item.note }}</p>
              </div>
            </div>
          </li>
        </ul>
      </div>

      <!-- Desktop: where you are + prev / next. -->
      <div v-if="pinned" class="work__progress" :class="{ 'is-in': introIn }">
        <span class="work__count" aria-hidden="true">
          {{ String(active + 1).padStart(2, '0') }} / {{ String(N).padStart(2, '0') }}
        </span>
        <span class="work__bar" aria-hidden="true">
          <span class="work__bar-fill" :style="{ '--p': (active + 1) / N }" />
        </span>
        <span class="work__hint" aria-hidden="true">
          {{ active < N - 1 ? t('work.scroll') : t('work.continue') }} <span>&darr;</span>
        </span>
        <button type="button" class="work__nav" :disabled="active === 0" :aria-label="t('work.prev')" @click="go(-1)">
          &larr;
        </button>
        <button type="button" class="work__nav" :disabled="active === N - 1" :aria-label="t('work.next')" @click="go(1)">
          &rarr;
        </button>
      </div>
    </div>
  </section>
</template>

<style scoped>
.work {
  --slant: 0px;
  position: relative;
  z-index: 1; /* above the pinned hero */
  min-height: 100vh;
  min-height: 100svh;
  background: #fff;
  color: #171717;
  /* Diagonal leading edge: low on the left, high on the right. */
  clip-path: polygon(0 var(--slant), 100% 0, 100% 100%, 0 100%);
}

/* ── Stacked layout (default: phones, tablets, reduced motion) ─────────── */
.work__pin {
  position: relative;
  padding: 10rem 1.25rem 6rem; /* clears the fixed header (≈ 7.6rem) */
}
.work__layout {
  position: relative;
  max-width: 96rem;
  margin: 0 auto;
}
.work__frames {
  display: grid;
  gap: 2.5rem 2rem;
  margin-top: 3rem;
  grid-template-columns: minmax(0, 28rem);
  justify-content: center;
}
@media (min-width: 640px) {
  .work__pin {
    padding-left: 2rem;
    padding-right: 2rem;
  }
  .work__frames {
    grid-template-columns: repeat(2, minmax(0, 24rem));
  }
}

/* ── Desktop: one screen, one card in view ─────────────────────────────── */
.work--pinned {
  height: 100vh;
  height: 100svh;
}
.work--pinned .work__pin {
  height: 100%;
  padding: 7.6rem 6vw 5.5rem 3rem; /* below the header, above the progress bar */
  display: flex;
  align-items: center;
}
.work--pinned .work__layout {
  width: 100%;
  max-width: 82rem;
  display: grid;
  grid-template-columns: minmax(18rem, 30rem) 1fr;
  align-items: center;
  gap: clamp(3rem, 6vw, 8rem);
}
/* Cards share one grid cell: a calm stack where only one is in view. */
.work--pinned .work__frames {
  display: grid;
  grid-template-columns: 100%;
  margin: 0;
  justify-self: center;
  /*
   * As large as the screen height allows. Card height = photo (4:5 of the
   * width minus 1.75rem padding) + ~5.5rem caption; available height =
   * screen − header (7.6rem) − progress bar (5.5rem) − 2rem breathing room.
   */
  width: min(38rem, calc((100svh - 7.6rem - 5.5rem - 2rem - 5.5rem) * 0.8 + 1.75rem));
}
.work--pinned .work__slot {
  grid-area: 1 / 1;
}

/* ── Entrance animations (only once JS is running) ──────────────────────── */
/* Small screens: fade + rise when scrolled into view. */
.work--enhanced:not(.work--pinned) .work__intro-block,
.work--enhanced:not(.work--pinned) .work__slot {
  opacity: 0;
  transform: translate3d(0, 2.5rem, 0);
  transition:
    opacity 0.8s cubic-bezier(0.33, 1, 0.68, 1),
    transform 1.3s cubic-bezier(0.16, 1, 0.3, 1);
}
.work--enhanced:not(.work--pinned) .is-in {
  opacity: 1;
  transform: none;
}

/* Desktop: the copy floats up into place on arrival. */
.work--pinned .work__intro-block {
  opacity: 0;
  transform: translate3d(3rem, 3rem, 0);
  transition:
    opacity 0.9s cubic-bezier(0.33, 1, 0.68, 1) 0.25s,
    transform 1.4s cubic-bezier(0.16, 1, 0.3, 1) 0.25s;
}
.work--pinned .work__intro-block.is-in {
  opacity: 1;
  transform: none;
}

/* Desktop cards: waiting (bottom-right) → in view → gone (up-left). */
.work--pinned .work__slot {
  opacity: 0;
  pointer-events: none;
  transition:
    opacity 0.8s cubic-bezier(0.33, 1, 0.68, 1),
    transform 1.3s cubic-bezier(0.16, 1, 0.3, 1);
}
.work--pinned .work__slot.is-next {
  transform: translate3d(5rem, 7rem, 0) rotate(5deg);
}
.work--pinned .work__slot.is-past {
  transform: translate3d(-5rem, -2rem, 0) rotate(-6deg);
  transition-duration: 0.6s, 1.1s;
}
.work--pinned .work__frames:not(.is-in) .work__slot.is-active {
  transform: translate3d(5rem, 7rem, 0) rotate(5deg);
}
.work--pinned .work__frames.is-in .work__slot.is-active {
  opacity: 1;
  transform: none;
  pointer-events: auto;
  transition-delay: 0.15s;
}
/* First arrival: the first card follows the copy in. */
.work--pinned .work__frames.is-in .work__slot.is-active:first-child {
  transition-delay: 0.5s;
}

/* Desktop progress: counter + line + hint + prev/next, along the bottom. */
.work__progress {
  position: absolute;
  left: 3rem;
  right: 6vw;
  bottom: 2.25rem;
  display: flex;
  align-items: center;
  gap: 1.25rem;
  font-family: 'Agrandir Wide', ui-sans-serif, system-ui, sans-serif;
  font-size: 0.6875rem;
  letter-spacing: 0.22em;
  text-transform: uppercase;
  color: #a3a3a3;
  opacity: 0;
  transition: opacity 0.8s ease 0.6s;
}
.work__progress.is-in {
  opacity: 1;
}
.work__count {
  color: #6b1d1f;
  font-variant-numeric: tabular-nums;
}
.work__bar {
  position: relative;
  flex: 1;
  height: 1px;
  background: #ece7e2;
  overflow: hidden;
}
.work__bar-fill {
  position: absolute;
  inset: 0;
  background: #6b1d1f;
  transform-origin: 0 50%;
  transform: scaleX(var(--p, 0));
  transition: transform 1.1s cubic-bezier(0.16, 1, 0.3, 1);
}
.work__nav {
  width: 2.5rem;
  height: 2.5rem;
  border: 1px solid #e5ded8;
  border-radius: 999px;
  color: #6b1d1f;
  font-size: 0.875rem;
  letter-spacing: 0;
  transition: background-color 0.3s ease, color 0.3s ease, opacity 0.3s ease;
}
.work__nav:hover:not(:disabled),
.work__nav:focus-visible {
  background: #6b1d1f;
  color: #fff;
}
.work__nav:disabled {
  opacity: 0.35;
  cursor: default;
}

/* ── Copy ─────────────────────────────────────────────────────────────── */
.work__eyebrow {
  font-family: 'Agrandir Wide', ui-sans-serif, system-ui, sans-serif;
  font-weight: 300;
  font-size: 0.6875rem;
  letter-spacing: 0.22em;
  text-transform: uppercase;
  color: #6b1d1f;
  margin-bottom: 1rem;
}
.work__title {
  font-family: 'Regalia Monarch', ui-serif, Georgia, serif;
  font-weight: 400;
  font-size: clamp(2rem, 3.6vw, 3.25rem);
  line-height: 1.05;
  max-width: 16ch;
}
.work__intro {
  margin-top: 1.5rem;
  max-width: 30rem;
  font-size: 0.9375rem;
  line-height: 1.7;
  color: #525252;
}
.work__cta {
  display: inline-flex;
  align-items: center;
  gap: 0.75rem;
  margin-top: 2rem;
  padding: 0.95rem 1.75rem;
  background: #1c0305;
  border: 1px solid #1c0305;
  color: #f6ede4;
  font-family: 'Agrandir Wide', ui-sans-serif, system-ui, sans-serif;
  font-weight: 300;
  font-size: 0.6875rem;
  letter-spacing: 0.22em;
  text-transform: uppercase;
  transition: background-color 0.3s ease, color 0.3s ease;
}
.work__cta:hover,
.work__cta:focus-visible {
  background: transparent;
  color: #1c0305;
}
.work__cta:focus-visible {
  outline: 2px solid #1c0305;
  outline-offset: 3px;
}
.work__hint {
  white-space: nowrap;
}
.work__hint span {
  display: inline-block;
  margin-left: 0.5rem;
}

/* ── Photo frames ─────────────────────────────────────────────────────── */
.work__frame {
  background: #fff;
  padding: 0.875rem 0.875rem 0;
  border: 1px solid #ece7e2;
  box-shadow:
    0 1px 2px rgb(23 23 23 / 0.06),
    0 12px 32px -8px rgb(23 23 23 / 0.18);
  rotate: var(--tilt, 0deg);
  transition: rotate 0.5s ease, translate 0.5s ease, box-shadow 0.5s ease;
}
.work__frame:hover {
  rotate: 0deg;
  translate: 0 -6px;
  box-shadow:
    0 1px 2px rgb(23 23 23 / 0.06),
    0 20px 40px -10px rgb(23 23 23 / 0.24);
}

/* Photo area: keeps the 4:5 frame, crops the image to fill it. */
.work__photo {
  position: relative;
  aspect-ratio: 4 / 5;
  background: linear-gradient(160deg, #f1ebe6, #e3d5cb);
  box-shadow: inset 0 0 0 1px rgb(0 0 0 / 0.04);
  display: flex;
  align-items: flex-end;
  padding: 1rem;
  overflow: hidden;
}
.work__photo-img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.work__no {
  position: relative;
  z-index: 1;
  font-family: 'Regalia Monarch', ui-serif, Georgia, serif;
  font-size: 2.25rem;
  line-height: 1;
  color: rgb(107 29 31 / 0.55);
  text-shadow: 0 1px 8px rgb(255 255 255 / 0.85);
}

/* Text space beneath the photo, inside the frame. */
.work__caption {
  padding: 1rem 0.25rem 1.375rem;
}
.work__frame-title {
  font-size: 0.75rem;
  font-weight: 500;
  letter-spacing: 0.15em;
  text-transform: uppercase;
}
.work__frame-note {
  margin-top: 0.375rem;
  font-size: 0.875rem;
  color: #737373;
}

@media (prefers-reduced-motion: reduce) {
  .work__frame,
  .work--enhanced .work__intro-block,
  .work--enhanced .work__slot {
    transition: none;
    opacity: 1;
    transform: none;
  }
}
</style>