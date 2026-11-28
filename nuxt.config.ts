// https://nuxt.com/docs/api/configuration/nuxt-config
const SITE_URL = 'https://tifukelison.github.io/stylebyseverine'

export default defineNuxtConfig({
  modules: ['@nuxtjs/tailwindcss', '@nuxtjs/i18n'],
  css: ['~/assets/css/fonts.css'],
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },
  ssr: true,

  app: {
    baseURL: '/stylebyseverine/',
    buildAssetsDir: '/stylebyseverine/_nuxt/',
    head: {
      link: [
        { rel: 'icon', href: '/stylebyseverine/favicon.ico', sizes: '48x48' },
        { rel: 'icon', type: 'image/png', href: '/stylebyseverine/icon-512.png', sizes: '512x512' },
        { rel: 'apple-touch-icon', href: '/stylebyseverine/apple-touch-icon.png' },
      ],
    },
  },

  runtimeConfig: {
    mailUser: '',
    mailPass: '',
    mailTo: '',
  },

  vite: {
    server: {
      allowedHosts: ['.ngrok-free.app', '.ngrok-free.dev', '.ngrok.app', '.ngrok.dev', 'reentry-amnesty-linoleum.ngrok-free.dev'],
    },
  },

  i18n: {
    baseUrl: SITE_URL,
    defaultLocale: 'en',
    strategy: 'prefix_except_default',
    locales: [
      { code: 'en', language: 'en', name: 'English', file: 'en.json' },
      { code: 'fr', language: 'fr', name: 'Français', file: 'fr.json' },
    ],
    detectBrowserLanguage: { useCookie: true, cookieKey: 'sbs_lang', redirectOn: 'root' },
  },

  nitro: {
    prerender: {
      crawlLinks: true,
      routes: ['/'],
    },
  },
})
