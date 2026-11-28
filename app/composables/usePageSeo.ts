/**
 * Title, description and social-share text for a page, from the
 * `meta.<page>` keys in i18n/locales/*.json (so each language gets its own).
 */
export function usePageSeo(page: 'home' | 'about' | 'collections' | 'lookbook' | 'enquire') {
  const { t } = useI18n()
  const title = () => t(`meta.${page}.title`)
  const description = () => t(`meta.${page}.description`)
  useSeoMeta({ title, description, ogTitle: title, ogDescription: description, twitterTitle: title, twitterDescription: description })
}
