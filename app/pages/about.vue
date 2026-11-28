<script setup lang="ts">
/** About Severine: the guide. The three steps are shared with the home page (utils/plan.ts). */
usePageSeo('about')
const { t } = useI18n()
const intro = useReveal()
const approach = useReveal()
</script>

<template>
  <main class="about">
    <section
      :ref="(r) => (intro.el.value = r as HTMLElement)"
      class="about__intro"
      :class="{ 'is-enhanced': intro.enhanced.value, 'is-in': intro.visible.value }"
    >
      <figure class="about__photo reveal" style="--d: 0s">
        <img :src="asset('/images/lookbook/web/3.webp')" :alt="t('about.photoAlt')" width="1280" height="1600" />
      </figure>
      <div class="about__copy">
        <p class="about__eyebrow reveal" style="--d: 0.1s">{{ t('about.eyebrow') }}</p>
        <h1 class="about__title reveal" style="--d: 0.18s">{{ t('about.title') }}</h1>
        <p class="about__text reveal" style="--d: 0.26s">{{ t('about.p1') }}</p>
        <p class="about__text reveal" style="--d: 0.32s">{{ t('about.p2') }}</p>
        <p class="about__text reveal" style="--d: 0.38s">{{ t('about.p3') }}</p>
        <p class="about__tagline reveal" style="--d: 0.44s">{{ t('about.tagline') }}</p>
      </div>
    </section>

    <section
      :ref="(r) => (approach.el.value = r as HTMLElement)"
      class="about__approach"
      :class="{ 'is-enhanced': approach.enhanced.value, 'is-in': approach.visible.value }"
      aria-labelledby="about-approach"
    >
      <p class="about__eyebrow reveal" style="--d: 0s">{{ t('plan.eyebrow') }}</p>
      <h2 id="about-approach" class="about__h2 reveal" style="--d: 0.08s">{{ t('about.howTitle') }}</h2>
      <ol class="about__principles">
        <li v-for="(p, i) in PLAN_STEPS" :key="p.no" class="about__principle reveal" :style="{ '--d': `${0.16 + i * 0.1}s` }">
          <span class="about__no">{{ p.no }}</span>
          <h3 class="about__p-title">{{ t(`plan.${p.key}.title`) }}</h3>
          <p class="about__p-text">{{ t(`plan.${p.key}.text`) }}</p>
        </li>
      </ol>
      <div class="about__links reveal" style="--d: 0.5s">
        <NuxtLinkLocale to="/collections" class="about__link">{{ t('about.linkCollections') }} &rarr;</NuxtLinkLocale>
        <NuxtLinkLocale to="/lookbook" class="about__link">{{ t('about.linkLookbook') }} &rarr;</NuxtLinkLocale>
      </div>
    </section>

    <EnquirySection />
  </main>
</template>

<style scoped>
.about {
  background: #f3ece4;
  color: #171717;
}
.about__intro {
  max-width: 76rem;
  margin: 0 auto;
  padding: clamp(3rem, 10vh, 7rem) 1.25rem;
  display: grid;
  gap: clamp(2.5rem, 6vw, 6rem);
  align-items: center;
}
@media (min-width: 768px) {
  .about__intro {
    grid-template-columns: minmax(0, 5fr) minmax(0, 6fr);
  }
}
.about__photo {
  margin: 0;
  aspect-ratio: 4 / 5;
  overflow: hidden;
}
.about__photo img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.about__eyebrow {
  font-family: 'Agrandir Wide', ui-sans-serif, system-ui, sans-serif;
  font-weight: 300;
  font-size: 0.6875rem;
  letter-spacing: 0.22em;
  text-transform: uppercase;
  color: #6b1d1f;
}
.about__title {
  margin-top: 1rem;
  font-family: 'Regalia Monarch', ui-serif, Georgia, serif;
  font-weight: 400;
  font-size: clamp(2.5rem, 5.5vw, 4.5rem);
  line-height: 1.02;
}
.about__text {
  margin-top: 1.5rem;
  max-width: 32rem;
  font-size: 1rem;
  line-height: 1.8;
  color: #525252;
}

.about__tagline {
  margin-top: 2rem;
  font-family: 'Regalia Monarch', ui-serif, Georgia, serif;
  font-size: clamp(1.25rem, 2vw, 1.6rem);
  line-height: 1.3;
  color: #6b1d1f;
}

.about__approach {
  background: #fff;
  padding: clamp(4.5rem, 12vh, 8rem) 1.25rem;
  text-align: center;
}
.about__h2 {
  margin-top: 1rem;
  font-family: 'Regalia Monarch', ui-serif, Georgia, serif;
  font-weight: 400;
  font-size: clamp(2rem, 4.5vw, 3.5rem);
  line-height: 1.05;
}
.about__principles {
  max-width: 64rem;
  margin: clamp(2.5rem, 6vh, 4rem) auto 0;
  display: grid;
  gap: 2.5rem;
  text-align: left;
}
@media (min-width: 768px) {
  .about__principles {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
.about__principle {
  border-top: 1px solid #e7ded5;
  padding-top: 1.5rem;
}
.about__no {
  font-family: 'Regalia Monarch', ui-serif, Georgia, serif;
  font-size: 1.75rem;
  color: rgb(107 29 31 / 0.6);
}
.about__p-title {
  margin-top: 0.75rem;
  font-size: 0.75rem;
  font-weight: 500;
  letter-spacing: 0.15em;
  text-transform: uppercase;
}
.about__p-text {
  margin-top: 0.6rem;
  font-size: 0.9375rem;
  line-height: 1.7;
  color: #525252;
}
.about__links {
  margin-top: 3.5rem;
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 1rem 2.5rem;
}
.about__link {
  padding-bottom: 0.35rem;
  border-bottom: 1px solid currentColor;
  color: #6b1d1f;
  font-family: 'Agrandir Wide', ui-sans-serif, system-ui, sans-serif;
  font-weight: 300;
  font-size: 0.6875rem;
  letter-spacing: 0.22em;
  text-transform: uppercase;
}

/* Reveal on view */
.is-enhanced .reveal {
  opacity: 0;
  transform: translateY(1.5rem);
  transition:
    opacity 0.9s ease var(--d, 0s),
    transform 1.2s cubic-bezier(0.22, 1, 0.36, 1) var(--d, 0s);
}
.is-enhanced.is-in .reveal {
  opacity: 1;
  transform: none;
}
@media (prefers-reduced-motion: reduce) {
  .is-enhanced .reveal {
    opacity: 1;
    transform: none;
    transition: none;
  }
}
</style>
