import { leadMailConfigured, sendLead } from '@/lib/nana/lead';
import { rateLimit } from '@/lib/nana/rate-limit';
import { bad, readJson, sessionId, str } from '@/lib/nana/validate';

export const runtime = 'nodejs';

/**
 * POST /api/nana/email  { sessionId, kind, text, consent }
 * The "send to Rialto by e-mail" button under a summary: the visitor's own click
 * is the consent. The text is what they see (and may have edited).
 */
/** Only our own pages may trigger a mail: another site cannot fake this header, and JSON forces a preflight. */
function sameOrigin(req: Request) {
  const origin = req.headers.get('origin');
  const host = req.headers.get('host');
  return !!origin && !!host && URL.canParse(origin) && new URL(origin).host === host && !!req.headers.get('content-type')?.startsWith('application/json');
}

export async function POST(req: Request) {
  if (!sameOrigin(req)) return bad('forbidden', 403);
  const body = await readJson(req);
  const sid = body && sessionId(body.sessionId);
  if (!body || !sid) return bad('bad_request');
  if (body.consent !== true) return bad('consent_required', 403);
  const text = str(body.text, 6000).trim();
  if (!text) return bad('empty_text');
  if (!leadMailConfigured()) return bad('not_configured', 503);
  const limited = rateLimit('email', req, sid);
  if (limited) return limited;
  if (!(await sendLead(sid, body.kind === 'call' ? 'call' : 'chat', text))) return bad('send_failed', 502);
  return Response.json({ ok: true }, { headers: { 'cache-control': 'no-store' } });
}
