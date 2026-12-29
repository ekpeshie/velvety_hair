import { useRef, useState, type KeyboardEvent } from 'react';
import { PRODUCTS, TEXTURES, type Product } from '../data/products';
import { Link } from '../lib/router';
import { asset } from '../lib/format';
import { ProductCard } from '../components/ProductCard';
import { HeroStage } from '../components/HeroStage';

/*
 * Home: the hero line-up, then the edit (tabs over four units), shop by texture
 * (a photo tile for each), and one editorial story block.
 */

const PROMISES = [
  { title: '100% human hair', body: 'Colour it, curl it, straighten it. It behaves like your own.' },
  { title: 'HD lace that melts', body: 'A fine, skin-toned lace that disappears on deep and warm skin.' },
  { title: 'Ready to wear', body: 'Pre-plucked hairline and bleached knots, install-ready out of the box.' },
];

const TABS: { id: string; label: string; pick: (p: Product) => boolean; to: string }[] = [
  { id: 'edit', label: 'The edit', pick: (p) => !!p.featured, to: '/shop' },
  { id: 'new', label: 'New in', pick: (p) => p.badge === 'New in', to: '/shop/new' },
  { id: 'best', label: 'Bestsellers', pick: (p) => p.badge === 'Bestseller', to: '/shop/best' },
];

/** A photo for each texture tile: the first unit of that texture that has one. */
const photoFor = (texture: string) => PRODUCTS.find((p) => p.texture === texture && p.image);

export function Home() {
  const [tab, setTab] = useState(TABS[0].id);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const current = TABS.find((t) => t.id === tab)!;
  const list = PRODUCTS.filter(current.pick).slice(0, 4);

  // Arrow keys move between tabs, as screen-reader users expect.
  const onTabKey = (e: KeyboardEvent, i: number) => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const n = (i + d + TABS.length) % TABS.length;
    setTab(TABS[n].id);
    tabRefs.current[n]?.focus();
  };

  return (
    <>
      <HeroStage />

      <section className="home-section" aria-label="Shop the collection">
        <div className="wrap-wide">
          <div className="section-row">
            <div className="home-tabs" role="tablist" aria-label="Collections">
              {TABS.map((t, i) => (
                <button
                  key={t.id}
                  ref={(el) => {
                    tabRefs.current[i] = el;
                  }}
                  id={`tab-${t.id}`}
                  className="home-tab"
                  role="tab"
                  aria-selected={tab === t.id}
                  aria-controls="tab-panel"
                  tabIndex={tab === t.id ? 0 : -1}
                  onClick={() => setTab(t.id)}
                  onKeyDown={(e) => onTabKey(e, i)}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <Link to={current.to} className="btn-square">
              Shop {current.id === 'edit' ? 'all' : current.label.toLowerCase()}
            </Link>
          </div>
          <div id="tab-panel" role="tabpanel" aria-labelledby={`tab-${tab}`}>
            <div className="grid-products">
              {list.map((p) => (
                <ProductCard key={p.slug} product={p} />
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="home-section" aria-labelledby="textures-title">
        <div className="wrap-wide">
          <div className="section-row">
            <h2 id="textures-title" className="section-label">
              Shop by texture
            </h2>
            <Link to="/shop" className="btn-square">
              Shop all
            </Link>
          </div>
          <ul className="texture-tiles">
            {TEXTURES.map((t) => {
              const photo = photoFor(t.id);
              const count = PRODUCTS.filter((p) => p.texture === t.id).length;
              return (
                <li key={t.id}>
                  <Link to={`/shop/${t.id}`} className="texture-tile">
                    <span className="texture-photo">
                      {photo?.image && <img src={asset(photo.image)} alt="" loading="lazy" style={{ objectPosition: photo.imagePosition ?? 'center' }} />}
                    </span>
                    <span className="texture-name">
                      {t.label} <span className="texture-count">{count}</span>
                    </span>
                    <span className="texture-note">{t.note}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      <section className="home-section" aria-labelledby="story-title">
        <div className="wrap-wide story">
          <div className="story-media">
            <img src={asset('images/portrait-crop.jpg')} alt="Close portrait showing the lace hairline and soft brown waves" loading="lazy" />
          </div>
          <div className="story-copy">
            <p className="section-label">Why Velvety</p>
            <h2 id="story-title" className="display-md">
              The hair does the talking.
            </h2>
            <ul className="story-list">
              {PROMISES.map((p) => (
                <li key={p.title}>
                  <strong>{p.title}</strong>
                  <span>{p.body}</span>
                </li>
              ))}
            </ul>
            <Link to="/care" className="btn-square">
              How to care for it
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
