/**
 * /sitemap.xml: every page in English (/) and French (/fr), each listing its
 * other-language version so Google pairs them. Add new pages to PAGES.
 */
const SITE = 'https://stylebyseverine.com'
const PAGES = ['/', '/about', '/collections', '/lookbook', '/enquire']

const url = (path: string, lang: 'en' | 'fr') => SITE + (lang === 'fr' ? (path === '/' ? '/fr' : `/fr${path}`) : path)

export default defineEventHandler((event) => {
  const entries = PAGES.flatMap((path) =>
    (['en', 'fr'] as const).map(
      (lang) => `  <url>
    <loc>${url(path, lang)}</loc>
    <xhtml:link rel="alternate" hreflang="en" href="${url(path, 'en')}"/>
    <xhtml:link rel="alternate" hreflang="fr" href="${url(path, 'fr')}"/>
    <xhtml:link rel="alternate" hreflang="x-default" href="${url(path, 'en')}"/>
  </url>`,
    ),
  )
  setHeader(event, 'content-type', 'application/xml; charset=utf-8')
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${entries.join('\n')}
</urlset>
`
})
