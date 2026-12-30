/* The shop admin's password check (header x-admin-password against ADMIN_PASSWORD). */
import { createHash, timingSafeEqual } from 'node:crypto';

export function authorised(request: Request) {
  const expected = process.env.ADMIN_PASSWORD ?? '';
  if (expected.length < 10) return false; // refuse to run with no password, or a weak one
  const given = request.headers.get('x-admin-password') ?? '';
  const a = createHash('sha256').update(given).digest();
  const b = createHash('sha256').update(expected).digest();
  return timingSafeEqual(a, b);
}
