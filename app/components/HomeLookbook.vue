<script setup lang="ts">
/** Home → Lookbook. Three cut-out looks standing in a row under a centred title. */
const { el, enhanced, visible } = useReveal()

const { t } = useI18n()
const looks = computed(() =>
  [1, 5, 7].map((n) => ({ src: asset(`/images/lookbooks/web/model_${n}.webp`), alt: t(`homeLookbook.alt${n}`) })),
)

/* Phones: the row is a swipeable strip; start on the middle (lead) look. */
const row = ref<HTMLElement | null>(null)
onMounted(() => {
  const r = row.value
  const lead = r?.children[1] as HTMLElement | undefined
  if (!r || !lead || r.scrollWidth <= r.clientWidth) return
  r.scrollLeft = lead.offsetLeft + lead.offsetWidth / 2 - r.clientWidth / 2
})
</script>

<template>
  <section
    ref="el"
    class="h-look"
    :class="{ 'is-enhanced': enhanced, 'is-in': visible }"
    aria-labelledby="h-look-title"
  >
    <div class="h-look__head">
      <p class="h-look__eyebrow reveal" style="--d: 0s">{{ t('homeLookbook.eyebrow') }}</p>
      <h2 id="h-look-title" class="h-look__title reveal" style="--d: 0.08s">
        {{ t('homeLookbook.title') }}
      </h2>
      <p class="h-look__text reveal" style="--d: 0.16s">
        {{ t('homeLookbook.text') }}
      </p>
      <p class="ai-note">
        <span class="ai-note__spark" aria-hidden="true">✦</span>
        {{ t('aiNote') }}
      </p>
    </div>

    <div ref="row" class="h-look__row">
      <NuxtLinkLocale
        v-for="(l, i) in looks"
        :key="l.src"
        to="/lookbook"
        class="h-look__item"
        :class="{ 'h-look__item--lead': i === 1 }"
      >
        <img
          :src="l.src"
          :alt="l.alt"
          class="h-look__model reveal"
          :style="{ '--d': `${0.2 + i * 0.12}s` }"
          width="1040"
          height="1300"
          loading="lazy"
          decoding="async"
        />
      </NuxtLinkLocale>
    </div>

    <div class="h-look__foot reveal" style="--d: 0.5s">
      <NuxtLinkLocale to="/lookbook" class="h-look__cta">
        {{ t('homeLookbook.cta') }} <span aria-hidden="true">&rarr;</span>
      </NuxtLinkLocale>
    </div>
  </section>
</template>

<style scoped>
.h-look {
  position: relative;
  z-index: 1;
  background: #fff;
  color: #171717;
  padding: clamp(5rem, 14vh, 9rem) 1.25rem clamp(4rem, 10vh, 6rem);
  text-align: center;
  overflow: hidden;
}
.h-look__head {
  max-width: 40rem;
  margin: 0 auto;
}
.h-look__eyebrow {
  font-family: 'Agrandir Wide', ui-sans-serif, system-ui, sans-serif;
  font-weight: 300;
  font-size: 0.6875rem;
  letter-spacing: 0.22em;
  text-transform: uppercase;
  color: #6b1d1f;
}
.h-look__title {
  margin-top: 1rem;
  font-family: 'Regalia Monarch', ui-serif, Georgia, serif;
  font-weight: 400;
  font-size: clamp(2.25rem, 5vw, 4rem);
  line-height: 1.05;
}
.h-look__text {
  margin-top: 1.25rem;
  font-size: 1rem;
  line-height: 1.7;
  color: #525252;
}

/* AI-model note: a soft left-to-right wipe in (when the section comes into
 * view), with a slowly twinkling spark. */
.ai-note {
  margin-top: 0.9rem;
  display: inline-flex;
  align-items: baseline;
  gap: 0.45rem;
  font-size: 0.8125rem;
  line-height: 1.5;
  color: #8a8480;
}
.ai-note__spark {
  flex: none;
  font-size: 0.625rem;
  color: #6b1d1f;
}
.is-enhanced .ai-note {
  -webkit-mask-image: linear-gradient(90deg, #000 40%, transparent 60%);
  mask-image: linear-gradient(90deg, #000 40%, transparent 60%);
  -webkit-mask-size: 250% 100%;
  mask-size: 250% 100%;
  -webkit-mask-position: 100% 0;
  mask-position: 100% 0;
}
.is-enhanced.is-in .ai-note {
  animation: aiNoteIn 1.8s cubic-bezier(0.22, 1, 0.36, 1) 0.45s forwards;
}
.is-enhanced.is-in .ai-note__spark {
  animation: aiSpark 3.6s ease-in-out 2.3s infinite;
}
@keyframes aiNoteIn {
  to {
    -webkit-mask-position: 0 0;
    mask-position: 0 0;
  }
}
@keyframes aiSpark {
  0%,
  100% {
    opacity: 1;
    transform: scale(1) rotate(0deg);
  }
  50% {
    opacity: 0.35;
    transform: scale(0.75) rotate(45deg);
  }
}
@media (prefers-reduced-motion: reduce) {
  .is-enhanced .ai-note {
    -webkit-mask-image: none;
    mask-image: none;
  }
  .is-enhanced.is-in .ai-note,
  .is-enhanced.is-in .ai-note__spark {
    animation: none;
  }
}

/* The looks stand on a shared baseline; the middle one leads. */
.h-look__row {
  display: flex;
  justify-content: center;
  align-items: flex-end;
  gap: clamp(0rem, 2vw, 2rem);
  margin: clamp(2.5rem, 6vh, 4rem) auto 0;
  max-width: 64rem;
  height: clamp(20rem, 62vh, 40rem);
}
.h-look__item {
  height: 82%;
  display: flex;
  align-items: flex-end;
}
.h-look__item--lead {
  height: 100%;
}
.h-look__model {
  height: 100%;
  width: auto;
  object-fit: contain;
  transition:
    opacity 0.9s ease var(--d, 0s),
    transform 1.3s cubic-bezier(0.22, 1, 0.36, 1) var(--d, 0s),
    translate 0.6s cubic-bezier(0.22, 1, 0.36, 1);
}
.h-look__row:hover .h-look__model {
  translate: 0 -0.5rem;
}

.h-look__foot {
  margin-top: 2.5rem;
}
.h-look__cta {
  display: inline-flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.95rem 1.75rem;
  border: 1px solid #171717;
  font-family: 'Agrandir Wide', ui-sans-serif, system-ui, sans-serif;
  font-weight: 300;
  font-size: 0.6875rem;
  letter-spacing: 0.22em;
  text-transform: uppercase;
  transition: background-color 0.3s ease, color 0.3s ease;
}
.h-look__cta:hover,
.h-look__cta:focus-visible {
  background: #171717;
  color: #fff;
}

/* Phones: swipe left / right through the looks, one centred at a time. */
@media (max-width: 639px) {
  .h-look__row {
    justify-content: flex-start;
    align-items: stretch;
    gap: 0.5rem;
    height: 26rem;
    margin-inline: -1.25rem; /* bleed to the screen edges */
    padding-inline: 17vw;
    overflow-x: auto;
    overscroll-behavior-x: contain;
    scroll-snap-type: x mandatory;
    scrollbar-width: none;
    -webkit-overflow-scrolling: touch;
  }
  .h-look__row::-webkit-scrollbar {
    display: none;
  }
  .h-look__item,
  .h-look__item--lead {
    flex: none;
    width: 66vw;
    height: 100%;
    justify-content: center;
    scroll-snap-align: center;
  }
  .h-look__model {
    width: 100%;
    height: 100%;
    object-position: 50% 100%;
  }
  .h-look__row:hover .h-look__model {
    translate: none;
  }
}

/* Reveal on view */
.is-enhanced .reveal {
  opacity: 0;
  transform: translateY(1.75rem);
  transition:
    opacity 0.9s ease var(--d, 0s),
    transform 1.2s cubic-bezier(0.22, 1, 0.36, 1) var(--d, 0s);
}
.is-enhanced .h-look__model.reveal {
  transform: translateY(3rem);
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
