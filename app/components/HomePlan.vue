<script setup lang="ts">
/** Home → Plan. The three steps to her dress (shared with the About page via utils/plan.ts). */
const { el, enhanced, visible } = useReveal()
const { t } = useI18n()
</script>

<template>
  <section
    ref="el"
    class="h-plan"
    :class="{ 'is-enhanced': enhanced, 'is-in': visible }"
    aria-labelledby="h-plan-title"
  >
    <p class="h-plan__eyebrow reveal" style="--d: 0s">{{ t('plan.eyebrow') }}</p>
    <h2 id="h-plan-title" class="h-plan__title reveal" style="--d: 0.08s">{{ t('plan.title') }}</h2>

    <ol class="h-plan__steps">
      <li
        v-for="(s, i) in PLAN_STEPS"
        :key="s.no"
        class="h-plan__step reveal"
        :style="{ '--d': `${0.16 + i * 0.1}s` }"
      >
        <span class="h-plan__no">{{ s.no }}</span>
        <h3 class="h-plan__s-title">{{ t(`plan.${s.key}.title`) }}</h3>
        <p class="h-plan__s-text">{{ t(`plan.${s.key}.text`) }}</p>
      </li>
    </ol>
  </section>
</template>

<style scoped>
.h-plan {
  position: relative;
  z-index: 1; /* above the pinned hero (otherwise the hero paints over this section) */
  background: #fff;
  color: #171717;
  padding: clamp(4.5rem, 12vh, 8rem) 1.25rem;
  text-align: center;
}
.h-plan__eyebrow {
  font-family: 'Agrandir Wide', ui-sans-serif, system-ui, sans-serif;
  font-weight: 300;
  font-size: 0.6875rem;
  letter-spacing: 0.22em;
  text-transform: uppercase;
  color: #6b1d1f;
}
.h-plan__title {
  margin-top: 1rem;
  font-family: 'Regalia Monarch', ui-serif, Georgia, serif;
  font-weight: 400;
  font-size: clamp(2rem, 4.5vw, 3.5rem);
  line-height: 1.05;
}
.h-plan__steps {
  max-width: 64rem;
  margin: clamp(2.5rem, 6vh, 4rem) auto 0;
  display: grid;
  gap: 2.5rem;
  text-align: left;
}
@media (min-width: 768px) {
  .h-plan__steps {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
.h-plan__step {
  border-top: 1px solid #e7ded5;
  padding-top: 1.5rem;
}
.h-plan__no {
  font-family: 'Regalia Monarch', ui-serif, Georgia, serif;
  font-size: 1.75rem;
  color: rgb(107 29 31 / 0.6);
}
.h-plan__s-title {
  margin-top: 0.75rem;
  font-size: 0.75rem;
  font-weight: 500;
  letter-spacing: 0.15em;
  text-transform: uppercase;
}
.h-plan__s-text {
  margin-top: 0.6rem;
  font-size: 0.9375rem;
  line-height: 1.7;
  color: #525252;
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
