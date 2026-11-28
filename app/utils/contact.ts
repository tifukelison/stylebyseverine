/** Contact details shared by the header and the hero's "Contact me" button. */
export const CONTACT = {
  email: 'hello@stylebyseverine.com',
  whatsappDisplay: '+237 67 29 76 508',
  whatsappLink: 'https://wa.link/8dqk1b',
  /** Same number, digits only, for wa.me links with a pre-filled message. */
  whatsappNumber: '237672976508',
} as const

/** WhatsApp chat link that opens with `text` already typed. */
export const whatsappWithText = (text: string) =>
  `https://wa.me/${CONTACT.whatsappNumber}?text=${encodeURIComponent(text)}`
