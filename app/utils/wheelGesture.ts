/**
 * Turns a stream of `wheel` events into discrete "gestures", so one swipe =
 * one step — for mouse wheels AND trackpads.
 *
 * Trackpads (and Magic Mouse) emit a long stream of small events, followed by
 * a momentum/inertia tail that keeps firing after the fingers lift, with
 * decaying deltas. A plain "quiet gap" check either splits that stream into
 * several gestures (when the browser delivers it unevenly) or misses a new
 * swipe started while the tail is still running.
 *
 * A wheel event starts a NEW gesture when:
 *  - there was a pause of more than `gapMs` since the previous event, or
 *  - the direction changed, or
 *  - the stream had been decaying (momentum) and the delta jumps back up
 *    (fingers back on the pad for another swipe).
 *
 * Usage:  const isNewGesture = createWheelGesture()
 *         window.addEventListener('wheel', (e) => { if (isNewGesture(e)) … })
 */
export function createWheelGesture({ gapMs = 260 } = {}) {
  let lastTime = -Infinity
  let lastAbs = 0
  let lastDir = 0
  let declines = 0
  let decaying = false

  return function isNewGesture(e: Pick<WheelEvent, 'deltaY'>): boolean {
    const now = performance.now()
    const abs = Math.abs(e.deltaY)
    const dir = Math.sign(e.deltaY)

    let fresh = now - lastTime > gapMs || (dir !== 0 && lastDir !== 0 && dir !== lastDir)
    // A clear re-acceleration after a decaying tail = a new swipe.
    if (!fresh && decaying && abs > lastAbs * 1.5 + 4) fresh = true

    if (fresh) {
      declines = 0
      decaying = false
    } else if (abs < lastAbs) {
      if (++declines >= 4) decaying = true
    } else if (abs > lastAbs) {
      declines = 0
    }

    lastTime = now
    lastAbs = abs
    if (dir) lastDir = dir
    return fresh
  }
}
