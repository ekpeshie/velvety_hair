/*
 * Works out what a bag costs from the catalogue, never from prices the browser sends.
 * (Files in api/_lib are helpers, not endpoints: Vercel skips names starting with _.)
 */
import { PICKUP, deliveryOptions, getProduct, priceFor } from '../../src/data/products.js';
import { NIGERIAN_STATES, SHIPPING_COUNTRIES } from '../../src/data/countries.js';

export type PricedOrder = { subtotal: number; fee: number; total: number };

export function priceOrder(lines: unknown, delivery: unknown, country: unknown, state: unknown = ''): PricedOrder | null {
  if (typeof country !== 'string' || !SHIPPING_COUNTRIES.includes(country)) return null;
  if (typeof state !== 'string' || (country === 'NG' && delivery !== 'pickup' && !NIGERIAN_STATES.includes(state))) return null;
  const option = delivery === 'pickup' ? PICKUP : deliveryOptions(country, state).find((d) => d.id === delivery);
  if (!option || !Array.isArray(lines) || lines.length === 0 || lines.length > 50) return null;

  let subtotal = 0;
  for (const line of lines as unknown[]) {
    if (!line || typeof line !== 'object') return null;
    const { slug, length, qty, colour, density } = line as Record<string, unknown>;
    const product = typeof slug === 'string' ? getProduct(slug) : undefined;
    if ((colour !== undefined && typeof colour !== 'string') || (density !== undefined && typeof density !== 'string')) return null;
    // a colour or density not on offer for this wig refuses the whole order
    const price = product && typeof length === 'number' ? priceFor(product, length, colour as string | undefined, density as string | undefined) : undefined;
    if (!price || typeof qty !== 'number' || !Number.isInteger(qty) || qty < 1 || qty > 10) return null;
    subtotal += price * qty;
  }
  return { subtotal, fee: option.fee, total: subtotal + option.fee };
}
