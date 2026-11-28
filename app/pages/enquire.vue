<script setup lang="ts">
/**
 * Make an enquiry, two ways:
 *  - "Send my enquiry" posts the form to /api/enquire, which emails it to the
 *    inbox (server/api/enquire.post.ts). The visitor stays on the site.
 *  - "Send via WhatsApp" opens a WhatsApp chat with the same details already
 *    typed out, ready to send.
 */
usePageSeo('enquire')
const { t, locale } = useI18n()

const SERVICES = ['bridal', 'bridesmaids', 'guest', 'birthday', 'gala', 'night', 'other'] as const
const services = computed(() => SERVICES.map((k) => t(`enquire.services.${k}`)))

const form = reactive({ name: '', email: '', phone: '', service: '', date: '', message: '', website: '' })
const formEl = ref<HTMLFormElement | null>(null)
const sent = ref(false)
const sending = ref(false)
const error = ref(false)

async function submit() {
  if (sending.value) return
  sending.value = true
  error.value = false
  try {
    await $fetch('/api/enquire', { method: 'POST', body: { ...form } })
    sent.value = true
  } catch {
    error.value = true
  } finally {
    sending.value = false
  }
}

/** "12 December 2026" / "12 décembre 2026" (the input gives YYYY-MM-DD). */
function prettyDate(iso: string) {
  const [y, m, d] = iso.split('-').map(Number)
  if (!y || !m || !d) return iso
  return new Intl.DateTimeFormat(locale.value === 'fr' ? 'fr-FR' : 'en-GB', { dateStyle: 'long' }).format(
    new Date(Date.UTC(y, m - 1, d)),
  )
}

/** Check the form (same rules as the email), then open WhatsApp with it typed out. */
function sendWhatsApp() {
  if (formEl.value && !formEl.value.reportValidity()) return
  const lines = [
    t('enquire.wa.greeting'),
    '',
    `*${t('enquire.name')}:* ${form.name.trim()}`,
    `*${t('enquire.email')}:* ${form.email.trim()}`,
    ...(form.phone.trim() ? [`*${t('enquire.phone')}:* ${form.phone.trim()}`] : []),
    `*${t('enquire.wa.occasion')}:* ${form.service}`,
    `*${t('enquire.date')}:* ${prettyDate(form.date)}`,
    '',
    `*${t('enquire.wa.moment')}:*`,
    form.message.trim(),
  ]
  window.open(whatsappWithText(lines.join('\n')), '_blank', 'noopener')
}
</script>

<template>
  <main class="enquire">
    <div class="enquire__inner">
      <p class="enquire__eyebrow">{{ t('enquire.eyebrow') }}</p>
      <h1 class="enquire__title">{{ t('enquire.title') }}</h1>
      <p class="enquire__intro">{{ t('enquire.intro') }}</p>

      <div v-if="sent" class="enquire__thanks" role="status">
        <h2>{{ t('enquire.thanksTitle', { name: form.name.split(' ')[0] || t('enquire.thanksFallback') }) }}</h2>
        <p>{{ t('enquire.thanksText', { email: form.email }) }}</p>
        <NuxtLinkLocale to="/" class="enquire__button enquire__button--ghost">{{ t('enquire.back') }}</NuxtLinkLocale>
      </div>

      <form v-else ref="formEl" class="enquire__form" @submit.prevent="submit">
        <!-- Honeypot for spam bots: hidden from people and screen readers. -->
        <input v-model="form.website" class="enquire__hp" type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true" />
        <label class="enquire__field">
          <span>{{ t('enquire.name') }}</span>
          <input v-model="form.name" type="text" name="name" autocomplete="name" required />
        </label>
        <label class="enquire__field">
          <span>{{ t('enquire.email') }}</span>
          <input v-model="form.email" type="email" name="email" autocomplete="email" required />
        </label>
        <label class="enquire__field">
          <span>{{ t('enquire.phone') }} <em>{{ t('enquire.optional') }}</em></span>
          <input v-model="form.phone" type="tel" name="phone" autocomplete="tel" />
        </label>
        <label class="enquire__field">
          <span>{{ t('enquire.occasion') }}</span>
          <select v-model="form.service" name="service" required>
            <option value="" disabled>{{ t('enquire.occasionPlaceholder') }}</option>
            <option v-for="s in services" :key="s" :value="s">{{ s }}</option>
          </select>
        </label>
        <label class="enquire__field">
          <span>{{ t('enquire.date') }}</span>
          <input v-model="form.date" type="date" name="date" required />
        </label>
        <label class="enquire__field enquire__field--full">
          <span>{{ t('enquire.message') }}</span>
          <textarea v-model="form.message" name="message" rows="5" :placeholder="t('enquire.messagePlaceholder')" required />
        </label>
        <div class="enquire__actions">
          <button type="submit" class="enquire__button" :disabled="sending">
            {{ sending ? t('enquire.sending') : t('enquire.submit') }} <span aria-hidden="true">&rarr;</span>
          </button>
          <span class="enquire__or">{{ t('enquire.or') }}</span>
          <button type="button" class="enquire__button enquire__button--wa" @click="sendWhatsApp">
            <svg viewBox="0 0 24 24" aria-hidden="true" class="enquire__wa-icon">
              <path
                fill="currentColor"
                d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.4.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3Z"
              />
            </svg>
            {{ t('enquire.whatsapp') }}
          </button>
          <p v-if="error" class="enquire__error" role="alert">{{ t('enquire.error') }}</p>
        </div>
      </form>
    </div>
  </main>
</template>

<style scoped>
.enquire {
  background: #fff;
  color: #171717;
  padding: clamp(4rem, 10vh, 7rem) 1.25rem 6rem;
}
.enquire__inner {
  max-width: 44rem;
  margin: 0 auto;
}

.enquire__eyebrow {
  font-family: 'Agrandir Wide', ui-sans-serif, system-ui, sans-serif;
  font-weight: 300;
  font-size: 0.6875rem;
  letter-spacing: 0.22em;
  text-transform: uppercase;
  color: #6b1d1f;
}
.enquire__title {
  margin-top: 1rem;
  font-family: 'Regalia Monarch', ui-serif, Georgia, serif;
  font-weight: 400;
  font-size: clamp(2.25rem, 5vw, 3.5rem);
  line-height: 1.05;
}
.enquire__intro {
  margin-top: 1.25rem;
  max-width: 32rem;
  font-size: 0.9375rem;
  line-height: 1.7;
  color: #525252;
}

.enquire__form {
  display: grid;
  gap: 1.5rem 1.5rem;
  margin-top: 3rem;
}
@media (min-width: 640px) {
  .enquire__form {
    grid-template-columns: 1fr 1fr;
  }
  .enquire__field--full,
  .enquire__actions {
    grid-column: 1 / -1;
  }
}

.enquire__field {
  display: grid;
  gap: 0.5rem;
}
.enquire__field > span {
  font-size: 0.6875rem;
  font-weight: 500;
  letter-spacing: 0.15em;
  text-transform: uppercase;
}
.enquire__field em {
  font-style: normal;
  font-weight: 400;
  color: #a3a3a3;
  letter-spacing: 0.05em;
  text-transform: none;
}
.enquire__field input,
.enquire__field select,
.enquire__field textarea {
  width: 100%;
  border: 0;
  border-bottom: 1px solid #d4d4d4;
  background: transparent;
  padding: 0.6rem 0;
  font: inherit;
  font-size: 0.9375rem;
  color: inherit;
  border-radius: 0;
  transition: border-color 0.2s ease;
}
.enquire__field textarea {
  resize: vertical;
}
.enquire__field input:focus,
.enquire__field select:focus,
.enquire__field textarea:focus {
  outline: none;
  border-bottom-color: #6b1d1f;
}

.enquire__actions {
  margin-top: 1rem;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 1rem 1.25rem;
}
.enquire__or {
  font-size: 0.8125rem;
  color: #a3a3a3;
}
.enquire__button:disabled {
  opacity: 0.6;
  cursor: progress;
}
.enquire__button--wa {
  background: transparent;
  color: #1c0305;
}
.enquire__button--wa:hover,
.enquire__button--wa:focus-visible {
  background: #1c0305;
  color: #f6ede4;
}
.enquire__wa-icon {
  width: 1rem;
  height: 1rem;
}
.enquire__error {
  flex-basis: 100%;
  font-size: 0.875rem;
  line-height: 1.6;
  color: #9b1c1f;
}
.enquire__hp {
  position: absolute;
  left: -9999px;
  width: 1px;
  height: 1px;
  opacity: 0;
}
.enquire__button {
  display: inline-flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.95rem 1.75rem;
  background: #1c0305;
  border: 1px solid #1c0305;
  color: #f6ede4;
  font-family: 'Agrandir Wide', ui-sans-serif, system-ui, sans-serif;
  font-weight: 300;
  font-size: 0.6875rem;
  letter-spacing: 0.22em;
  text-transform: uppercase;
  cursor: pointer;
  transition: background-color 0.3s ease, color 0.3s ease;
}
.enquire__button:hover,
.enquire__button:focus-visible {
  background: transparent;
  color: #1c0305;
}
.enquire__button:focus-visible {
  outline: 2px solid #1c0305;
  outline-offset: 3px;
}
.enquire__button--ghost {
  background: transparent;
  color: #1c0305;
}
.enquire__button--ghost:hover {
  background: #1c0305;
  color: #f6ede4;
}

.enquire__thanks {
  margin-top: 3rem;
  padding: 2.5rem;
  border: 1px solid #ece7e2;
}
.enquire__thanks h2 {
  font-family: 'Regalia Monarch', ui-serif, Georgia, serif;
  font-size: 1.75rem;
}
.enquire__thanks p {
  margin: 0.75rem 0 1.75rem;
  color: #525252;
}
</style>
