/*
 * The shop admin's view of the catalogue: read it from src/data/products.ts (the JSON
 * between the catalogue markers), check a product sent by the admin form, and write
 * the file back. Helpers only; Vercel skips files in api/_lib.
 */
import { TEXTURES, type Product, type Choice } from '../../src/data/products.js';

export const CATALOGUE_PATH = 'src/data/products.ts';
const START = '// catalogue:start\nexport const PRODUCTS: Product[] = ';
const END = ';\n// catalogue:end';

export function readCatalogue(file: string): Product[] {
  const a = file.indexOf(START);
  const b = file.indexOf(END, a);
  if (a < 0 || b < 0) throw new Error('The catalogue markers are missing from products.ts');
  return JSON.parse(file.slice(a + START.length, b)) as Product[];
}

export function writeCatalogue(file: string, products: Product[]): string {
  const a = file.indexOf(START);
  const b = file.indexOf(END, a);
  if (a < 0 || b < 0) throw new Error('The catalogue markers are missing from products.ts');
  return file.slice(0, a + START.length) + JSON.stringify(products, null, 2) + file.slice(b);
}

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const IMAGE_PATH = /^images\/[a-z0-9][a-z0-9-]*\.(?:jpg|jpeg|png|webp)$/;
const text = (v: unknown, max: number) => (typeof v === 'string' && v.trim().length > 0 && v.trim().length <= max ? v.trim() : null);

/** Check a product from the form and return a clean copy, or a sentence saying what is wrong. */
export function checkProduct(raw: unknown, knownImages: Set<string>): Product | string {
  if (!raw || typeof raw !== 'object') return 'No product was sent.';
  const r = raw as Record<string, unknown>;

  const slug = typeof r.slug === 'string' && SLUG.test(r.slug) && r.slug.length <= 60 ? r.slug : null;
  if (!slug) return 'The web address can only use lowercase letters, numbers and hyphens.';
  const name = text(r.name, 60);
  if (!name) return 'Give the wig a name.';
  const collection = text(r.collection, 60);
  if (!collection) return 'Choose or type a collection.';
  if (!TEXTURES.some((t) => t.id === r.texture)) return 'Choose a texture.';
  const lace = text(r.lace, 40);
  if (!lace) return 'Fill in the lace.';
  // colours and densities: lists of { name, extra }, standard first (or a single colour / density)
  const choices = (list: unknown, single: unknown, max: number, what: string): Choice[] | string => {
    const rows = Array.isArray(list) ? list : [{ name: single, extra: 0 }];
    const out: Choice[] = [];
    for (const row of rows) {
      const { name, extra } = (row ?? {}) as Record<string, unknown>;
      const n = text(name, max);
      if (!n) return `Give every ${what} a name.`;
      if (typeof extra !== 'number' || !Number.isInteger(extra) || extra < 0 || extra > 5_000_000) return `Check the extra price for ${n}: whole naira, 0 if it costs the same.`;
      if (out.some((c) => c.name.toLowerCase() === n.toLowerCase())) return `${n} is listed twice.`;
      out.push({ name: n, extra });
    }
    if (out.length === 0) return `Add at least one ${what}.`;
    if (out.length > 12) return `Use at most 12 ${what}s.`;
    return out;
  };
  const colours = choices(r.colours, r.colour, 40, 'colour');
  if (typeof colours === 'string') return colours;
  const densities = choices(r.densities, r.density, 20, 'density');
  if (typeof densities === 'string') return densities;
  const blurb = text(r.blurb, 400);
  if (!blurb) return 'Write a short description.';

  const prices: Record<number, number> = {};
  const rawPrices = r.prices && typeof r.prices === 'object' ? (r.prices as Record<string, unknown>) : {};
  for (const [len, price] of Object.entries(rawPrices)) {
    const l = Number(len);
    if (!Number.isInteger(l) || l < 6 || l > 40) return 'Lengths must be whole inches between 6 and 40.';
    if (typeof price !== 'number' || !Number.isInteger(price) || price < 1000 || price > 10_000_000) return `Check the price for ${l} inch: whole naira, no commas.`;
    prices[l] = price;
  }
  if (Object.keys(prices).length === 0) return 'Add at least one length with its price.';
  const defaultLength = Number(r.defaultLength);
  if (!(defaultLength in prices)) return 'The standard length must be one of the lengths you priced.';

  const photos = Array.isArray(r.photos) ? r.photos : [];
  if (photos.length > 12) return 'Use at most 12 photos.';
  for (const p of photos) if (typeof p !== 'string' || !IMAGE_PATH.test(p) || !knownImages.has(p)) return 'One of the photos could not be found. Try adding it again.';

  const badge = r.badge === 'New in' || r.badge === 'Bestseller' ? r.badge : undefined;
  const imagePosition = r.imagePosition === 'center top' || r.imagePosition === 'center 30%' || r.imagePosition === 'center' || r.imagePosition === 'center bottom' ? r.imagePosition : undefined;

  const product: Product = {
    slug,
    name,
    collection,
    texture: r.texture as Product['texture'],
    lace,
    density: densities[0].name,
    colour: colours[0].name,
    // the lists are kept only when there is a choice to make (or the standard one costs extra)
    ...(colours.length > 1 || colours[0].extra ? { colours } : {}),
    ...(densities.length > 1 || densities[0].extra ? { densities } : {}),
    prices,
    defaultLength,
    ...(photos[0] ? { image: photos[0] as string } : {}),
    ...(photos.length > 1 ? { images: photos.slice(1) as string[] } : {}),
    ...(imagePosition ? { imagePosition } : {}),
    ...(badge ? { badge } : {}),
    blurb,
    ...(r.featured === true ? { featured: true } : {}),
  };
  return product;
}
