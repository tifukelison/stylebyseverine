<script setup lang="ts">
/** Home → Collections. Deep burgundy band: heading on the left, three tall tiles. */
const { el, enhanced, visible } = useReveal()
const { t } = useI18n()
const featured = COLLECTIONS.slice(0, 3)
</script>

<template>
  <section
    ref="el"
    class="h-col"
    :class="{ 'is-enhanced': enhanced, 'is-in': visible }"
    aria-labelledby="h-col-title"
  >
    <div class="h-col__inner">
      <div class="h-col__head">
        <p class="h-col__eyebrow reveal" style="--d: 0s">{{ t('homeCollections.eyebrow') }}</p>
        <h2 id="h-col-title" class="h-col__title reveal" style="--d: 0.08s">
          {{ t('homeCollections.title') }}
        </h2>
        <p class="h-col__text reveal" style="--d: 0.16s">
          {{ t('homeCollections.text') }}
        </p>
        <NuxtLinkLocale to="/collections" class="h-col__cta reveal" style="--d: 0.24s">
          {{ t('homeCollections.cta') }} <span aria-hidden="true">&rarr;</span>
        </NuxtLinkLocale>
      </div>

      <ul class="h-col__tiles">
        <li
          v-for="(c, i) in featured"
          :key="c.slug"
          class="h-col__tile reveal"
          :style="{ '--d': `${0.2 + i * 0.12}s` }"
        >
          <NuxtLinkLocale :to="`/collections#${c.slug}`" class="h-col__link">
            <span class="h-col__img">
              <img :src="photoSrc(c.photos[0]!)" :alt="t(`photos.p${c.photos[0]}`)" loading="lazy" decoding="async" />
            </span>
            <span class="h-col__name">{{ t(`collections.${c.slug}.title`) }}</span>
            <span class="h-col__summary">{{ t(`collections.${c.slug}.summary`) }}</span>
          </NuxtLinkLocale>
        </li>
      </ul>
    </div>
  </section>
</template>

<style scoped>
.h-col {
  position: relative;
  z-index: 1;
  background: #2a0708;
  color: #f6ede4;
  padding: clamp(5rem, 14vh, 9rem) 1.25rem;
}
.h-col__inner {
  max-width: 84rem;
  margin: 0 auto;
  display: grid;
  gap: clamp(2.5rem, 5vw, 5rem);
  align-items: end;
}
@media (min-width: 1024px) {
  .h-col__inner {
    grid-template-columns: minmax(16rem, 22rem) 1fr;
  }
}

.h-col__eyebrow {
  font-family: 'Agrandir Wide', ui-sans-serif, system-ui, sans-serif;
  font-weight: 300;
  font-size: 0.6875rem;
  letter-spacing: 0.22em;
  text-transform: uppercase;
  opacity: 0.75;
}
.h-col__title {
  margin-top: 1rem;
  font-family: 'Regalia Monarch', ui-serif, Georgia, serif;
  font-weight: 400;
  font-size: clamp(2.25rem, 4.5vw, 3.75rem);
  line-height: 1.05;
}
.h-col__text {
  margin-top: 1.25rem;
  font-size: 0.9375rem;
  line-height: 1.7;
  color: rgb(246 237 228 / 0.72);
}
.h-col__cta {
  display: inline-flex;
  align-items: center;
  gap: 0.75rem;
  margin-top: 2rem;
  padding: 0.95rem 1.5rem;
  border: 1px solid rgb(246 237 228 / 0.6);
  font-family: 'Agrandir Wide', ui-sans-serif, system-ui, sans-serif;
  font-weight: 300;
  font-size: 0.6875rem;
  letter-spacing: 0.22em;
  text-transform: uppercase;
  transition: background-color 0.3s ease, color 0.3s ease;
}
.h-col__cta:hover,
.h-col__cta:focus-visible {
  background: #f6ede4;
  color: #2a0708;
}

.h-col__tiles {
  display: grid;
  gap: 1.25rem;
  grid-template-columns: minmax(0, 1fr);
}
@media (min-width: 640px) {
  .h-col__tiles {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  /* staggered heights: an editorial rhythm rather than a uniform grid */
  .h-col__tile:nth-child(2) {
    margin-top: 3rem;
  }
}

.h-col__link {
  display: block;
}
.h-col__img {
  display: block;
  aspect-ratio: 3 / 4;
  overflow: hidden;
  background: #3a0c0e;
}
.h-col__img img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: scale 1.4s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.6s ease;
  opacity: 0.92;
}
.h-col__link:hover .h-col__img img,
.h-col__link:focus-visible .h-col__img img {
  scale: 1.05;
  opacity: 1;
}
.h-col__name {
  display: block;
  margin-top: 1rem;
  font-family: 'Regalia Monarch', ui-serif, Georgia, serif;
  font-size: 1.5rem;
  line-height: 1.1;
}
.h-col__summary {
  display: block;
  margin-top: 0.35rem;
  font-size: 0.875rem;
  color: rgb(246 237 228 / 0.65);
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
