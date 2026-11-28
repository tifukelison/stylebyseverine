/**
 * POST /api/enquire — emails an enquiry from the /enquire form to the inbox.
 *
 * Sends through Gmail's SMTP server with an App Password, so the visitor
 * never leaves the site. Configure with environment variables (see
 * .env.example):
 *   NUXT_MAIL_USER  the Gmail address that sends (and, by default, receives)
 *   NUXT_MAIL_PASS  a Gmail App Password for that account (not the login password)
 *   NUXT_MAIL_TO    optional: where enquiries go, if not NUXT_MAIL_USER
 */
import nodemailer from 'nodemailer'

const LIMITS = { name: 120, email: 200, phone: 40, service: 80, date: 20, message: 5000 } as const
type Field = keyof typeof LIMITS

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

let transport: nodemailer.Transporter | null = null

export default defineEventHandler(async (event) => {
  const { mailUser, mailPass, mailTo } = useRuntimeConfig(event)
  if (!mailUser || !mailPass) {
    throw createError({ statusCode: 503, statusMessage: 'Email is not configured' })
  }

  const body = (await readBody(event).catch(() => null)) as Record<string, unknown> | null
  if (!body || typeof body !== 'object') throw createError({ statusCode: 400, statusMessage: 'Invalid request' })

  // Honeypot: real visitors never fill the hidden "website" field.
  if (typeof body.website === 'string' && body.website.trim()) return { ok: true }

  const f = {} as Record<Field, string>
  for (const k of Object.keys(LIMITS) as Field[]) {
    const v = typeof body[k] === 'string' ? (body[k] as string).trim() : ''
    f[k] = v.slice(0, LIMITS[k])
  }
  if (!f.name || !f.service || !f.date || !f.message || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email)) {
    throw createError({ statusCode: 422, statusMessage: 'Missing or invalid fields' })
  }

  transport ??= nodemailer.createTransport({
    service: 'gmail',
    auth: { user: mailUser, pass: mailPass },
  })

  const rows: [string, string][] = [
    ['Name', f.name],
    ['Email', f.email],
    ['Phone', f.phone || '—'],
    ['Occasion', f.service],
    ['Event date', f.date],
  ]
  const text = `${rows.map(([k, v]) => `${k}: ${v}`).join('\n')}\n\nAbout her moment:\n${f.message}\n`
  const html = `
    <h2 style="font-family:Georgia,serif;font-weight:400">New enquiry from ${esc(f.name)}</h2>
    <table cellpadding="6" style="border-collapse:collapse;font-family:Arial,sans-serif;font-size:14px">
      ${rows.map(([k, v]) => `<tr><td style="color:#6b1d1f"><b>${k}</b></td><td>${esc(v)}</td></tr>`).join('')}
    </table>
    <p style="font-family:Arial,sans-serif;font-size:14px"><b style="color:#6b1d1f">About her moment</b><br>${esc(f.message).replace(/\n/g, '<br>')}</p>
    <p style="font-family:Arial,sans-serif;font-size:12px;color:#888">Reply to this email to answer her directly.</p>`

  try {
    await transport.sendMail({
      from: { name: 'Style by Severine website', address: mailUser },
      to: mailTo || mailUser,
      replyTo: { name: f.name, address: f.email },
      subject: `New enquiry: ${f.service}, ${f.date} (${f.name})`,
      text,
      html,
    })
  } catch (err) {
    console.error('[enquire] sending failed:', err)
    throw createError({ statusCode: 502, statusMessage: 'Could not send the enquiry' })
  }
  return { ok: true }
})
