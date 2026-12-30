# Velvety Hairs store: notes for Claude Code

React 18 + TypeScript + Vite. No UI library, no router library, no CSS framework.

## Commands
- `npm run dev`: dev server
- `npm run build`: type-check, build, then prerender every public page to HTML (must pass before you finish)
- `npm run build:preview`: hash-routed build for static previews

## Conventions
- Brand tokens are CSS variables at the top of `src/styles.css`. Use them; do not add raw hex values elsewhere.
- Type: Cormorant Garamond italic 500 for headlines (`.display`, `.h1`, `.h2`), Inter for everything else. The script face lives only in the logo images.
- Look: light and airy (inspired by regrocery.co). White page (`--paper`); blush only as an accent (photo tiles, the announcement bar, selected states, the checkout summary). Cocoa (`--cocoa`) for headings, links, prices and product names; espresso for body text. The footer is pale blush with an original hand-drawn hair illustration (`FooterArt`); there are no solid colour blocks. Product grids follow a Glossier-like feel: square photos on `--tile` (`--radius-tile` is 0), a flat `.badge` on the photo, then name, a grey subtitle, the chosen length's price, length buttons and a full-width `.card-add` button. Square controls (`.len`, `.card-add`, `.btn-square`) have a heavier right and bottom edge; pill buttons stay for page-level calls to action. The header uses small uppercase links with text utilities (currency, Bag (n)). The product page puts the photos edge to edge on the left (a two-column grid on wide screens, the swipeable `ProductGallery` on phones) and a sticky column on the right: badge, sans name, grey details line, price, `LengthPicker`, square quantity box and the solid `.btn-buy`, then uppercase `Details` / `Care` / `Delivery and returns` sections. Length buttons everywhere come from `src/components/LengthPicker.tsx`. Home sections and product grids use `.wrap-wide` (lined up with the header), a `.section-row` with a small uppercase `.section-label` or tabs on the left and a `.btn-square` on the right; textures are photo tiles (`.texture-tiles`). Checkout, the bag drawer and the order page are square too: floating-label fields, a square Ship / Pickup switch and method list, uppercase `.co-h` section titles, and `.btn-buy` for Pay now and Checkout.
- Eyebrow labels: `.eyebrow` (12px, 600, uppercase, wide tracking). Use sparingly: only to name a page above a poetic headline.
- Buttons are pills: `.btn`, `.btn-primary`, `.btn-ghost`. One primary per view.
- Copy voice: warm, short, sentence case. No em-dashes. No exclamation marks.
- Navigation: use `Link` and `navigate` from `src/lib/router.tsx`, never raw `<a href="/...">` for internal links.
- Prices are whole naira numbers. Anything charged (checkout, order, Paystack) is shown in naira with `money()` from `src/lib/format.ts`. Browsing prices (cards, product page, line-up, bag) use `useMoney()` from `src/lib/currency.tsx`, which follows the shopper's chosen currency (NGN, GBP, USD, CAD). Payment is always taken in naira.
- Delivery options and fees live in `deliveryOptions()` and `PICKUP` in `src/data/products.ts`: three Lagos zones, a nationwide courier for other states, and DHL / FedEx / arrange-with-us abroad, which are quoted after the order and never charged online. We ship only to the countries in `SHIPPING_COUNTRIES` (`src/data/countries.ts`: Nigeria, UK, US, Canada). The server (`api/_lib/pricing.ts`) prices orders from the same code, so change fees there only. Lagos and nationwide fees are starter values to confirm with the rider and courier.
- Asset URLs go through `asset()` so both build modes work.
- SEO: every public page is prerendered at build time (`src/entry-server.tsx` + `scripts/prerender.mjs`) and served by Vercel with `cleanUrls`. Titles, descriptions, canonicals, share tags and JSON-LD come from `metaFor()` in `src/lib/seo.ts`; a new public page needs an entry there and in `publicPaths()` (which also feeds `sitemap.xml`). Code that runs while rendering must not touch `window`, `document` or `localStorage` without a `typeof window` guard (Node has its own `navigator`, so do not test that).
- Accessibility: real buttons and labels, 44px touch targets, visible focus, text contrast 4.5:1.

## Catalogue and the shop admin
- The catalogue is plain JSON between `// catalogue:start` and `// catalogue:end` in `src/data/products.ts`. The shop admin (`/admin`, `src/pages/Admin.tsx` + `api/admin.ts`) rewrites that block and commits it, with any new photos, straight to `main` on GitHub. Keep it valid JSON and keep the markers.
- Because the admin commits to `main`, `main` can move on without you: fetch and merge `origin/main` into your branch before pushing, never force-push over it.

- Colours and densities: a product has a standard `colour` and `density`, plus optional `colours` / `densities` lists of `{ name, extra }` (standard first, `extra` in naira). Always price with `priceFor()` and read choices with `colourChoices()` / `densityChoices()` from `src/data/products.ts`; bag lines carry `colour` and `density`, and `api/_lib/pricing.ts` refuses a choice that is not on offer. Choice buttons come from `ChoicePicker` in `src/components/LengthPicker.tsx`; swatches from `swatchFor()` (matched by keyword).

## Orders
- Paid orders are saved to Upstash Redis (`api/_lib/orders.ts`; env `KV_REST_API_URL` / `KV_REST_API_TOKEN` from Vercel Storage) by both `api/verify.ts` and `api/paystack-webhook.ts`, idempotently (`SET NX`). The admin's Orders tab (`src/pages/AdminOrders.tsx`, `api/orders.ts`) lists them and sets their status. Customer details never go to GitHub.

## Not done yet (good next tasks)
- Email receipts to customers; order export
- Real product photos and a multi-image gallery on the product page
- Install booking flow
