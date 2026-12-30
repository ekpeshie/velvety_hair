# Velvety Hairs store

An e-commerce storefront for Velvety Hairs, built with React, TypeScript and Vite.

- Home, shop (filter by texture, sort by price), product pages with length-based pricing
- Bag drawer that remembers items in the browser
- Checkout with Nigerian states, delivery options and Paystack payment
- Wig care and FAQ pages
- Brand system: espresso, cocoa, blush and rose-gold; Cormorant Garamond and Inter

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # production build in dist/
```

`npm run dev` serves the shop only. To run the payment check (`api/`) locally too, use `npx vercel dev`.

## Go live checklist

1. **Products.** Edit `src/data/products.ts`. Every name, price, spec and policy there is sample content.
2. **Photos.** Put product photos in `public/images/`. On each product, set `image` to the main photo and list more angles of the same unit (sides, back, close-ups) in `images`, e.g. `images: ['images/body-wave-side.jpg', 'images/body-wave-back.jpg']`. The product page shows them as a swipeable gallery with thumbnails. Products without a photo show brand texture artwork.
3. **Delivery fees.** Set them in `src/data/products.ts`: the three Lagos zones (and the areas each covers), the nationwide courier, and studio pickup. The Lagos and nationwide fees there are starter values: confirm them with your dispatch rider and courier. Abroad (UK, US and Canada only, see `src/data/countries.ts`) shipping is quoted on WhatsApp after the order.
4. **Payments.** Add two environment variables to the Vercel project (Settings, Environment Variables, for Production and Preview), then redeploy:
   - `VITE_PAYSTACK_PUBLIC_KEY`: your Paystack public key (`pk_test_...` while testing, `pk_live_...` when live). Without it, checkout runs in demo mode and takes no money.
   - `PAYSTACK_SECRET_KEY`: your Paystack secret key (`sk_test_...` / `sk_live_...`). Server only; never put it in a `VITE_` variable or in the code.
5. **International shoppers.** A switcher in the header shows prices in naira, pounds, US dollars or Canadian dollars, using daily rates from `api/rates.ts` (ExchangeRate-API, no key needed). Payment is always taken in naira; checkout shows the approximate amount in the shopper's currency. Ask Paystack to enable international cards on your account if it is not already on.
6. **How payment is checked.** After the Paystack popup says paid, checkout calls `api/verify.ts`, a Vercel function. It asks Paystack, using the secret key, whether that reference really succeeded, and checks the amount against the prices in `src/data/products.ts`. Only then does the customer see a confirmed order. Each payment carries the items, delivery method, address and notes, so every order is visible in the Paystack dashboard. Still to do: store orders in a database, and add a Paystack webhook so a payment is recorded even if the customer closes the page before confirmation.
7. **WhatsApp order alerts.** `api/paystack-webhook.ts` sends each paid order to your WhatsApp the moment Paystack confirms it, even if the customer closed the page. Set it up once: (1) add +34 611 01 16 37 (CallMeBot) to your contacts and send it `I allow callmebot to send me messages` on WhatsApp; it replies with an API key. (2) In Vercel, add `WHATSAPP_ALERT_PHONE` (your number with country code, e.g. +2348012345678) and `CALLMEBOT_API_KEY`. (3) In Paystack, Settings, API Keys & Webhooks, set the webhook URL to `https://www.velvetyhairs.store/api/paystack-webhook`, in Test mode and again in Live mode.
8. **Newsletter.** Wire the footer form in `src/components/Footer.tsx` to your email tool.
9. **Search and sharing.** Every public page is built as real HTML with its own title, description, share image and structured data (`src/lib/seo.ts`), plus `sitemap.xml` and `robots.txt`. Add the site to Google Search Console and submit `https://www.velvetyhairs.store/sitemap.xml`.
10. **Policies.** Replace the sample delivery and returns text in `src/pages/Product.tsx` and `src/pages/Info.tsx`.
11. **Deploy.** Vercel or Netlify. `vercel.json` and `public/_redirects` already send every path to `index.html`.

## Adding or changing a product

**The easy way: the shop admin.** Each wig can come in several colours and densities, each with an extra price (or ₦0); shoppers pick them on the product page next to the length. Go to `https://www.velvetyhairs.store/admin`, sign in with your admin password, and use **Add a wig**, **Edit** or **Remove**. You can upload photos from your phone or computer; they are resized automatically. Saving updates the live site in about a minute.

Set it up once:

1. **Make a GitHub key** so the site can save to your repository. On github.com: your photo > **Settings** > **Developer settings** > **Personal access tokens** > **Fine-grained tokens** > **Generate new token**. Give it a name (e.g. "Velvety shop admin"), set an expiry (up to a year; put a reminder in your calendar), under **Repository access** choose **Only select repositories** and pick `velvety_hair`, and under **Permissions > Repository permissions** set **Contents** to **Read and write**. Generate it and copy it.
2. **In Vercel** (project > Settings > Environment Variables, Production only), add:
   - `GITHUB_TOKEN`: the key from step 1 (type: Secret)
   - `GITHUB_REPO`: `ekpeshie/velvety_hair`
   - `ADMIN_PASSWORD`: a password of at least 10 characters that only you know (type: Secret)
3. **Redeploy** (Deployments > the newest one > Redeploy) so the site picks up the new settings.

The admin page is not linked anywhere and is kept out of search, but anyone with the password can change the shop, so keep it private. If the key expires, saving shows an error: make a new key and replace `GITHUB_TOKEN`.

**By hand on GitHub** (or if you prefer):


Every wig lives in one file, `src/data/products.ts` (as plain JSON between the `catalogue:start` and `catalogue:end` lines, so keep double quotes and no trailing commas), and its photos live in `public/images/`. Change them on GitHub and the live site rebuilds itself in about a minute.

**1. Upload the photos.** On github.com, open the repository, go into `public/images`, choose **Add file > Upload files**, drop in the photos and **Commit changes**. Use short names with no spaces, like `silky-straight-front.jpg`, `silky-straight-side.jpg`. Portrait photos (4:5, about 1600 x 2000 px) on a plain background look best. Keep each under about 400 KB.

**2. Add the wig.** Open `src/data/products.ts`, click the pencil (Edit), and copy an existing block inside `PRODUCTS` (from `{` to `},`). Paste it below and change the values. The example below has comments for explanation; in the file, use double quotes and leave the comments out:

```ts
  {
    slug: 'silky-straight',            // its web address: /product/silky-straight (lowercase, hyphens)
    name: 'Silky Straight',
    collection: 'The Signature Collection', // a new name here adds a new collection to the shop list
    texture: 'straight',               // one of: straight, body-wave, deep-wave, water-wave, curly, bob
    lace: '13×4 HD frontal',
    density: '200%',
    colour: 'Natural black',           // the standard colour
    // optional: let shoppers choose. Standard first; extra is what it adds in naira (0 = same price)
    colours: [{ name: 'Natural black', extra: 0 }, { name: 'Honey blonde 613', extra: 15000 }],
    densities: [{ name: '200%', extra: 0 }, { name: '250%', extra: 20000 }],
    prices: { 16: 150000, 20: 172000, 24: 198000 }, // length in inches: price in naira, no commas
    defaultLength: 20,                 // must be one of the lengths above
    image: 'images/silky-straight-front.jpg',
    images: ['images/silky-straight-side.jpg', 'images/silky-straight-back.jpg'], // optional, more angles
    imagePosition: 'center 30%',       // optional, which part of the photo to keep when cropped
    badge: 'New in',                   // optional: 'New in' or 'Bestseller'
    blurb: 'One or two warm, short sentences about the wig.',
    featured: true,                    // optional: show it in The edit on the home page
  },
```

Then **Commit changes**. The wig appears in the shop, its texture and collection, the filters, search results and the sitemap.

**To change a price or details**, edit the values in that wig's block the same way. **To remove a wig**, delete its block.

If the site does not update, open the project in Vercel, go to Deployments, and look at the newest one: a red Error usually means a missing comma or quote in `products.ts`. Fix it the same way and commit again.

## Orders

Every paid order is saved to a private database and listed in the shop admin under **Orders** (`/admin`, then the Orders tab): customer, phone with a WhatsApp link, items, delivery, address and notes, with a status you move along (New, Packed, Sent, Delivered, Cancelled). Test payments are marked Test. Customer details are never stored on GitHub.

Set it up once: in Vercel, open the project > **Storage** > **Create Database** > **Upstash for Redis** (the free plan is plenty), connect it to this project for Production, then redeploy. That adds `KV_REST_API_URL` and `KV_REST_API_TOKEN` for you. Orders paid before this is set up are not saved (they are still in your Paystack dashboard).

Orders are saved twice over: by Paystack's webhook (even if the customer closes the page) and when the customer's browser confirms the payment. The same order is never stored twice.

## Structure

```
src/
  data/products.ts      catalogue, textures, delivery options
  store/cart.tsx        bag state (React context + localStorage)
  lib/router.tsx        small router (path URLs; hash mode for previews)
  lib/paystack.ts       Paystack inline checkout
  lib/orders.ts         last order for the confirmation page
  components/           Header, Footer, CartDrawer, HeroStage, ProductCard, ProductGallery, FilterDock, TextureArt, Icons
  lib/filters.ts        shop filters: options, matching, sorting
  lib/seo.ts            page titles, descriptions, share tags, structured data
  entry-server.tsx      renders a page to HTML at build time
scripts/prerender.mjs   writes each page, sitemap.xml and robots.txt into dist/
  pages/                Home, Shop, Product, Checkout, Order, Info (care + FAQ), NotFound
  styles.css            all styles, brand tokens at the top
api/
  verify.ts             confirms a payment with Paystack (Vercel function)
  rates.ts              daily exchange rates for showing prices abroad
  paystack-webhook.ts   sends each paid order to the shop's WhatsApp
  admin.ts              the shop admin: reads and saves the catalogue on GitHub
  orders.ts             the shop admin's Orders tab: lists orders, changes their status
  _lib/pricing.ts       prices a bag from the catalogue
```

## Preview build

`npm run build:preview` makes a hash-routed build in `dist-preview/` that runs from any folder or static host without rewrites.
