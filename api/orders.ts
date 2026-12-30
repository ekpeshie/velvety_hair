/*
 * /api/orders  (Vercel function) for the Orders tab of the shop admin.
 *
 *   GET   the latest paid orders, newest first
 *   POST  { reference, status }  to mark an order new, packed, sent, delivered or cancelled
 *
 * Needs the header x-admin-password (ADMIN_PASSWORD) and order storage
 * (KV_REST_API_URL and KV_REST_API_TOKEN, set by Vercel's Upstash for Redis).
 */
import { authorised } from './_lib/auth.js';
import { STATUSES, listOrders, setStatus, storageReady, type Status } from './_lib/orders.js';

const json = (status: number, data: Record<string, unknown>) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

const notReady = () =>
  json(503, { error: 'Order storage is not set up yet. In Vercel, open Storage, add Upstash for Redis, connect it to this project, then redeploy.' });

export async function GET(request: Request): Promise<Response> {
  if (!authorised(request)) return json(401, { error: 'That password is not right.' });
  if (!storageReady()) return notReady();
  try {
    return json(200, { orders: await listOrders() });
  } catch (err) {
    console.error(err);
    return json(502, { error: 'Could not read the orders. Try again in a moment.' });
  }
}

export async function POST(request: Request): Promise<Response> {
  if (!authorised(request)) return json(401, { error: 'That password is not right.' });
  if (!storageReady()) return notReady();
  let body: { reference?: unknown; status?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return json(400, { error: 'Bad request.' });
  }
  if (typeof body.reference !== 'string' || !/^[A-Za-z0-9_-]{4,64}$/.test(body.reference) || !STATUSES.includes(body.status as Status)) {
    return json(400, { error: 'Bad request.' });
  }
  try {
    const order = await setStatus(body.reference, body.status as Status);
    return order ? json(200, { order }) : json(404, { error: 'That order was not found.' });
  } catch (err) {
    console.error(err);
    return json(502, { error: 'Could not update the order. Try again in a moment.' });
  }
}
