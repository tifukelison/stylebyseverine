<script setup lang="ts">
/**
 * "Make an enquiry today" call to action, after the work section.
 * Copy fades and rises in when it scrolls into view.
 */
const { t } = useI18n()
const content = ref<HTMLElement | null>(null)
const enhanced = ref(false)
const visible = ref(false)
let io: IntersectionObserver | null = null

onMounted(() => {
  enhanced.value = true
  io = new IntersectionObserver(
    ([entry]) => {
      if (entry?.isIntersecting) {
        visible.value = true
        io?.disconnect()
      }
    },
    { rootMargin: '0px 0px -15% 0px', threshold: 0.2 },
  )
  if (content.value) io.observe(content.value)
})

onBeforeUnmount(() => io?.disconnect())
</script>

<template>
  <section class="enquiry" :class="{ 'enquiry--enhanced': enhanced, 'is-in': visible }" aria-labelledby="enquiry-title">
    <div ref="content" class="enquiry__inner">
      <p class="enquiry__eyebrow">{{ t('enquiry.eyebrow') }}</p>
      <h2 id="enquiry-title" class="enquiry__title">{{ t('enquiry.title') }}</h2>
      <p class="enquiry__copy">
        {{ t('enquiry.copy') }}
      </p>
      <NuxtLinkLocale to="/enquire" class="enquiry__cta">
        {{ t('enquiry.cta') }} <span aria-hidden="true">&rarr;</span>
      </NuxtLinkLocale>
    </div>
  </section>
</template>

<style scoped>
.enquiry {
  position: relative;
  z-index: 1; /* above the pinned hero */
  background: #1c0305;
  color: #f6ede4;
  padding: clamp(6rem, 16vh, 10rem) 1.25rem;
  text-align: center;
}

.enquiry__inner {
  max-width: 40rem;
  margin: 0 auto;
}

/* Fade + rise in (only once JS is running). */
.enquiry--enhanced .enquiry__inner > * {
  opacity: 0;
  transform: translateY(2rem);
  transition:
    opacity 0.9s ease,
    transform 1.1s cubic-bezier(0.22, 0.7, 0.2, 1);
}
.enquiry--enhanced.is-in .enquiry__inner > * {
  opacity: 1;
  transform: none;
}
.enquiry--enhanced.is-in .enquiry__inner > :nth-child(2) { transition-delay: 0.1s; }
.enquiry--enhanced.is-in .enquiry__inner > :nth-child(3) { transition-delay: 0.2s; }
.enquiry--enhanced.is-in .enquiry__inner > :nth-child(4) { transition-delay: 0.3s; }

.enquiry__eyebrow {
  font-family: 'Agrandir Wide', ui-sans-serif, system-ui, sans-serif;
  font-weight: 300;
  font-size: 0.6875rem;
  letter-spacing: 0.22em;
  text-transform: uppercase;
  opacity: 0.75;
}
.enquiry__title {
  margin-top: 1rem;
  font-family: 'Regalia Monarch', ui-serif, Georgia, serif;
  font-weight: 400;
  font-size: clamp(2.25rem, 5vw, 4rem);
  line-height: 1.05;
}
.enquiry__copy {
  margin: 1.5rem auto 0;
  max-width: 32rem;
  font-size: 0.9375rem;
  line-height: 1.7;
  color: rgb(246 237 228 / 0.75);
}
.enquiry__cta {
  display: inline-flex;
  align-items: center;
  gap: 0.75rem;
  margin-top: 2.5rem;
  padding: 0.95rem 1.75rem;
  border: 1px solid rgb(246 237 228 / 0.7);
  font-family: 'Agrandir Wide', ui-sans-serif, system-ui, sans-serif;
  font-weight: 300;
  font-size: 0.6875rem;
  letter-spacing: 0.22em;
  text-transform: uppercase;
  transition: background-color 0.3s ease, color 0.3s ease, border-color 0.3s ease;
}
.enquiry__cta:hover,
.enquiry__cta:focus-visible {
  background: #f6ede4;
  border-color: #f6ede4;
  color: #1c0305;
}
.enquiry__cta:focus-visible {
  outline: 2px solid #f6ede4;
  outline-offset: 3px;
}

@media (prefers-reduced-motion: reduce) {
  .enquiry--enhanced .enquiry__inner > * {
    opacity: 1;
    transform: none;
    transition: none;
  }
}
</style>
