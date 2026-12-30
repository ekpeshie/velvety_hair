import { useState } from 'react';
import { TEXTURES, colourChoices, densityChoices, lengthsOf, priceFor, type Product } from '../data/products';
import { useCart } from '../store/cart';
import { Link } from '../lib/router';
import { asset } from '../lib/format';
import { useMoney } from '../lib/currency';
import { TextureArt } from './TextureArt';
import { LengthPicker } from './LengthPicker';

export function ProductImage({ product, eager }: { product: Product; eager?: boolean }) {
  return product.image ? (
    <img
      src={asset(product.image)}
      alt={`${product.name} unit, ${product.colour.toLowerCase()}`}
      style={{ objectPosition: product.imagePosition ?? 'center' }}
      loading={eager ? 'eager' : 'lazy'}
    />
  ) : (
    <TextureArt texture={product.texture} ground={product.artGround} label={`${product.name} texture artwork`} />
  );
}

/** Short line under the name, e.g. "Body wave · 13×4 frontal". */
const subtitle = (p: Product) => {
  const n = colourChoices(p).length;
  return `${TEXTURES.find((t) => t.id === p.texture)?.label ?? ''} · ${n > 1 ? `${n} colours` : p.lace.replace(' HD ', ' ')}`;
};

/*
 * A unit in a grid: photo (with its badge), name, a short line, the price of the
 * chosen length, the lengths to choose from, and Add to bag.
 */
export function ProductCard({ product }: { product: Product }) {
  const money = useMoney();
  const { add } = useCart();
  const lengths = lengthsOf(product);
  const [length, setLength] = useState(product.defaultLength);
  const [added, setAdded] = useState(false);
  const href = `/product/${product.slug}`;

  const addToBag = () => {
    add({ slug: product.slug, length, colour: colourChoices(product)[0].name, density: densityChoices(product)[0].name }, 1);
    setAdded(true);
    window.setTimeout(() => setAdded(false), 1800);
  };

  return (
    <article className="card">
      {/* the photo repeats the name link for mouse and touch; keyboards and screen readers use the name */}
      <Link to={href} className="card-media" tabIndex={-1} aria-hidden="true">
        <ProductImage product={product} />
        {product.badge && <span className={`badge ${product.badge === 'New in' ? 'badge-dark' : 'badge-light'}`}>{product.badge}</span>}
      </Link>
      <div className="card-body">
        <h3 className="card-title">
          <Link to={href} className="card-link">
            {product.name}
          </Link>
        </h3>
        <p className="card-sub">{subtitle(product)}</p>
        <p className="price" aria-live="polite">
          {money(priceFor(product, length)!)}
        </p>
        <LengthPicker lengths={lengths} value={length} onChange={setLength} label={`${product.name} length`} />
        <button type="button" className={`card-add ${added ? 'is-added' : ''}`} onClick={addToBag} aria-label={`Add ${product.name}, ${length} inch, to bag`}>
          {added ? 'Added to bag' : 'Add to bag'}
        </button>
        <span className="sr-only" aria-live="polite">
          {added ? `${product.name}, ${length} inch, added to your bag` : ''}
        </span>
      </div>
    </article>
  );
}
