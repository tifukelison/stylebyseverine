<script setup lang="ts">
/** Home → About. Portrait on the left, introduction on the right. */
const { el, enhanced, visible } = useReveal()
const { t } = useI18n()
</script>

<template>
  <section
    ref="el"
    class="h-about"
    :class="{ 'is-enhanced': enhanced, 'is-in': visible }"
    aria-labelledby="h-about-title"
  >
    <div class="h-about__inner">
      <figure class="h-about__photo reveal" style="--d: 0s">
        <img
          :src="asset('/images/lookbook/web/4.webp')"
          :alt="t('homeAbout.photoAlt')"
          width="1280"
          height="1600"
          loading="lazy"
          decoding="async"
        />
      </figure>

      <div class="h-about__copy">
        <p class="h-about__eyebrow reveal" style="--d: 0.1s">{{ t('homeAbout.eyebrow') }}</p>
        <h2 id="h-about-title" class="h-about__title reveal" style="--d: 0.18s">
          {{ t('homeAbout.title') }}
        </h2>
        <p class="h-about__text reveal" style="--d: 0.26s">
          {{ t('homeAbout.text') }}
        </p>
        <NuxtLinkLocale to="/about" class="h-about__cta reveal" style="--d: 0.34s">
          {{ t('homeAbout.cta') }} <span aria-hidden="true">&rarr;</span>
        </NuxtLinkLocale>
      </div>
    </div>
  </section>
</template>

<style scoped>
.h-about {
  position: relative;
  z-index: 1; /* above the pinned hero */
  background: #f3ece4;
  color: #171717;
  padding: clamp(5rem, 14vh, 9rem) 1.25rem;
}
.h-about__inner {
  max-width: 72rem;
  margin: 0 auto;
  display: grid;
  gap: clamp(2.5rem, 6vw, 6rem);
  align-items: center;
}
@media (min-width: 768px) {
  .h-about__inner {
    grid-template-columns: minmax(0, 5fr) minmax(0, 6fr);
  }
}

.h-about__photo {
  margin: 0;
  aspect-ratio: 4 / 5;
  overflow: hidden;
  max-width: 30rem;
}
.h-about__photo img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: scale 1.6s cubic-bezier(0.22, 1, 0.36, 1);
}
.h-about__photo:hover img {
  scale: 1.03;
}

.h-about__eyebrow {
  font-family: 'Agrandir Wide', ui-sans-serif, system-ui, sans-serif;
  font-weight: 300;
  font-size: 0.6875rem;
  letter-spacing: 0.22em;
  text-transform: uppercase;
  color: #6b1d1f;
}
.h-about__title {
  margin-top: 1rem;
  font-family: 'Regalia Monarch', ui-serif, Georgia, serif;
  font-weight: 400;
  font-size: clamp(2.5rem, 5.5vw, 4.5rem);
  line-height: 1;
}
.h-about__text {
  margin-top: 1.5rem;
  max-width: 30rem;
  font-size: 1rem;
  line-height: 1.75;
  color: #525252;
}
.h-about__cta {
  display: inline-flex;
  align-items: center;
  gap: 0.75rem;
  margin-top: 2.25rem;
  padding-bottom: 0.4rem;
  border-bottom: 1px solid currentColor;
  color: #6b1d1f;
  font-family: 'Agrandir Wide', ui-sans-serif, system-ui, sans-serif;
  font-weight: 300;
  font-size: 0.6875rem;
  letter-spacing: 0.22em;
  text-transform: uppercase;
  transition: gap 0.3s ease, opacity 0.3s ease;
}
.h-about__cta:hover,
.h-about__cta:focus-visible {
  gap: 1.1rem;
}

/* Reveal on view */
.is-enhanced .reveal {
  opacity: 0;
  transform: translateY(1.75rem);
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
