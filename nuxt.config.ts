// https://nuxt.com/docs/api/configuration/nuxt-config
const SITE_URL = 'https://tifukelison.github.io/stylebyseverine'

/*
 * Base path the site is served under. "/" locally (npm run dev / build);
 * "/stylebyseverine/" on GitHub Pages, set by .github/workflows/deploy.yml.
 * Files in /public must be linked with asset() (app/utils/asset.ts) so they
 * get this prefix.
 */
const BASE = process.env.NUXT_APP_BASE_URL || '/'

export default defineNuxtConfig({
  modules: ['@nuxtjs/tailwindcss', '@nuxtjs/i18n'],
  css: ['~/assets/css/fonts.css'],
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },
  ssr: true,

  app: {
    baseURL: BASE,
    // Favicons: the SS monogram (images/logo_black_white.png) on black.
    head: {
      link: [
        { rel: 'icon', href: `${BASE}favicon.ico`, sizes: '48x48' },
        { rel: 'icon', type: 'image/png', href: `${BASE}icon-512.png`, sizes: '512x512' },
        { rel: 'apple-touch-icon', href: `${BASE}apple-touch-icon.png` },
      ],
    },
  },

  // Server-only secrets for the enquiry email (set via NUXT_MAIL_* env vars, see .env.example).
  // Not available on GitHub Pages (static hosting): the form then points visitors to WhatsApp.
  runtimeConfig: {
    mailUser: '',
    mailPass: '',
    mailTo: '',
  },

  // Let the dev server answer through an ngrok tunnel (`npm run tunnel`) for phone testing.
  vite: {
    server: {
      allowedHosts: ['.ngrok-free.app', '.ngrok-free.dev', '.ngrok.app', '.ngrok.dev'],
    },
  },

  /*
   * English at /, French at /fr/… (copy in i18n/locales/*.json).
   * baseUrl lets the module emit canonical + hreflang links for SEO.
   */
  i18n: {
    baseUrl: SITE_URL,
    defaultLocale: 'en',
    strategy: 'prefix_except_default',
    locales: [
      { code: 'en', language: 'en', name: 'English', file: 'en.json' },
      { code: 'fr', language: 'fr', name: 'Français', file: 'fr.json' },
    ],
    // First visit to the home page: follow the browser language once, then remember the choice.
    detectBrowserLanguage: { useCookie: true, cookieKey: 'sbs_lang', redirectOn: 'root' },
  },

  // Static generation (nuxt generate): start from both home pages and follow links.
  nitro: {
    prerender: {
      crawlLinks: true,
      routes: ['/', '/fr', '/sitemap.xml'],
    },
  },
})
