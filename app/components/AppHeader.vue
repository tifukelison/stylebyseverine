<script setup lang="ts">
const contact = CONTACT
const { t, locale, locales } = useI18n()
const switchLocalePath = useSwitchLocalePath()

const leftNav = computed(() => [
  { label: t('nav.home'), to: '/' },
  { label: t('nav.about'), to: '/about' },
  { label: t('nav.collections'), to: '/collections' },
])
const rightNav = computed(() => [
  { label: t('nav.lookbook'), to: '/lookbook' },
  { label: t('nav.contact'), to: '/enquire' },
  { label: t('nav.instagram'), to: 'https://www.instagram.com/stylebyseverine/', external: true },
])

const menuOpen = ref(false)
const route = useRoute()
watch(() => route.fullPath, () => (menuOpen.value = false))

// The home hero controls visibility; on the home page the header overlays the
// pinned hero (fixed) so revealing it never shifts the layout.
const hidden = useHeaderHidden()
const overlay = computed(() => isHomePath(route.path))
watch(hidden, (h) => { if (h) menuOpen.value = false })
</script>

<template>
  <header
    class="top-0 z-50 bg-white text-neutral-900 transition-[opacity,transform,visibility] duration-500 ease-in"
    :class="[
      overlay ? 'fixed inset-x-0' : 'sticky',
      hidden ? 'pointer-events-none invisible -translate-y-3 opacity-0' : 'visible translate-y-0 opacity-100',
    ]"
    :inert="hidden || undefined"
    :aria-hidden="hidden || undefined"
  >
    <!-- Top bar: contact details + language switch -->
    <div class="border-b border-neutral-200">
      <div class="flex h-10 items-center justify-between gap-4 px-4 text-xs sm:px-8 lg:px-[clamp(1.5rem,4vw,4rem)]">
        <a :href="`mailto:${contact.email}`" class="flex items-center gap-2 transition-opacity hover:opacity-60" :aria-label="t('nav.email')">
          <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
            <rect x="3" y="5" width="18" height="14" rx="1.5" />
            <path d="m3.5 6 8.5 7 8.5-7" />
          </svg>
          <span class="hidden sm:inline">{{ contact.email }}</span>
        </a>

        <div class="flex items-center gap-5">
          <a :href="contact.whatsappLink" target="_blank" rel="noopener" class="flex items-center gap-2 transition-opacity hover:opacity-60">
            <svg class="h-4 w-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38a9.9 9.9 0 0 0 4.74 1.21h.01c5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0 0 12.04 2Zm0 18.15h-.01a8.23 8.23 0 0 1-4.19-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.2 8.2 0 0 1-1.26-4.38c0-4.54 3.7-8.24 8.25-8.24 2.2 0 4.27.86 5.83 2.42a8.18 8.18 0 0 1 2.41 5.83c0 4.54-3.7 8.23-8.24 8.23Zm4.52-6.16c-.25-.12-1.47-.72-1.69-.81-.23-.08-.39-.12-.56.13-.16.25-.64.81-.79.97-.14.17-.29.19-.54.06-.25-.12-1.05-.39-1.99-1.23-.74-.66-1.23-1.47-1.38-1.72-.14-.25-.02-.38.11-.51.11-.11.25-.29.37-.43.13-.15.17-.25.25-.42.08-.17.04-.31-.02-.43-.06-.12-.56-1.34-.76-1.84-.2-.48-.41-.42-.56-.43h-.48c-.17 0-.43.06-.66.31-.23.25-.87.85-.87 2.07 0 1.22.89 2.4 1.01 2.56.12.17 1.75 2.67 4.24 3.74.59.26 1.05.41 1.41.52.59.19 1.13.16 1.56.1.48-.07 1.47-.6 1.67-1.18.21-.58.21-1.07.14-1.18-.06-.1-.22-.16-.47-.29Z" />
            </svg>
            <span>{{ contact.whatsappDisplay }}</span>
          </a>

          <!-- EN / FR -->
          <nav class="lang" :aria-label="t('nav.language')">
            <template v-for="(l, i) in locales" :key="l.code">
              <span v-if="i > 0" class="lang__sep" aria-hidden="true">/</span>
              <NuxtLink
                :to="switchLocalePath(l.code)"
                class="lang__link"
                :class="{ 'is-active': l.code === locale }"
                :lang="l.code"
                :hreflang="l.code"
                :title="l.name"
                :aria-current="l.code === locale ? 'true' : undefined"
              >
                {{ l.code.toUpperCase() }}
              </NuxtLink>
            </template>
          </nav>
        </div>
      </div>
    </div>

    <!-- Main bar: nav | logo | nav -->
    <div class="border-b border-neutral-200">
      <div class="grid h-20 grid-cols-[1fr_auto_1fr] items-center px-4 sm:px-8 lg:px-[clamp(1.5rem,4vw,4rem)]">
        <!-- Left nav (desktop) / menu toggle (mobile) -->
        <div class="flex items-center">
          <nav class="hidden items-center gap-10 lg:flex" :aria-label="t('nav.primary')">
            <NuxtLinkLocale v-for="item in leftNav" :key="item.to" :to="item.to" class="nav-link">
              {{ item.label }}
            </NuxtLinkLocale>
          </nav>
          <button
            type="button"
            class="-ml-2 p-2 lg:hidden"
            :aria-expanded="menuOpen"
            aria-controls="mobile-menu"
            :aria-label="t('nav.menu')"
            @click="menuOpen = !menuOpen"
          >
            <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
              <path v-if="!menuOpen" d="M3 7h18M3 12h18M3 17h18" />
              <path v-else d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </div>

        <NuxtLinkLocale to="/" class="flex items-center justify-center" :aria-label="t('nav.homeAria')">
          <img :src="asset('/images/logo_black_v2.webp')" alt="Style by Severine" class="h-10 w-auto sm:h-12" />
        </NuxtLinkLocale>

        <!-- Right nav (desktop) -->
        <div class="flex items-center justify-end">
          <nav class="hidden items-center gap-10 lg:flex" :aria-label="t('nav.secondary')">
            <template v-for="item in rightNav" :key="item.to">
              <a v-if="item.external" :href="item.to" target="_blank" rel="noopener" class="nav-link">
                {{ item.label }}
              </a>
              <NuxtLinkLocale v-else :to="item.to" class="nav-link">
                {{ item.label }}
              </NuxtLinkLocale>
            </template>
          </nav>
        </div>
      </div>
    </div>

    <!-- Mobile menu -->
    <nav v-show="menuOpen" id="mobile-menu" class="border-b border-neutral-200 px-4 py-6 sm:px-8 lg:hidden" :aria-label="t('nav.mobile')">
      <ul class="flex flex-col gap-5">
        <li v-for="item in [...leftNav, ...rightNav]" :key="item.to">
          <a v-if="'external' in item && item.external" :href="item.to" target="_blank" rel="noopener" class="nav-link">
            {{ item.label }}
          </a>
          <NuxtLinkLocale v-else :to="item.to" class="nav-link">
            {{ item.label }}
          </NuxtLinkLocale>
        </li>
      </ul>
    </nav>
  </header>
</template>

<style scoped>
.lang {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  letter-spacing: 0.12em;
}
.lang__sep {
  opacity: 0.35;
}
.lang__link {
  opacity: 0.45;
  transition: opacity 0.2s ease;
}
.lang__link:hover,
.lang__link.is-active {
  opacity: 1;
}
.lang__link.is-active {
  font-weight: 600;
  text-decoration: underline;
  text-underline-offset: 4px;
}
.nav-link {
  @apply text-[13px] font-medium uppercase tracking-[0.15em] transition-opacity hover:opacity-60;
}
</style>
