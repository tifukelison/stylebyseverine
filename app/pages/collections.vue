<script setup lang="ts">
/** Collections: the dresses, grouped by occasion (data in utils/collections.ts, text in i18n/locales). */
usePageSeo('collections')
const { t } = useI18n()
</script>

<template>
  <main class="cols">
    <header class="cols__intro">
      <p class="cols__eyebrow">{{ t('collectionsPage.eyebrow') }}</p>
      <h1 class="cols__title">{{ t('collectionsPage.title') }}</h1>
      <p class="cols__text">{{ t('collectionsPage.text') }}</p>
      <nav class="cols__index" :aria-label="t('collectionsPage.eyebrow')">
        <a v-for="c in COLLECTIONS" :key="c.slug" :href="`#${c.slug}`">{{ t(`collections.${c.slug}.title`) }}</a>
      </nav>
    </header>

    <section
      v-for="(c, i) in COLLECTIONS"
      :id="c.slug"
      :key="c.slug"
      class="cols__item"
      :class="{ 'cols__item--flip': i % 2 === 1 }"
      :aria-labelledby="`col-${c.slug}`"
    >
      <div class="cols__copy">
        <span class="cols__no">{{ String(i + 1).padStart(2, '0') }}</span>
        <h2 :id="`col-${c.slug}`" class="cols__name">{{ t(`collections.${c.slug}.title`) }}</h2>
        <p class="cols__desc">{{ t(`collections.${c.slug}.description`) }}</p>
        <NuxtLinkLocale to="/enquire" class="cols__link">{{ t('collectionsPage.cta') }} &rarr;</NuxtLinkLocale>
      </div>
      <div class="cols__images" :class="`cols__images--${Math.min(c.photos.length, 3)}`">
        <img
          v-for="n in c.photos"
          :key="n"
          :src="photoSrc(n)"
          :alt="t(`photos.p${n}`)"
          loading="lazy"
          decoding="async"
        />
      </div>
    </section>

    <EnquirySection />
  </main>
</template>

<style scoped>
.cols {
  background: #fff;
  color: #171717;
}
.cols__intro {
  max-width: 48rem;
  margin: 0 auto;
  padding: clamp(3.5rem, 10vh, 7rem) 1.25rem clamp(2rem, 6vh, 4rem);
  text-align: center;
}
.cols__eyebrow {
  font-family: 'Agrandir Wide', ui-sans-serif, system-ui, sans-serif;
  font-weight: 300;
  font-size: 0.6875rem;
  letter-spacing: 0.22em;
  text-transform: uppercase;
  color: #6b1d1f;
}
.cols__title {
  margin-top: 1rem;
  font-family: 'Regalia Monarch', ui-serif, Georgia, serif;
  font-weight: 400;
  font-size: clamp(2.5rem, 6vw, 4.75rem);
  line-height: 1.02;
}
.cols__text {
  margin: 1.5rem auto 0;
  max-width: 34rem;
  font-size: 1rem;
  line-height: 1.75;
  color: #525252;
}
.cols__index {
  margin-top: 2.5rem;
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.75rem 2rem;
  font-family: 'Agrandir Wide', ui-sans-serif, system-ui, sans-serif;
  font-weight: 300;
  font-size: 0.6875rem;
  letter-spacing: 0.2em;
  text-transform: uppercase;
}
.cols__index a {
  padding-bottom: 0.3rem;
  border-bottom: 1px solid transparent;
  transition: border-color 0.3s ease;
}
.cols__index a:hover,
.cols__index a:focus-visible {
  border-color: currentColor;
}

.cols__item {
  max-width: 80rem;
  margin: 0 auto;
  padding: clamp(3rem, 9vh, 6rem) 1.25rem;
  display: grid;
  gap: clamp(2rem, 5vw, 5rem);
  align-items: center;
  border-top: 1px solid #efe8e1;
  scroll-margin-top: 8rem; /* clear the sticky header when jumping to #slug */
}
@media (min-width: 900px) {
  .cols__item {
    grid-template-columns: minmax(16rem, 2fr) minmax(0, 3fr);
  }
  .cols__item--flip .cols__copy {
    order: 2;
  }
}
.cols__no {
  font-family: 'Regalia Monarch', ui-serif, Georgia, serif;
  font-size: 2rem;
  color: rgb(107 29 31 / 0.55);
}
.cols__name {
  margin-top: 0.5rem;
  font-family: 'Regalia Monarch', ui-serif, Georgia, serif;
  font-weight: 400;
  font-size: clamp(2rem, 3.8vw, 3.25rem);
  line-height: 1.05;
}
.cols__desc {
  margin-top: 1.25rem;
  max-width: 28rem;
  font-size: 0.9375rem;
  line-height: 1.75;
  color: #525252;
}
.cols__link {
  display: inline-block;
  margin-top: 2rem;
  padding-bottom: 0.35rem;
  border-bottom: 1px solid currentColor;
  color: #6b1d1f;
  font-family: 'Agrandir Wide', ui-sans-serif, system-ui, sans-serif;
  font-weight: 300;
  font-size: 0.6875rem;
  letter-spacing: 0.22em;
  text-transform: uppercase;
}

.cols__images {
  display: grid;
  gap: 1rem;
}
.cols__images img {
  width: 100%;
  aspect-ratio: 4 / 5;
  object-fit: cover;
  background: #f3ece4;
}
.cols__images--1 {
  max-width: 28rem;
}
.cols__images--2 {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}
.cols__images--2 img:nth-child(2) {
  margin-top: 3rem;
}
.cols__images--3 {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}
.cols__images--3 img:nth-child(2) {
  margin-top: 2.5rem;
}
</style>
