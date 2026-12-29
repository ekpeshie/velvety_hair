/*
 * /api/admin  (Vercel function) for the shop admin page (/admin).
 *
 *   GET   the catalogue as it is on GitHub now, plus its version (sha)
 *   POST  { action: 'save', baseSha, originalSlug?, product, uploads?: [{ path, data }] }
 *         { action: 'delete', baseSha, slug }
 *
 * Every request needs the header x-admin-password, checked against ADMIN_PASSWORD.
 * A save writes products.ts (and any new photos) to GitHub as one commit; Vercel then
 * rebuilds the live site, which takes about a minute. If the catalogue changed since
 * the page loaded it (baseSha), the save is refused so nothing is overwritten.
 */
import { createHash, timingSafeEqual } from 'node:crypto';
import { CATALOGUE_PATH, IMAGE_PATH, checkProduct, readCatalogue, writeCatalogue } from './_lib/catalogue.js';
import { commitFiles, listFolder, readFile, repo } from './_lib/github.js';

const json = (status: number, data: Record<string, unknown>) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

const MAX_UPLOADS = 6;
const MAX_UPLOAD_BYTES = 900_000;

function authorised(request: Request) {
  const expected = process.env.ADMIN_PASSWORD ?? '';
  if (expected.length < 10) return false; // refuse to run with no password, or a weak one
  const given = request.headers.get('x-admin-password') ?? '';
  const a = createHash('sha256').update(given).digest();
  const b = createHash('sha256').update(expected).digest();
  return timingSafeEqual(a, b);
}

/** The git blob sha GitHub will give a file with this content. */
const blobSha = (text: string) => {
  const body = Buffer.from(text, 'utf8');
  return createHash('sha1').update(`blob ${body.length}\0`).update(body).digest('hex');
};

function setupProblem() {
  const missing = ['ADMIN_PASSWORD', 'GITHUB_TOKEN', 'GITHUB_REPO'].filter((k) => !process.env[k]);
  return missing.length ? `The admin is not set up yet. Add ${missing.join(', ')} in Vercel's environment variables.` : null;
}

export async function GET(request: Request): Promise<Response> {
  const problem = setupProblem();
  if (problem) return json(503, { error: problem });
  if (!authorised(request)) return json(401, { error: 'That password is not right.' });
  const r = repo()!;
  try {
    const file = await readFile(r, CATALOGUE_PATH);
    return json(200, { products: readCatalogue(file.text), sha: file.sha });
  } catch (err) {
    console.error(err);
    return json(502, { error: 'Could not read the catalogue from GitHub. Check GITHUB_TOKEN and GITHUB_REPO.' });
  }
}

export async function POST(request: Request): Promise<Response> {
  const problem = setupProblem();
  if (problem) return json(503, { error: problem });
  if (!authorised(request)) return json(401, { error: 'That password is not right.' });
  const r = repo()!;

  let body: { action?: unknown; baseSha?: unknown; originalSlug?: unknown; slug?: unknown; product?: unknown; uploads?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return json(400, { error: 'Bad request.' });
  }

  let file: { text: string; sha: string };
  let existingImages: Set<string>;
  try {
    file = await readFile(r, CATALOGUE_PATH);
    existingImages = new Set((await listFolder(r, 'public/images')).map((n) => `images/${n}`));
  } catch (err) {
    console.error(err);
    return json(502, { error: 'Could not reach GitHub. Try again in a moment.' });
  }
  if (body.baseSha !== file.sha) return json(409, { error: 'The catalogue changed since you opened this page. Reload to get the latest, then make your change again.' });
  const products = readCatalogue(file.text);

  let next = products;
  const uploads: { path: string; content: string; encoding: 'base64' }[] = [];
  let message: string;

  if (body.action === 'delete') {
    const slug = body.slug;
    const gone = products.find((p) => p.slug === slug);
    if (!gone) return json(404, { error: 'That wig is not in the catalogue.' });
    next = products.filter((p) => p.slug !== slug);
    message = `Remove ${gone.name} (from the shop admin)`;
  } else if (body.action === 'save') {
    const rawUploads = Array.isArray(body.uploads) ? body.uploads : [];
    if (rawUploads.length > MAX_UPLOADS) return json(400, { error: `Add at most ${MAX_UPLOADS} new photos at a time.` });
    for (const u of rawUploads) {
      const { path, data } = (u ?? {}) as { path?: unknown; data?: unknown };
      if (typeof path !== 'string' || !IMAGE_PATH.test(path) || existingImages.has(path)) return json(400, { error: 'A photo name was not allowed. Try adding it again.' });
      if (typeof data !== 'string' || !/^[A-Za-z0-9+/]+=*$/.test(data) || (data.length * 3) / 4 > MAX_UPLOAD_BYTES) return json(400, { error: 'A photo is too large. Try a smaller one.' });
      uploads.push({ path: `public/${path}`, content: data, encoding: 'base64' });
    }
    const known = new Set([...existingImages, ...rawUploads.map((u) => (u as { path: string }).path)]);
    const product = checkProduct(body.product, known);
    if (typeof product === 'string') return json(400, { error: product });

    const original = typeof body.originalSlug === 'string' ? body.originalSlug : null;
    if (original && !products.some((p) => p.slug === original)) return json(404, { error: 'The wig you were editing is no longer in the catalogue. Reload the page.' });
    if (product.slug !== original && products.some((p) => p.slug === product.slug)) return json(409, { error: 'Another wig already uses that web address. Change the name or the address.' });

    next = original ? products.map((p) => (p.slug === original ? product : p)) : [...products, product];
    message = `${original ? 'Update' : 'Add'} ${product.name} (from the shop admin)`;
  } else {
    return json(400, { error: 'Bad request.' });
  }

  const text = writeCatalogue(file.text, next);
  try {
    const commit = await commitFiles(r, message, [{ path: CATALOGUE_PATH, content: text, encoding: 'utf-8' }, ...uploads]);
    return json(200, { ok: true, commit, products: next, sha: blobSha(text) });
  } catch (err) {
    console.error(err);
    return json(502, { error: 'GitHub did not accept the change. Check that GITHUB_TOKEN can write to the repository.' });
  }
}
