/*
 * Paid orders, kept in a private Upstash Redis database (added from Vercel: Storage >
 * Upstash for Redis, which sets KV_REST_API_URL and KV_REST_API_TOKEN). Customer details
 * never go to GitHub.
 *
 *   order:<reference>  the order as JSON
 *   orders             a sorted set of references, scored by when they were paid
 *
 * Saving is idempotent: the webhook and the browser's confirmation can both save the
 * same order, and the first one wins (status changes are never overwritten).
 */

export const STATUSES = ['new', 'packed', 'sent', 'delivered', 'cancelled'] as const;
export type Status = (typeof STATUSES)[number];

export type OrderRecord = {
  reference: string;
  paidAt: string;
  amount: number; // naira
  currency: string;
  channel: string;
  test: boolean;
  email: string;
  name: string;
  phone: string;
  items: string;
  delivery: string;
  address: string;
  notes: string;
  shippingQuoted: boolean;
  status: Status;
  updatedAt: string;
};

/** A Paystack transaction (from verify or the webhook) as the fields we use. */
export type PaystackTransaction = {
  reference?: string;
  amount?: number; // kobo
  requested_amount?: number;
  currency?: string;
  channel?: string;
  paid_at?: string | null;
  domain?: 'test' | 'live';
  customer?: { email?: string };
  metadata?: unknown;
};

/** Our checkout's custom fields (name, phone, items, delivery, address, notes) as a map. */
export function fields(metadata: unknown): Record<string, string> {
  let m = metadata as { custom_fields?: unknown } | string | null | undefined;
  if (typeof m === 'string') {
    try {
      m = JSON.parse(m);
    } catch {
      m = null;
    }
  }
  const out: Record<string, string> = {};
  const list = m && typeof m === 'object' && Array.isArray(m.custom_fields) ? m.custom_fields : [];
  for (const f of list as { variable_name?: string; value?: unknown }[]) {
    if (f.variable_name && f.value != null && String(f.value).trim()) out[f.variable_name] = String(f.value).trim();
  }
  return out;
}

export function recordFrom(tx: PaystackTransaction): OrderRecord | null {
  const f = fields(tx.metadata);
  if (!tx.reference || !f.items) return null; // not an order from our checkout (e.g. a payment link)
  const now = new Date().toISOString();
  return {
    reference: tx.reference,
    paidAt: tx.paid_at || now,
    amount: Math.round((tx.requested_amount ?? tx.amount ?? 0) / 100),
    currency: tx.currency ?? 'NGN',
    channel: tx.channel ?? '',
    test: tx.domain === 'test',
    email: tx.customer?.email ?? '',
    name: f.name ?? '',
    phone: f.phone ?? '',
    items: f.items,
    delivery: f.delivery ?? '',
    address: f.address && f.address !== 'Studio pickup' ? f.address : '',
    notes: f.notes && f.notes !== 'None' ? f.notes : '',
    shippingQuoted: /quoted/i.test(f.delivery ?? ''),
    status: 'new',
    updatedAt: now,
  };
}

function db() {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  return url && token ? { url: url.replace(/\/$/, ''), token } : null;
}
export const storageReady = () => db() !== null;

/** Run Redis commands in one round trip. */
async function redis(commands: (string | number)[][]): Promise<unknown[]> {
  const d = db();
  if (!d) throw new Error('Order storage is not set up');
  const res = await fetch(`${d.url}/pipeline`, {
    method: 'POST',
    headers: { authorization: `Bearer ${d.token}`, 'content-type': 'application/json' },
    body: JSON.stringify(commands),
  });
  if (!res.ok) throw new Error(`Order storage answered ${res.status}`);
  const out = (await res.json()) as { result?: unknown; error?: string }[];
  const failed = out.find((r) => r.error);
  if (failed) throw new Error(`Order storage error: ${failed.error}`);
  return out.map((r) => r.result);
}

/** Save an order if it is not saved yet. Returns true if this call saved it. */
export async function saveOrder(o: OrderRecord) {
  const score = Date.parse(o.paidAt) || Date.now();
  const [set] = await redis([
    ['SET', `order:${o.reference}`, JSON.stringify(o), 'NX'],
    ['ZADD', 'orders', 'NX', score, o.reference],
  ]);
  return set === 'OK';
}

export async function listOrders(limit = 300): Promise<OrderRecord[]> {
  const [refs] = (await redis([['ZRANGE', 'orders', 0, limit - 1, 'REV']])) as [string[]];
  if (!refs?.length) return [];
  const [rows] = (await redis([['MGET', ...refs.map((r) => `order:${r}`)]])) as [(string | null)[]];
  return rows.filter((r): r is string => !!r).map((r) => JSON.parse(r) as OrderRecord);
}

export async function setStatus(reference: string, status: Status): Promise<OrderRecord | null> {
  const [raw] = (await redis([['GET', `order:${reference}`]])) as [string | null];
  if (!raw) return null;
  const o = { ...(JSON.parse(raw) as OrderRecord), status, updatedAt: new Date().toISOString() };
  await redis([['SET', `order:${reference}`, JSON.stringify(o), 'XX']]);
  return o;
}
