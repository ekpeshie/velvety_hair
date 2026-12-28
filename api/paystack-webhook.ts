/*
 * POST /api/paystack-webhook  (Vercel function)
 *
 * Paystack calls this the moment a payment succeeds, even if the customer has already
 * closed the page. We check the call really comes from Paystack (its signature, made
 * with our secret key), then send the order to the shop's WhatsApp.
 *
 * Set up once:
 *   Paystack dashboard > Settings > API Keys & Webhooks > Webhook URL:
 *     https://www.velvetyhairs.store/api/paystack-webhook   (in Test mode, and again in Live mode)
 *   Vercel environment variables:
 *     PAYSTACK_SECRET_KEY   already set, used to check the signature
 *     WHATSAPP_ALERT_PHONE  the WhatsApp number that gets alerts, with country code, e.g. +2348012345678
 *     CALLMEBOT_API_KEY     the key CallMeBot sends you (callmebot.com, free WhatsApp API)
 *
 * If the WhatsApp message cannot be sent we answer 500, so Paystack tries again later.
 */
import { createHmac, timingSafeEqual } from 'node:crypto';

type Field = { display_name?: string; variable_name?: string; value?: unknown };
type ChargeSuccess = {
  event: string;
  data?: {
    reference?: string;
    amount?: number;
    currency?: string;
    channel?: string;
    domain?: 'test' | 'live';
    customer?: { email?: string };
    metadata?: { custom_fields?: Field[] } | string | null;
  };
};

const reply = (status: number) => new Response(status === 200 ? 'ok' : 'error', { status });

/** Paystack signs the raw body with HMAC-SHA512 using the secret key. */
function signedByPaystack(raw: string, signature: string | null, secret: string) {
  if (!signature) return false;
  const expected = Buffer.from(createHmac('sha512', secret).update(raw).digest('hex'));
  const given = Buffer.from(signature);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

/** Our checkout's custom fields (name, phone, items, delivery, address, notes) as a map. */
function fields(metadata: unknown): Record<string, string> {
  let m = metadata as { custom_fields?: unknown } | string | null | undefined;
  if (typeof m === 'string') {
    try {
      m = JSON.parse(m);
    } catch {
      m = null;
    }
  }
  const out: Record<string, string> = {};
  for (const f of (m && typeof m === 'object' && Array.isArray(m.custom_fields) ? m.custom_fields : []) as Field[]) {
    if (f.variable_name && f.value != null && String(f.value).trim()) out[f.variable_name] = String(f.value).trim();
  }
  return out;
}

/** A wa.me link to the customer: Nigerian numbers written 080... become 23480... */
function chatLink(phone?: string) {
  if (!phone) return '';
  let digits = phone.replace(/\D/g, '');
  if (digits.startsWith('0') && digits.length === 11) digits = '234' + digits.slice(1);
  return digits.length >= 10 ? `https://wa.me/${digits}` : '';
}

export function alertText(d: NonNullable<ChargeSuccess['data']>) {
  const f = fields(d.metadata);
  const amount = `₦${Math.round((d.amount ?? 0) / 100).toLocaleString('en-NG')}`;
  const test = d.domain === 'test' ? ' (TEST, no real money)' : '';
  const isOrder = !!f.items;
  const quote = /quoted/i.test(f.delivery ?? '');
  // Blocks separated by a blank line; empty lines and empty blocks are left out.
  const blocks = [
    [isOrder ? `*New order* ${d.reference ?? ''}${test}` : `*Payment received* ${d.reference ?? ''}${test}`, `${amount} paid${d.channel ? ` by ${d.channel.replace('_', ' ')}` : ''}`],
    [[f.name, f.phone].filter(Boolean).join(' · '), d.customer?.email ?? ''],
    [f.items, f.delivery, f.address !== 'Studio pickup' ? f.address : '', f.notes && f.notes !== 'None' ? `Notes: ${f.notes}` : ''], // pickup: the delivery line says so
    [quote ? '*Send them a shipping quote on WhatsApp.*' : ''],
    [chatLink(f.phone) ? `Chat: ${chatLink(f.phone)}` : ''],
  ];
  return blocks
    .map((lines) => lines.filter(Boolean).join('\n'))
    .filter(Boolean)
    .join('\n\n');
}

export async function POST(request: Request): Promise<Response> {
  const secret = process.env.PAYSTACK_SECRET_KEY;
  if (!secret) return reply(500);

  const raw = await request.text();
  if (!signedByPaystack(raw, request.headers.get('x-paystack-signature'), secret)) return reply(401);

  let event: ChargeSuccess;
  try {
    event = JSON.parse(raw) as ChargeSuccess;
  } catch {
    return reply(400);
  }
  // Only successful payments get an alert; Paystack sends other events too.
  if (event.event !== 'charge.success' || !event.data) return reply(200);

  const phone = process.env.WHATSAPP_ALERT_PHONE;
  const apikey = process.env.CALLMEBOT_API_KEY;
  if (!phone || !apikey) {
    console.error('WhatsApp alert not set up: add WHATSAPP_ALERT_PHONE and CALLMEBOT_API_KEY');
    return reply(200); // nothing to retry until it is set up
  }

  const url = `https://api.callmebot.com/whatsapp.php?phone=${encodeURIComponent(phone)}&text=${encodeURIComponent(alertText(event.data))}&apikey=${encodeURIComponent(apikey)}`;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(10_000) });
    if (!res.ok) throw new Error(`CallMeBot answered ${res.status}`);
  } catch (err) {
    console.error('WhatsApp alert failed', err);
    return reply(500); // Paystack will try again
  }
  return reply(200);
}
