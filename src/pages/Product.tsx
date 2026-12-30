import { useState } from 'react';
import { PRODUCTS, TEXTURES, colourChoices, densityChoices, getProduct, lengthsOf, priceFor, type Choice, type Product } from '../data/products';
import { swatchFor } from '../lib/filters';
import { Link } from '../lib/router';
import { useMoney } from '../lib/currency';
import { useCart } from '../store/cart';
import { ProductCard } from '../components/ProductCard';
import { ProductGallery } from '../components/ProductGallery';
import { ChoicePicker, LengthPicker } from '../components/LengthPicker';
import { MinusIcon, PlusIcon } from '../components/Icons';
import { NotFound } from './NotFound';

/*
 * The product page: the unit's photos on the left (a two-column grid on wide screens,
 * a swipeable gallery on phones) and a sticky column on the right with the name,
 * price, lengths, Add to bag and the details.
 */
export function ProductPage({ slug }: { slug: string }) {
  const product = getProduct(slug);
  if (!product) return <NotFound />;

  const texture = TEXTURES.find((t) => t.id === product.texture)!;
  const related = PRODUCTS.filter((p) => p.slug !== product.slug && (p.texture === product.texture || p.collection === product.collection)).slice(0, 4);

  return (
    <>
      <section className="pdp">
        <div className="pdp-media">
          <ProductGallery product={product} />
        </div>
        <div className="pdp-side">
          <nav className="crumbs" aria-label="Breadcrumb">
            <Link to="/shop">Shop</Link> <span aria-hidden="true">/</span> <Link to={`/shop/${texture.id}`}>{texture.label}</Link>
          </nav>
          <ProductInfo product={product} />
        </div>
      </section>

      {related.length > 0 && (
        <section className="home-section related" aria-labelledby="related-title">
          <div className="wrap-wide">
            <h2 id="related-title" className="section-label">
              You may also love
            </h2>
            <div className="grid-products">
              {related.map((p) => (
                <ProductCard key={p.slug} product={p} />
              ))}
            </div>
          </div>
        </section>
      )}
    </>
  );
}

function ProductInfo({ product }: { product: Product }) {
  const money = useMoney();
  const { add, setOpen } = useCart();
  const [length, setLength] = useState(product.defaultLength);
  const colours = colourChoices(product);
  const densities = densityChoices(product);
  const [colour, setColour] = useState(colours[0].name);
  const [density, setDensity] = useState(densities[0].name);
  const [qty, setQty] = useState(1);

  const lengths = lengthsOf(product);
  const price = priceFor(product, length, colour, density) ?? priceFor(product, product.defaultLength)!;
  const texture = TEXTURES.find((t) => t.id === product.texture)!;
  // "+₦20,000" next to a choice that costs more than the cheapest one
  const base = (cs: Choice[]) => Math.min(...cs.map((c) => c.extra));
  const note = (c: Choice, cs: Choice[]) => (c.extra > base(cs) ? `+${money(c.extra - base(cs))}` : undefined);

  const addToBag = () => {
    add({ slug: product.slug, length, colour, density }, qty);
    setOpen(true);
  };

  return (
    <div className="pdp-info">
      {product.badge && <span className={`badge badge-inline ${product.badge === 'New in' ? 'badge-dark' : 'badge-light'}`}>{product.badge}</span>}
      <h1 className="pdp-name">{product.name}</h1>
      <p className="pdp-sub">
        {texture.label} · {product.lace} · {density} · {colour}
      </p>
      <p className="pdp-price" aria-live="polite">
        {money(price)}
      </p>
      <p className="pdp-blurb">{product.blurb}</p>

      <div className="pdp-field">
        <p className="pdp-label" id="pdp-length">
          Length <span>{length} inch</span>
        </p>
        <LengthPicker lengths={lengths} value={length} onChange={setLength} label={`${product.name} length`} className="pdp-lengths" />
      </div>

      {colours.length > 1 && (
        <div className="pdp-field">
          <p className="pdp-label">
            Colour <span>{colour}</span>
          </p>
          <ChoicePicker
            options={colours.map((c) => ({ value: c.name, label: c.name, swatch: swatchFor(c.name), note: note(c, colours) }))}
            value={colour}
            onChange={setColour}
            label={`${product.name} colour`}
          />
        </div>
      )}

      {densities.length > 1 && (
        <div className="pdp-field">
          <p className="pdp-label">
            Density <span>{density}</span>
          </p>
          <ChoicePicker
            options={densities.map((d) => ({ value: d.name, label: d.name, note: note(d, densities) }))}
            value={density}
            onChange={setDensity}
            label={`${product.name} density`}
          />
        </div>
      )}

      <div className="pdp-buy">
        <div className="qty-sq" role="group" aria-label="Quantity">
          <button type="button" onClick={() => setQty(Math.max(1, qty - 1))} aria-label="Decrease quantity" disabled={qty === 1}>
            <MinusIcon size={18} />
          </button>
          <span aria-live="polite">{qty}</span>
          <button type="button" onClick={() => setQty(Math.min(10, qty + 1))} aria-label="Increase quantity" disabled={qty === 10}>
            <PlusIcon size={18} />
          </button>
        </div>
        <button type="button" className="btn-buy" onClick={addToBag}>
          Add to bag <span aria-hidden="true">·</span> {money(price * qty)}
        </button>
      </div>

      <div className="pdp-acc">
        <details className="acc" open>
          <summary>Details</summary>
          <dl className="specs">
            <div>
              <dt>Texture</dt>
              <dd>{texture.label}</dd>
            </div>
            <div>
              <dt>Lace</dt>
              <dd>{product.lace}</dd>
            </div>
            <div>
              <dt>Density</dt>
              <dd>{densities.map((d) => d.name).join(', ')}</dd>
            </div>
            <div>
              <dt>{colours.length > 1 ? 'Colours' : 'Colour'}</dt>
              <dd>{colours.map((c) => c.name).join(', ')}</dd>
            </div>
            <div>
              <dt>Lengths</dt>
              <dd>
                {lengths[0]} to {lengths[lengths.length - 1]} inch
              </dd>
            </div>
            <div>
              <dt>Hair</dt>
              <dd>100% human hair</dd>
            </div>
          </dl>
        </details>
        <details className="acc">
          <summary>Care</summary>
          <p>
            Wash in cool water with a sulphate-free shampoo and conditioner. Detangle from the ends up with a wide-tooth comb. Air-dry on a stand and keep heat under
            180°C. <Link to="/care">The full care guide</Link>
          </p>
        </details>
        <details className="acc">
          <summary>Delivery and returns</summary>
          <p>
            Lagos delivery by dispatch rider, usually the next working day; nationwide by courier in 2 to 5 working days; or collect from our Lagos studio. We also ship
            to the UK, the US and Canada with DHL Express or FedEx, quoted after you order. Unworn units with the lace uncut can be returned within 7 days. (Sample
            policy: set your own.)
          </p>
        </details>
      </div>
    </div>
  );
}
