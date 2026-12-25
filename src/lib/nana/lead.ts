import 'server-only';
import { createHash } from 'node:crypto';

/**
 * Sends a Nana summary to RIDEFF by e-mail (Resend), so a request is not lost
 * when the visitor never presses "send on WhatsApp". Only with the visitor's
 * consent. Plain text, fixed recipient: nothing from the visitor can change
 * where it goes.
 *
 * Env: RESEND_API_KEY and NANA_SUMMARY_FROM (or NEWSLETTER_FROM), an address on a
 * domain verified in Resend. NANA_SUMMARY_TO overrides the recipient.
 */
const from = () => process.env.NANA_SUMMARY_FROM || process.env.NEWSLETTER_FROM || '';

export const leadMailConfigured = () => !!process.env.RESEND_API_KEY && !!from();

/** Returns true once Resend accepted the mail; never throws. */
export async function sendLead(sessionId: string, kind: 'call' | 'chat', text: string): Promise<boolean> {
  if (!leadMailConfigured()) return false;
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        'content-type': 'application/json',
        // A retry or double click with the same text sends one mail.
        'idempotency-key': `nana-${createHash('sha256').update(`${sessionId}\n${text}`).digest('hex')}`,
      },
      body: JSON.stringify({
        from: from(),
        to: [process.env.NANA_SUMMARY_TO || 'hallo@rideff.com'],
        subject: kind === 'call' ? 'Nana: neue Anfrage (Anruf)' : 'Nana: neue Anfrage (Chat)',
        text,
      }),
      signal: AbortSignal.timeout(8_000),
    });
    if (!res.ok) console.error('nana lead mail', res.status);
    return res.ok;
  } catch (e) {
    console.error('nana lead mail', e instanceof Error ? e.name : 'error');
    return false;
  }
}
