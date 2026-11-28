<script setup lang="ts">
/**
 * Site-wide head: <html lang>, canonical + hreflang links (from @nuxtjs/i18n),
 * social-share defaults and the business details for Google (JSON-LD).
 * Page titles/descriptions come from usePageSeo() in each page.
 */
const SITE = 'https://stylebyseverine.com'
const { locale } = useI18n()
const i18nHead = useLocaleHead({ seo: true })

const business = {
  '@context': 'https://schema.org',
  '@type': 'ClothingStore',
  '@id': `${SITE}/#business`,
  name: 'Style by Severine',
  url: SITE,
  logo: `${SITE}/images/logo_black_v2.png`,
  image: `${SITE}/images/lookbook/web/5.jpg`,
  description: 'Made-to-measure, beaded red-carpet dresses for weddings, galas and birthdays. Designed in Bamenda, delivered across Cameroon.',
  email: CONTACT.email,
  telephone: '+237672976508',
  address: {
    '@type': 'PostalAddress',
    addressLocality: 'Bamenda',
    addressRegion: 'North West',
    addressCountry: 'CM',
  },
  areaServed: { '@type': 'Country', name: 'Cameroon' },
  founder: { '@type': 'Person', name: 'Severine' },
  sameAs: ['https://www.instagram.com/stylebyseverine/', 'https://www.tiktok.com/@stylebyseverine'],
  knowsLanguage: ['en', 'fr'],
}

useHead(() => ({
  htmlAttrs: i18nHead.value.htmlAttrs,
  link: i18nHead.value.link,
  meta: i18nHead.value.meta,
  script: [{ type: 'application/ld+json', innerHTML: JSON.stringify(business) }],
}))

useSeoMeta({
  ogSiteName: 'Style by Severine',
  ogType: 'website',
  ogImage: `${SITE}/images/lookbook/web/5.jpg`,
  ogImageAlt: 'Red beaded evening gown by Style by Severine',
  twitterCard: 'summary_large_image',
  ogLocale: () => (locale.value === 'fr' ? 'fr_CM' : 'en_CM'),
})
</script>

<template>
  <div>
    <NuxtRouteAnnouncer />
    <AppHeader />
    <NuxtPage />
  </div>
</template>
