import type { NextConfig } from 'next';
import fs from 'node:fs';
import path from 'node:path';
import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');

/** Nana's photo avatar: public/images/nana.{jpg,png,webp} if present at build time (else the orange circle). */
const nanaAvatar = ['jpg', 'jpeg', 'png', 'webp'].map((e) => `/images/nana.${e}`).find((p) => fs.existsSync(path.join(process.cwd(), 'public', p))) ?? '';

/** Same check as isConfigured() in src/lib/newsletter.ts: the Journal shows the sign-up form only when it can work. */
const e = process.env;
const provider = (e.NEWSLETTER_PROVIDER ?? '').trim().toLowerCase();
const newsletterOn =
  (e.NEWSLETTER_SECRET ?? '').length >= 32 &&
  !!e.NEWSLETTER_FROM &&
  ((provider === 'resend' && !!e.RESEND_API_KEY && !!e.RESEND_AUDIENCE_ID) || (provider === 'brevo' && !!e.BREVO_API_KEY && !!e.BREVO_LIST_ID));

/** Same check as leadMailConfigured() in src/lib/nana/lead.ts: Nana only offers e-mail when it can send. */
const nanaEmailOn = !!e.RESEND_API_KEY && !!(e.NANA_SUMMARY_FROM || e.NEWSLETTER_FROM);

/**
 * Content-Security-Policy, enforced. Nana's voice call (WebRTC) loads its audio
 * worklets from blob: URLs. Test a live call after changing this list or
 * updating @elevenlabs/client.
 */
const csp = [
  "default-src 'self'",
  // Dev needs eval for React's error overlay; production does not.
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' blob:${process.env.NODE_ENV === 'development' ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "media-src 'self' data: blob:",
  // Nana: ElevenLabs API/WebSocket and LiveKit WebRTC (US and EU residency). PostHog EU.
  "connect-src 'self' https://eu.i.posthog.com https://*.elevenlabs.io wss://*.elevenlabs.io https://*.livekit.cloud wss://*.livekit.cloud",
  "worker-src 'self' blob:",
  "frame-ancestors 'self'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join('; ');

const nextConfig: NextConfig = {
  poweredByHeader: false,
  env: { NEXT_PUBLIC_NANA_AVATAR: nanaAvatar, NEXT_PUBLIC_NEWSLETTER_ON: newsletterOn ? '1' : '', NEXT_PUBLIC_NANA_EMAIL_ON: nanaEmailOn ? '1' : '' },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          // Microphone only for Nana's voice call on this origin.
          { key: 'Permissions-Policy', value: 'camera=(), geolocation=(), payment=(), usb=(), microphone=(self)' },
          { key: 'Content-Security-Policy', value: csp },
        ],
      },
    ];
  },
  // Dev only: lets a phone on the same Wi-Fi open the dev server (http://<Mac IP>:3000).
  allowedDevOrigins: ['192.168.*.*', '10.*.*.*', '*.local'],
};

export default withNextIntl(nextConfig);
