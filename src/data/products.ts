/*
 * SAMPLE CATALOGUE. Replace names, prices, specs and photos with your real stock.
 * Prices are in naira and stored as whole numbers.
 * Most photos are free Unsplash demo stand-ins; sources are in public/images/CREDITS.md.
 * A product without `image` shows its texture artwork until you add a photo
 * (drop it in public/images and set `image: 'images/your-photo.jpg'`).
 * More angles of the same unit (sides, back, close-ups) go in `images`; the product
 * page shows `image` first, then these, as a swipeable gallery.
 */

export type Texture = 'straight' | 'body-wave' | 'deep-wave' | 'water-wave' | 'curly' | 'bob';

/** A colour or density the shopper can pick, and what it adds to the price (naira, often 0). */
export type Choice = { name: string; extra: number };

export type Product = {
  slug: string;
  name: string;
  collection: string;
  texture: Texture;
  lace: string;
  /** the standard density (the first choice when there are several) */
  density: string;
  /** the standard colour (the first choice when there are several) */
  colour: string;
  /** colours on offer, standard first; leave out when there is only `colour` */
  colours?: Choice[];
  /** densities on offer, standard first; leave out when there is only `density` */
  densities?: Choice[];
  /** length in inches -> price in naira */
  prices: Record<number, number>;
  defaultLength: number;
  image?: string;
  /** extra angles of this same unit, shown after `image` on the product page */
  images?: string[];
  imagePosition?: string;
  /** background colour for the texture artwork shown until a photo is added */
  artGround?: string;
  badge?: 'New in' | 'Bestseller';
  blurb: string;
  featured?: boolean;
};

export const TEXTURES: { id: Texture; label: string; note: string }[] = [
  { id: 'straight', label: 'Straight', note: 'Sleek, glassy, swings when you move.' },
  { id: 'body-wave', label: 'Body wave', note: 'Soft S-waves with lift at the root.' },
  { id: 'deep-wave', label: 'Deep wave', note: 'Defined ripples that hold their pattern.' },
  { id: 'water-wave', label: 'Water wave', note: 'Wet-look waves, full and bouncy.' },
  { id: 'curly', label: 'Curly', note: 'Springy curls with real volume.' },
  { id: 'bob', label: 'Bobs', note: 'Short, sharp and ready in minutes.' },
];

/*
 * The catalogue. The shop admin page (/admin) rewrites everything between the two
 * marker lines, so keep it as plain JSON: double quotes, no comments, no trailing commas.
 * You can still edit it by hand (see "Adding or changing a product" in README.md).
 */
// catalogue:start
export const PRODUCTS: Product[] = [
  {
    "slug": "body-wave",
    "name": "Body Wave",
    "collection": "The Signature Collection",
    "texture": "body-wave",
    "lace": "13×4 HD frontal",
    "density": "200%",
    "colour": "Natural black",
    "prices": {
      "18": 165000,
      "20": 175000,
      "22": 185000,
      "24": 199000,
      "26": 215000
    },
    "defaultLength": 22,
    "image": "images/face-wide.jpg",
    "images": [
      "images/portrait-crop.jpg"
    ],
    "imagePosition": "center 20%",
    "badge": "New in",
    "blurb": "Our signature unit. Soft S-waves, a lace that melts into your skin and a hairline that is already plucked.",
    "featured": true
  },
  {
    "slug": "bone-straight",
    "image": "images/bone-straight.jpg",
    "imagePosition": "center 30%",
    "name": "Bone Straight",
    "collection": "The Signature Collection",
    "texture": "straight",
    "lace": "13×4 HD frontal",
    "density": "200%",
    "colour": "Natural black",
    "prices": {
      "16": 150000,
      "20": 172000,
      "24": 198000,
      "28": 228000,
      "30": 245000
    },
    "defaultLength": 24,
    "badge": "Bestseller",
    "blurb": "Glassy, poker-straight and silky to the ends. Curl it, wave it or wear it sleek.",
    "featured": true
  },
  {
    "slug": "deep-wave",
    "image": "images/deep-wave.jpg",
    "imagePosition": "center 25%",
    "name": "Deep Wave",
    "collection": "The Signature Collection",
    "texture": "deep-wave",
    "lace": "13×4 HD frontal",
    "density": "180%",
    "colour": "Natural black",
    "prices": {
      "18": 158000,
      "22": 178000,
      "26": 205000
    },
    "defaultLength": 22,
    "blurb": "Defined ripples from root to tip. Wet it, scrunch it and the pattern comes right back.",
    "featured": true
  },
  {
    "slug": "chestnut-body-wave",
    "image": "images/chestnut-body-wave.jpg",
    "imagePosition": "center 25%",
    "name": "Chestnut Body Wave",
    "collection": "The Colour Edit",
    "texture": "body-wave",
    "lace": "13×4 HD frontal",
    "density": "200%",
    "colour": "Chestnut brown",
    "prices": {
      "20": 189000,
      "22": 199000,
      "24": 214000
    },
    "defaultLength": 22,
    "artGround": "#7a3f2c",
    "blurb": "Our body wave in a rich chestnut, toned to glow on deep and warm skin.",
    "featured": true
  },
  {
    "slug": "water-wave",
    "image": "images/water-wave.jpg",
    "imagePosition": "center 30%",
    "name": "Water Wave",
    "collection": "Everyday Closures",
    "texture": "water-wave",
    "lace": "5×5 HD closure",
    "density": "180%",
    "colour": "Natural black",
    "prices": {
      "16": 118000,
      "20": 136000,
      "24": 155000
    },
    "defaultLength": 20,
    "blurb": "Full, bouncy and beginner-friendly. A closure unit you can install yourself."
  },
  {
    "slug": "kinky-curly",
    "image": "images/kinky-curly.jpg",
    "imagePosition": "center 30%",
    "name": "Kinky Curly",
    "collection": "Everyday Closures",
    "texture": "curly",
    "lace": "5×5 HD closure",
    "density": "200%",
    "colour": "Natural black",
    "prices": {
      "14": 112000,
      "18": 132000,
      "22": 152000
    },
    "defaultLength": 18,
    "badge": "Bestseller",
    "blurb": "Springy curls that blend with natural 4A to 4C hair. Volume without the weight."
  },
  {
    "slug": "sleek-bob",
    "image": "images/sleek-bob.jpg",
    "imagePosition": "center 30%",
    "name": "Sleek Bob",
    "collection": "The Bob Edit",
    "texture": "bob",
    "lace": "4×4 HD closure",
    "density": "180%",
    "colour": "Natural black",
    "prices": {
      "10": 85000,
      "12": 95000,
      "14": 105000
    },
    "defaultLength": 12,
    "blurb": "A blunt, chin-skimming bob. Glueless, so it goes on in minutes."
  },
  {
    "slug": "wavy-bob",
    "image": "images/wavy-bob.jpg",
    "imagePosition": "center 30%",
    "name": "Wavy Bob",
    "collection": "The Bob Edit",
    "texture": "bob",
    "lace": "4×4 HD closure",
    "density": "180%",
    "colour": "Natural black",
    "prices": {
      "10": 89000,
      "12": 99000,
      "14": 109000
    },
    "defaultLength": 12,
    "badge": "New in",
    "blurb": "Loose, lived-in waves cut to the jaw. Soft and polished at once."
  }
];
// catalogue:end

export const getProduct = (slug: string) => PRODUCTS.find((p) => p.slug === slug);

/** Every photo of one unit, main photo first. */
export const galleryOf = (p: Product) => [...(p.image ? [p.image] : []), ...(p.images ?? [])];

export const lengthsOf = (p: Product) => Object.keys(p.prices).map(Number).sort((a, b) => a - b);

/** How a chosen unit reads in the bag, checkout and order alerts, e.g. "22 inch, Natural black, 200%". */
export const describeChoice = (l: { length: number; colour: string; density: string }) => `${l.length} inch, ${l.colour}, ${l.density}`;

export const colourChoices = (p: Product): Choice[] => (p.colours?.length ? p.colours : [{ name: p.colour, extra: 0 }]);
export const densityChoices = (p: Product): Choice[] => (p.densities?.length ? p.densities : [{ name: p.density, extra: 0 }]);

/** The price of one unit with these choices (standard colour and density when left out), or undefined if a choice is not on offer. */
export function priceFor(p: Product, length: number, colour?: string, density?: string): number | undefined {
  const base = p.prices[length];
  const c = colour === undefined ? colourChoices(p)[0] : colourChoices(p).find((x) => x.name === colour);
  const d = density === undefined ? densityChoices(p)[0] : densityChoices(p).find((x) => x.name === density);
  return base && c && d ? base + c.extra + d.extra : undefined;
}

const cheapest = (cs: Choice[]) => Math.min(...cs.map((c) => c.extra));
export const fromPrice = (p: Product) => Math.min(...Object.values(p.prices)) + cheapest(colourChoices(p)) + cheapest(densityChoices(p));

/*
 * Delivery. All fees are in naira, because every payment is taken in naira.
 *
 * STARTER fees: typical Lagos dispatch-rider and courier prices, to be confirmed with
 * your own rider and courier. Lagos is split into three zones by area; the rest of
 * Nigeria has one courier price. Abroad we ship to the UK, the US and Canada only
 * (SHIPPING_COUNTRIES in countries.ts); that shipping is quoted after the order (DHL,
 * FedEx or arranged with you), so it is never part of the online payment.
 *
 * The server prices orders with this same code (api/_lib/pricing.ts), so change fees here only.
 */
export type DeliveryOption = {
  id: string;
  label: string;
  /** areas covered, or a short note */
  detail: string;
  fee: number;
  /** working days from order to delivery, for the date shown at checkout */
  days?: [number, number];
  /** the cost is agreed with the customer later and is not part of this payment */
  arranged?: boolean;
};

export const PICKUP: DeliveryOption = { id: 'pickup', label: 'Studio pickup, Lagos', detail: 'We will message you when your unit is ready to collect', fee: 0, days: [1, 2] };

const LAGOS: DeliveryOption[] = [
  {
    id: 'lagos-mainland',
    label: 'Lagos Mainland',
    detail: 'Ikeja, Maryland, Yaba, Surulere, Gbagada, Ogba, Ojodu, Magodo, Ketu, Ilupeju, Mushin, Oshodi, Isolo',
    fee: 3500,
    days: [1, 1],
  },
  {
    id: 'lagos-island',
    label: 'Lagos Island and Lekki',
    detail: 'Lagos Island, Obalende, Ikoyi, Victoria Island, Oniru, Lekki Phase 1, Ikate, Chevron, Ajah',
    fee: 4500,
    days: [1, 1],
  },
  {
    id: 'lagos-outer',
    label: 'Outer Lagos',
    detail: 'Ikorodu, Alimosho, Egbeda, Ikotun, Festac, Ojo, Badagry, Sangotedo, Ibeju-Lekki, Epe',
    fee: 6000,
    days: [1, 2],
  },
];

const NATIONWIDE: DeliveryOption[] = [{ id: 'nationwide', label: 'Nationwide courier', detail: 'Door delivery to any state', fee: 7500, days: [2, 5] }];

const QUOTE_NOTE = 'We will send you a shipping quote on WhatsApp within 24 hours. Shipping is paid separately.';
const INTERNATIONAL: DeliveryOption[] = [
  { id: 'dhl', label: 'DHL Express', detail: QUOTE_NOTE, fee: 0, days: [4, 7], arranged: true },
  { id: 'fedex', label: 'FedEx International', detail: QUOTE_NOTE, fee: 0, days: [5, 8], arranged: true },
  { id: 'arrange', label: 'Arrange delivery with us', detail: 'Use your own courier or forwarder. We will message you to agree the details.', fee: 0, arranged: true },
];

/** Shipping choices for an address. Pickup is offered separately (PICKUP). */
export function deliveryOptions(country: string, state = ''): DeliveryOption[] {
  if (country !== 'NG') return INTERNATIONAL;
  return state === 'Lagos' ? LAGOS : NATIONWIDE;
}
