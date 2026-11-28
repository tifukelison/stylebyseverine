<script setup lang="ts">
/** Home → Socials (Instagram + TikTok). Handle on the left, a square grid of recent looks on the right. */
const { el, enhanced, visible } = useReveal()

const INSTAGRAM_URL = 'https://www.instagram.com/stylebyseverine/'
const TIKTOK_URL = 'https://www.tiktok.com/@stylebyseverine'
const { t } = useI18n()
const tiles = computed(() => [3, 5, 2, 6].map((n) => ({ src: photoSrc(n), alt: t(`photos.p${n}`) })))
</script>

<template>
  <section
    ref="el"
    class="h-ig"
    :class="{ 'is-enhanced': enhanced, 'is-in': visible }"
    aria-labelledby="h-ig-title"
  >
    <div class="h-ig__inner">
      <div class="h-ig__head">
        <p class="h-ig__eyebrow reveal" style="--d: 0s">{{ t('social.eyebrow') }}</p>
        <h2 id="h-ig-title" class="h-ig__title reveal" style="--d: 0.08s">@stylebyseverine</h2>
        <p class="h-ig__text reveal" style="--d: 0.16s">
          {{ t('social.text') }}
        </p>
        <div class="h-ig__ctas reveal" style="--d: 0.24s">
          <a :href="INSTAGRAM_URL" target="_blank" rel="noopener" class="h-ig__cta">
            {{ t('social.instagram') }} <span aria-hidden="true">&nearr;</span>
          </a>
          <a :href="TIKTOK_URL" target="_blank" rel="noopener" class="h-ig__cta">
            {{ t('social.tiktok') }} <span aria-hidden="true">&nearr;</span>
          </a>
        </div>
      </div>

      <a :href="INSTAGRAM_URL" target="_blank" rel="noopener" class="h-ig__grid" :aria-label="t('social.gridAria')">
        <span
          v-for="(t, i) in tiles"
          :key="t.src"
          class="h-ig__tile reveal"
          :style="{ '--d': `${0.15 + i * 0.08}s` }"
        >
          <img :src="t.src" :alt="t.alt" loading="lazy" decoding="async" />
        </span>
      </a>
    </div>
  </section>
</template>

<style scoped>
.h-ig {
  position: relative;
  z-index: 1;
  background: #f6f2ec;
  color: #171717;
  padding: clamp(5rem, 14vh, 8rem) 1.25rem;
}
.h-ig__inner {
  max-width: 72rem;
  margin: 0 auto;
  display: grid;
  gap: clamp(2.5rem, 5vw, 5rem);
  align-items: center;
}
@media (min-width: 900px) {
  .h-ig__inner {
    grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
  }
}

.h-ig__eyebrow {
  font-family: 'Agrandir Wide', ui-sans-serif, system-ui, sans-serif;
  font-weight: 300;
  font-size: 0.6875rem;
  letter-spacing: 0.22em;
  text-transform: uppercase;
  color: #6b1d1f;
}
.h-ig__title {
  margin-top: 1rem;
  font-family: 'Regalia Monarch', ui-serif, Georgia, serif;
  font-weight: 400;
  font-size: clamp(2rem, 4vw, 3.25rem);
  line-height: 1.05;
  overflow-wrap: anywhere;
}
.h-ig__text {
  margin-top: 1.25rem;
  max-width: 24rem;
  font-size: 0.9375rem;
  line-height: 1.7;
  color: #525252;
}
.h-ig__ctas {
  display: flex;
  flex-wrap: wrap;
  gap: 1rem 2rem;
  margin-top: 2rem;
}
.h-ig__cta {
  display: inline-flex;
  align-items: center;
  gap: 0.6rem;
  padding-bottom: 0.4rem;
  border-bottom: 1px solid currentColor;
  color: #6b1d1f;
  font-family: 'Agrandir Wide', ui-sans-serif, system-ui, sans-serif;
  font-weight: 300;
  font-size: 0.6875rem;
  letter-spacing: 0.22em;
  text-transform: uppercase;
}

.h-ig__grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.75rem;
}
@media (min-width: 640px) {
  .h-ig__grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}
.h-ig__tile {
  display: block;
  aspect-ratio: 1;
  overflow: hidden;
  background: #ece5db;
}
.h-ig__tile img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: 50% 25%;
  transition: scale 1.2s cubic-bezier(0.22, 1, 0.36, 1);
}
.h-ig__grid:hover .h-ig__tile img {
  scale: 1.04;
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
