/*
 * POST /api/paystack-webhook  (Vercel function)
 *
 * Paystack calls this the moment a payment succeeds, even if the customer has already
 * closed the page. We check the call really comes from Paystack (its signature, made
 * with our secret key), save the order to order storage (api/_lib/orders.ts), then
 * send it to the shop's WhatsApp. Either part is skipped until it is set up.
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
import { fields, recordFrom, saveOrder, storageReady, type PaystackTransaction } from './_lib/orders.js';

type ChargeSuccess = { event: string; data?: PaystackTransaction };

const reply = (status: number) => new Response(status === 200 ? 'ok' : 'error', { status });

/** Paystack signs the raw body with HMAC-SHA512 using the secret key. */
function signedByPaystack(raw: string, signature: string | null, secret: string) {
  if (!signature) return false;
  const expected = Buffer.from(createHmac('sha512', secret).update(raw).digest('hex'));
  const given = Buffer.from(signature);
  return expected.length === given.length && timingSafeEqual(expected, given);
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
  // Only successful payments matter here; Paystack sends other events too.
  if (event.event !== 'charge.success' || !event.data) return reply(200);

  // Save the order first (if storage is set up). If that fails, Paystack retries later.
  const order = recordFrom(event.data);
  if (order && storageReady()) {
    try {
      await saveOrder(order);
    } catch (err) {
      console.error('Saving the order failed', err);
      return reply(500);
    }
  }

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
