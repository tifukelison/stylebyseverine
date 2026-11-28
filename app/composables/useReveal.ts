/**
 * Reveal-on-view: `visible` turns true (once) when `el` scrolls into view.
 * `enhanced` is true once JS runs, so hidden-until-revealed styles only apply
 * when they can actually be revealed (no invisible content without JS).
 */
export function useReveal(options: IntersectionObserverInit = { rootMargin: '0px 0px -15% 0px', threshold: 0.15 }) {
  const el = ref<HTMLElement | null>(null)
  const enhanced = ref(false)
  const visible = ref(false)
  let io: IntersectionObserver | null = null

  onMounted(() => {
    enhanced.value = true
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      visible.value = true
      return
    }
    io = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) {
        visible.value = true
        io?.disconnect()
      }
    }, options)
    if (el.value) io.observe(el.value)
  })
  onBeforeUnmount(() => io?.disconnect())

  return { el, enhanced, visible }
}
