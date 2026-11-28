/**
 * Shared header visibility state.
 *
 * The scroll-driven hero on the home page hides the existing AppHeader until
 * its transition has finished and the lens video is playing. It starts hidden
 * on the home route (/ or /fr) so the first paint (SSR included) never flashes
 * the header over the opening portrait. Every other route shows the header.
 */
export const isHomePath = (path: string) => /^\/(fr\/?)?$/.test(path)

export const useHeaderHidden = () => {
  const route = useRoute()
  return useState<boolean>('header-hidden', () => isHomePath(route.path))
}
