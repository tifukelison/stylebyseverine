// https://nuxt.com/docs/api/configuration/nuxt-config
const SITE_URL = 'https://stylebyseverine.com'

export default defineNuxtConfig({
  modules: ['@nuxtjs/tailwindcss', '@nuxtjs/i18n'],
  css: ['~/assets/css/fonts.css'],
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },

  // Favicons: the SS monogram (images/logo_black_white.png) on black.
  app: {
    head: {
      link: [
        { rel: 'icon', href: '/favicon.ico', sizes: '48x48' },
        { rel: 'icon', type: 'image/png', href: '/icon-512.png', sizes: '512x512' },
        { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
      ],
    },
  },

  // Server-only secrets for the enquiry email (set via NUXT_MAIL_* env vars, see .env.example).
  runtimeConfig: {
    mailUser: '',
    mailPass: '',
    mailTo: '',
  },

  // Let the dev server answer through an ngrok tunnel (`npm run tunnel`) for phone testing.
  vite: {
    server: {
      allowedHosts: ['.ngrok-free.app', '.ngrok-free.dev', '.ngrok.app', '.ngrok.dev', 'reentry-amnesty-linoleum.ngrok-free.dev'],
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
})
