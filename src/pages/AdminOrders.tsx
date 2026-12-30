import { useEffect, useState } from 'react';
import { money } from '../lib/format';

/*
 * The Orders tab of the shop admin: every paid order (saved by api/verify and the
 * Paystack webhook into order storage), newest first, with a status to move along.
 */

type Status = 'new' | 'packed' | 'sent' | 'delivered' | 'cancelled';
type Order = {
  reference: string;
  paidAt: string;
  amount: number;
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
};

const STATUS_LABEL: Record<Status, string> = { new: 'New', packed: 'Packed', sent: 'Sent', delivered: 'Delivered', cancelled: 'Cancelled' };
const STATUSES = Object.keys(STATUS_LABEL) as Status[];

const when = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

/** A wa.me link: Nigerian numbers written 080... become 23480... */
function chatLink(phone: string) {
  let digits = phone.replace(/\D/g, '');
  if (digits.startsWith('0') && digits.length === 11) digits = '234' + digits.slice(1);
  return digits.length >= 10 ? `https://wa.me/${digits}` : '';
}

export function AdminOrders({ password }: { password: string }) {
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<'all' | Status>('all');
  const [showTest, setShowTest] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/orders', { headers: { 'x-admin-password': password } });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? 'Could not load the orders.');
      setOrders(data.orders);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once when the tab opens
  }, []);

  const changeStatus = async (o: Order, status: Status) => {
    const before = orders;
    setOrders((list) => list?.map((x) => (x.reference === o.reference ? { ...x, status } : x)) ?? null);
    setError('');
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-admin-password': password },
        body: JSON.stringify({ reference: o.reference, status }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? 'Could not update the order.');
    } catch (err) {
      setOrders(before); // put it back if the change did not save
      setError((err as Error).message);
    }
  };

  const visible = (orders ?? []).filter((o) => (showTest || !o.test) && (filter === 'all' || o.status === filter));
  const count = (s: 'all' | Status) => (orders ?? []).filter((o) => (showTest || !o.test) && (s === 'all' || o.status === s)).length;

  return (
    <div className="admin-orders">
      <div className="orders-bar">
        <div className="home-tabs" role="group" aria-label="Show orders">
          {(['all', ...STATUSES] as const).map((s) => (
            <button key={s} type="button" className="home-tab" aria-pressed={filter === s} onClick={() => setFilter(s)}>
              {s === 'all' ? 'All' : STATUS_LABEL[s]} <span className="texture-count">{count(s)}</span>
            </button>
          ))}
        </div>
        <div className="orders-tools">
          <label className="admin-check">
            <input type="checkbox" checked={showTest} onChange={(e) => setShowTest(e.target.checked)} />
            Show test payments
          </label>
          <button type="button" className="btn-square" onClick={load} disabled={busy}>
            {busy ? 'Loading…' : 'Refresh'}
          </button>
        </div>
      </div>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {orders && visible.length === 0 && <p className="muted orders-empty">{orders.length === 0 ? 'No orders yet. Paid orders appear here as they come in.' : 'No orders match this view.'}</p>}

      <ul className="orders-list">
        {visible.map((o) => {
          const chat = chatLink(o.phone);
          return (
            <li key={o.reference} className={`order-card is-${o.status}`}>
              <div className="order-top">
                <div>
                  <p className="order-ref">
                    {o.reference}
                    {o.test && <span className="badge badge-light badge-inline-sm">Test</span>}
                    {o.shippingQuoted && <span className="badge badge-dark badge-inline-sm">Send shipping quote</span>}
                  </p>
                  <p className="muted small">
                    {when(o.paidAt)}
                    {o.channel ? ` · paid by ${o.channel.replace('_', ' ')}` : ''}
                  </p>
                </div>
                <p className="order-amount">{money(o.amount)}</p>
              </div>
              <div className="order-body">
                <div>
                  <p className="order-h">Customer</p>
                  <p>{o.name || 'No name given'}</p>
                  {o.phone && (
                    <p>
                      {o.phone}
                      {chat && (
                        <>
                          {' · '}
                          <a href={chat} target="_blank" rel="noreferrer">
                            WhatsApp
                          </a>
                        </>
                      )}
                    </p>
                  )}
                  {o.email && (
                    <p>
                      <a href={`mailto:${o.email}`}>{o.email}</a>
                    </p>
                  )}
                </div>
                <div>
                  <p className="order-h">Order</p>
                  <p>{o.items}</p>
                  <p className="muted">{o.delivery}</p>
                  {o.address && <p className="muted">{o.address}</p>}
                  {o.notes && <p className="muted">Notes: {o.notes}</p>}
                </div>
                <div className="order-status">
                  <div className="fl fl-select">
                    <select id={`st-${o.reference}`} value={o.status} onChange={(e) => changeStatus(o, e.target.value as Status)}>
                      {STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {STATUS_LABEL[s]}
                        </option>
                      ))}
                    </select>
                    <label htmlFor={`st-${o.reference}`}>Status</label>
                  </div>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
