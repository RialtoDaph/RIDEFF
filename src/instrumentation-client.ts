import posthog from 'posthog-js';

/**
 * PostHog (EU), without cookies or local storage: the visitor id lives in memory
 * only and is gone after a reload. No autocapture, no recordings, no remote
 * scripts. Off when NEXT_PUBLIC_POSTHOG_KEY is not set.
 * Changing any of this changes src/components/dc/LegalPage.tsx → Reichweitenmessung.
 */
const key = process.env.NEXT_PUBLIC_POSTHOG_KEY;

/** Query strings and hashes may carry tokens; keep origin and path only. */
const clean = (url: unknown) => (typeof url === 'string' ? url.split(/[?#]/)[0] : url);

/** posthog-js also copies ad click ids and search keywords into their own properties; never send them. utm_* stays. */
const DROP = /(^|_)(gclid|gclsrc|dclid|gbraid|wbraid|fbclid|msclkid|twclid|li_fat_id|igshid|ttclid|rdt_cid|epik|qclid|sccid|oppref|bfcid|irclid|_kx|mc_cid|ph_keyword)$/;

if (key) {
  posthog.init(key, {
    api_host: 'https://eu.i.posthog.com',
    ui_host: 'https://eu.posthog.com',
    defaults: '2025-05-24',
    persistence: 'memory',
    person_profiles: 'never',
    autocapture: false,
    capture_pageview: 'history_change',
    capture_pageleave: true,
    capture_heatmaps: false,
    capture_dead_clicks: false,
    capture_performance: false,
    capture_exceptions: false,
    disable_session_recording: true,
    disable_surveys: true,
    disable_external_dependency_loading: true,
    advanced_disable_flags: true,
    respect_dnt: true,
    before_send: (event) => {
      if (event) {
        for (const p of Object.keys(event.properties)) if (DROP.test(p)) delete event.properties[p];
        for (const p of ['$current_url', '$referrer', '$session_entry_url', '$session_entry_referrer']) {
          if (event.properties[p]) event.properties[p] = clean(event.properties[p]);
        }
      }
      return event;
    },
  });
}
