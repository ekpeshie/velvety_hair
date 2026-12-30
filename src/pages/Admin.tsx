import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import { TEXTURES, colourChoices, densityChoices, type Product, type Texture } from '../data/products';
import { asset, money } from '../lib/format';
import { AdminOrders } from './AdminOrders';

/*
 * The shop admin (/admin): add, edit and remove wigs with a form instead of editing
 * code. Saving goes through /api/admin, which writes the catalogue to GitHub; Vercel
 * then rebuilds the live site in about a minute. Kept out of search (noindex) and
 * protected by ADMIN_PASSWORD.
 */

type Photo = { path: string; preview: string; data?: string };
type Row = { length: string; price: string };
type ChoiceRow = { name: string; extra: string };
type Draft = {
  originalSlug: string | null;
  slug: string;
  slugTouched: boolean;
  name: string;
  collection: string;
  newCollection: string;
  texture: Texture;
  lace: string;
  densities: ChoiceRow[];
  colours: ChoiceRow[];
  rows: Row[];
  defaultLength: string;
  badge: '' | 'New in' | 'Bestseller';
  blurb: string;
  featured: boolean;
  imagePosition: string;
  photos: Photo[];
};

const NEW = '__new__';
const PW_KEY = 'velvety-admin';
const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 60);

const blank = (collection: string): Draft => ({
  originalSlug: null,
  slug: '',
  slugTouched: false,
  name: '',
  collection,
  newCollection: '',
  texture: 'straight',
  lace: '13×4 HD frontal',
  densities: [{ name: '200%', extra: '0' }],
  colours: [{ name: 'Natural black', extra: '0' }],
  rows: [
    { length: '18', price: '' },
    { length: '22', price: '' },
    { length: '26', price: '' },
  ],
  defaultLength: '22',
  badge: 'New in',
  blurb: '',
  featured: false,
  imagePosition: 'center 30%',
  photos: [],
});

const fromProduct = (p: Product): Draft => ({
  originalSlug: p.slug,
  slug: p.slug,
  slugTouched: true,
  name: p.name,
  collection: p.collection,
  newCollection: '',
  texture: p.texture,
  lace: p.lace,
  densities: densityChoices(p).map((c) => ({ name: c.name, extra: String(c.extra) })),
  colours: colourChoices(p).map((c) => ({ name: c.name, extra: String(c.extra) })),
  rows: Object.entries(p.prices)
    .sort((a, b) => Number(a[0]) - Number(b[0]))
    .map(([length, price]) => ({ length, price: String(price) })),
  defaultLength: String(p.defaultLength),
  badge: p.badge ?? '',
  blurb: p.blurb,
  featured: !!p.featured,
  imagePosition: p.imagePosition ?? 'center',
  photos: [p.image, ...(p.images ?? [])].filter(Boolean).map((path) => ({ path: path!, preview: asset(path!) })),
});

/** Form rows to { name, extra } for the server; blank rows are left out. */
const toChoices = (rows: ChoiceRow[]) =>
  rows.filter((r) => r.name.trim()).map((r) => ({ name: r.name.trim(), extra: Number(r.extra.replace(/[^\d]/g, '') || 0) }));

/** Shrink a photo to at most 1600px on its long side, as a JPEG, before it is uploaded. */
function shrink(file: File): Promise<{ data: string; preview: string }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, 1600 / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
      URL.revokeObjectURL(url);
      resolve({ data: dataUrl.split(',')[1], preview: dataUrl });
    };
    img.onerror = () => reject(new Error('That file is not a photo we can read.'));
    img.src = url;
  });
}

export function Admin() {
  const [password, setPassword] = useState(() => {
    try {
      return sessionStorage.getItem(PW_KEY) ?? '';
    } catch {
      return '';
    }
  });
  const [typed, setTyped] = useState('');
  const [products, setProducts] = useState<Product[] | null>(null);
  const [sha, setSha] = useState('');
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [view, setView] = useState<'wigs' | 'orders'>('wigs');

  const call = async (init?: RequestInit, pw = password) => {
    const res = await fetch('/api/admin', { ...init, headers: { 'content-type': 'application/json', 'x-admin-password': pw } });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error(data.error ?? 'Something went wrong. Try again.'), { status: res.status });
    return data;
  };

  const load = async (pw = password) => {
    setBusy(true);
    setError('');
    try {
      const data = await call(undefined, pw);
      setProducts(data.products);
      setSha(data.sha);
      setPassword(pw);
      try {
        sessionStorage.setItem(PW_KEY, pw);
      } catch {
        /* the password just will not be remembered in this tab */
      }
    } catch (err) {
      if ((err as { status?: number }).status === 401) {
        setPassword('');
        try {
          sessionStorage.removeItem(PW_KEY);
        } catch {
          /* ignore */
        }
      }
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (password) load(password);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, with a remembered password
  }, []);

  const collections = useMemo(() => [...new Set((products ?? []).map((p) => p.collection))], [products]);
  const laces = useMemo(() => [...new Set((products ?? []).map((p) => p.lace))], [products]);
  const colours = useMemo(() => [...new Set((products ?? []).flatMap((p) => colourChoices(p).map((c) => c.name)))], [products]);
  const densityNames = useMemo(() => [...new Set((products ?? []).flatMap((p) => densityChoices(p).map((c) => c.name)))], [products]);

  if (!password || !products) {
    return (
      <section className="admin">
        <div className="admin-login">
          <p className="section-label">Shop admin</p>
          <h1 className="h1">Sign in</h1>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              load(typed);
            }}
          >
            <div className="fl">
              <input id="admin-pw" type="password" autoComplete="current-password" placeholder=" " value={typed} onChange={(e) => setTyped(e.target.value)} />
              <label htmlFor="admin-pw">Admin password</label>
            </div>
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            <button className="btn-buy" type="submit" disabled={busy || !typed}>
              {busy ? 'Opening…' : 'Open the admin'}
            </button>
          </form>
        </div>
      </section>
    );
  }

  const remove = async (p: Product) => {
    if (!window.confirm(`Remove ${p.name} from the shop? Its photos stay in the repository.`)) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const data = await call({ method: 'POST', body: JSON.stringify({ action: 'delete', baseSha: sha, slug: p.slug }) });
      setProducts(data.products);
      setSha(data.sha);
      setNotice(`${p.name} is removed. The live site updates in about a minute.`);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const tabs = (
    <div className="home-tabs admin-tabs" role="group" aria-label="Shop admin">
      {(['wigs', 'orders'] as const).map((v) => (
        <button key={v} type="button" className="home-tab" aria-pressed={view === v} onClick={() => setView(v)}>
          {v === 'wigs' ? 'Wigs' : 'Orders'}
        </button>
      ))}
    </div>
  );

  if (view === 'orders') {
    return (
      <section className="admin">
        <div className="wrap-wide">
          {tabs}
          <div className="section-row">
            <h1 className="h1">Orders</h1>
          </div>
          <AdminOrders password={password} />
        </div>
      </section>
    );
  }

  if (!draft) {
    return (
      <section className="admin">
        <div className="wrap-wide">
          {tabs}
          <div className="section-row">
            <h1 className="h1">Your wigs</h1>
            <button className="btn-buy" type="button" onClick={() => setDraft(blank(collections[0] ?? 'The Signature Collection'))}>
              Add a wig
            </button>
          </div>
          {notice && (
            <p className="admin-notice" role="status">
              {notice}
            </p>
          )}
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <ul className="admin-list">
            {products.map((p) => (
              <li key={p.slug}>
                <span className="admin-thumb">{p.image && <img src={asset(p.image)} alt="" />}</span>
                <span className="admin-item">
                  <strong>{p.name}</strong>
                  <span className="muted small">
                    {p.collection} · from {money(Math.min(...Object.values(p.prices)))}
                    {p.badge ? ` · ${p.badge}` : ''}
                  </span>
                </span>
                <span className="admin-actions">
                  <button className="btn-square" type="button" onClick={() => setDraft(fromProduct(p))}>
                    Edit
                  </button>
                  <button className="text-btn" type="button" onClick={() => remove(p)} disabled={busy}>
                    Remove
                  </button>
                </span>
              </li>
            ))}
          </ul>
          <p className="muted small">Changes go live about a minute after you save. Photos you remove from a wig stay in the repository.</p>
        </div>
      </section>
    );
  }

  const d = draft;
  const set = (patch: Partial<Draft>) => setDraft({ ...d, ...patch });
  const setName = (name: string) => set({ name, ...(d.slugTouched ? {} : { slug: slugify(name) }) });

  const addPhotos = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    const fresh = d.photos.filter((p) => p.data).length;
    if (fresh + files.length > 6) {
      setError('Add at most 6 new photos at a time. Save, then add more.');
      return;
    }
    setError('');
    const base = d.slug || slugify(d.name) || 'wig';
    const added: Photo[] = [];
    for (const f of files) {
      try {
        const { data, preview } = await shrink(f);
        added.push({ path: `images/${base}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}.jpg`, preview, data });
      } catch (err) {
        setError((err as Error).message);
      }
    }
    set({ photos: [...d.photos, ...added] });
  };

  const move = (i: number, by: number) => {
    const photos = d.photos.slice();
    const [p] = photos.splice(i, 1);
    photos.splice(i + by, 0, p);
    set({ photos });
  };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    const prices: Record<string, number> = {};
    for (const r of d.rows) {
      if (!r.length.trim() && !r.price.trim()) continue;
      prices[r.length.trim()] = Number(r.price.replace(/[^\d]/g, ''));
    }
    const product = {
      slug: d.slug,
      name: d.name,
      collection: d.collection === NEW ? d.newCollection : d.collection,
      texture: d.texture,
      lace: d.lace,
      densities: toChoices(d.densities),
      colours: toChoices(d.colours),
      prices,
      defaultLength: Number(d.defaultLength),
      badge: d.badge || undefined,
      blurb: d.blurb,
      featured: d.featured,
      imagePosition: d.imagePosition,
      photos: d.photos.map((p) => p.path),
    };
    const uploads = d.photos.filter((p) => p.data).map((p) => ({ path: p.path, data: p.data }));
    setBusy(true);
    try {
      const data = await call({ method: 'POST', body: JSON.stringify({ action: 'save', baseSha: sha, originalSlug: d.originalSlug, product, uploads }) });
      setProducts(data.products);
      setSha(data.sha);
      setDraft(null);
      setNotice(`${d.name} is saved. The live site updates in about a minute.`);
      window.scrollTo({ top: 0 });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const lengths = d.rows.map((r) => r.length.trim()).filter(Boolean);

  /** The colour or density list: name, extra price, standard first. */
  const choiceRows = (key: 'colours' | 'densities', what: string, example: string, suggestions: string[]) => {
    const rows = d[key];
    const put = (next: ChoiceRow[]) => set({ [key]: next } as Partial<Draft>);
    return (
      <fieldset className="admin-block">
        <legend className="co-h">{what === 'colour' ? 'Colours' : 'Densities'}</legend>
        <p className="muted small admin-hint">
          The first {what} is the standard one, shown first on the site. Add an extra price if a {what} costs more, or leave it at 0.
        </p>
        <datalist id={`a-${key}-list`}>
          {suggestions.map((n) => (
            <option key={n} value={n} />
          ))}
        </datalist>
        <div className="admin-rows">
          {rows.map((r, i) => (
            <div className="admin-row admin-choice" key={i}>
              <div className="fl">
                <input
                  id={`a-${key}-${i}`}
                  list={`a-${key}-list`}
                  placeholder=" "
                  value={r.name}
                  onChange={(e) => put(rows.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))}
                />
                <label htmlFor={`a-${key}-${i}`}>{i === 0 ? `Standard ${what}, e.g. ${example}` : `${what[0].toUpperCase()}${what.slice(1)}`}</label>
              </div>
              <div className="fl">
                <input
                  id={`a-${key}-x-${i}`}
                  inputMode="numeric"
                  placeholder=" "
                  value={r.extra}
                  onChange={(e) => put(rows.map((x, j) => (j === i ? { ...x, extra: e.target.value } : x)))}
                />
                <label htmlFor={`a-${key}-x-${i}`}>Extra (₦)</label>
              </div>
              {i > 0 ? (
                <button className="text-btn" type="button" onClick={() => put([r, ...rows.filter((_, j) => j !== i)])}>
                  Make standard
                </button>
              ) : (
                <span className="muted small">Standard</span>
              )}
              <button className="text-btn" type="button" onClick={() => put(rows.filter((_, j) => j !== i))} disabled={rows.length === 1}>
                Remove
              </button>
            </div>
          ))}
        </div>
        <button className="btn-square" type="button" onClick={() => put([...rows, { name: '', extra: '0' }])}>
          Add a {what}
        </button>
      </fieldset>
    );
  };

  return (
    <section className="admin">
      <form className="wrap-wide admin-form" onSubmit={save} noValidate>
        <div className="section-row">
          <div>
            <p className="section-label">Shop admin</p>
            <h1 className="h1">{d.originalSlug ? `Edit ${d.name || 'wig'}` : 'Add a wig'}</h1>
          </div>
          <button className="btn-square" type="button" onClick={() => setDraft(null)}>
            Back to your wigs
          </button>
        </div>

        <fieldset className="admin-block">
          <legend className="co-h">The basics</legend>
          <div className="co-row">
            <div className="fl">
              <input id="a-name" placeholder=" " value={d.name} onChange={(e) => setName(e.target.value)} />
              <label htmlFor="a-name">Name, e.g. Silky Straight</label>
            </div>
            <div className="fl">
              <input
                id="a-slug"
                placeholder=" "
                value={d.slug}
                readOnly={!!d.originalSlug}
                onChange={(e) => set({ slug: slugify(e.target.value), slugTouched: true })}
              />
              <label htmlFor="a-slug">Web address: /product/…</label>
            </div>
          </div>
          <div className="co-row">
            <div className="fl fl-select">
              <select id="a-collection" value={d.collection} onChange={(e) => set({ collection: e.target.value })}>
                {collections.map((c) => (
                  <option key={c}>{c}</option>
                ))}
                <option value={NEW}>A new collection…</option>
              </select>
              <label htmlFor="a-collection">Collection</label>
            </div>
            {d.collection === NEW ? (
              <div className="fl">
                <input id="a-newcol" placeholder=" " value={d.newCollection} onChange={(e) => set({ newCollection: e.target.value })} />
                <label htmlFor="a-newcol">New collection name</label>
              </div>
            ) : (
              <div className="fl fl-select">
                <select id="a-texture" value={d.texture} onChange={(e) => set({ texture: e.target.value as Texture })}>
                  {TEXTURES.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </select>
                <label htmlFor="a-texture">Texture</label>
              </div>
            )}
          </div>
          {d.collection === NEW && (
            <div className="fl fl-select">
              <select id="a-texture" value={d.texture} onChange={(e) => set({ texture: e.target.value as Texture })}>
                {TEXTURES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
              <label htmlFor="a-texture">Texture</label>
            </div>
          )}
          <div className="admin-narrow-wide">
            <div className="fl">
              <input id="a-lace" list="a-laces" placeholder=" " value={d.lace} onChange={(e) => set({ lace: e.target.value })} />
              <label htmlFor="a-lace">Lace</label>
              <datalist id="a-laces">
                {laces.map((l) => (
                  <option key={l} value={l} />
                ))}
              </datalist>
            </div>
          </div>
          <div className="fl">
            <textarea id="a-blurb" rows={3} placeholder=" " value={d.blurb} onChange={(e) => set({ blurb: e.target.value })} />
            <label htmlFor="a-blurb">Description: one or two warm, short sentences</label>
          </div>
        </fieldset>

        <fieldset className="admin-block">
          <legend className="co-h">Lengths and prices</legend>
          <p className="muted small admin-hint">Prices in naira, whole numbers. The standard length is selected first on the site.</p>
          <div className="admin-rows">
            {d.rows.map((r, i) => (
              <div className="admin-row" key={i}>
                <div className="fl">
                  <input
                    id={`a-len-${i}`}
                    inputMode="numeric"
                    placeholder=" "
                    value={r.length}
                    onChange={(e) => set({ rows: d.rows.map((x, j) => (j === i ? { ...x, length: e.target.value.replace(/[^\d]/g, '') } : x)) })}
                  />
                  <label htmlFor={`a-len-${i}`}>Inches</label>
                </div>
                <div className="fl">
                  <input
                    id={`a-price-${i}`}
                    inputMode="numeric"
                    placeholder=" "
                    value={r.price}
                    onChange={(e) => set({ rows: d.rows.map((x, j) => (j === i ? { ...x, price: e.target.value } : x)) })}
                  />
                  <label htmlFor={`a-price-${i}`}>Price (₦)</label>
                </div>
                <label className="admin-default">
                  <input type="radio" name="a-default" checked={d.defaultLength === r.length && !!r.length} onChange={() => set({ defaultLength: r.length })} />
                  Standard
                </label>
                <button className="text-btn" type="button" onClick={() => set({ rows: d.rows.filter((_, j) => j !== i) })} disabled={d.rows.length === 1}>
                  Remove
                </button>
              </div>
            ))}
          </div>
          <button className="btn-square" type="button" onClick={() => set({ rows: [...d.rows, { length: '', price: '' }] })}>
            Add a length
          </button>
          {!lengths.includes(d.defaultLength) && <p className="error">Choose which length is the standard one.</p>}
        </fieldset>

        {choiceRows('colours', 'colour', 'Natural black', colours)}
        {choiceRows('densities', 'density', '200%', densityNames)}

        <fieldset className="admin-block">
          <legend className="co-h">Photos</legend>
          <p className="muted small admin-hint">The first photo is the main one on cards and in the shop. Portrait photos on a plain background look best; they are resized before uploading.</p>
          {d.photos.length > 0 && (
            <ul className="admin-photos">
              {d.photos.map((p, i) => (
                <li key={p.path}>
                  <img src={p.preview} alt={`Photo ${i + 1}`} />
                  {i === 0 && <span className="badge badge-dark">Main</span>}
                  <span className="admin-photo-actions">
                    <button type="button" className="text-btn" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move photo ${i + 1} earlier`}>
                      ←
                    </button>
                    <button type="button" className="text-btn" onClick={() => move(i, 1)} disabled={i === d.photos.length - 1} aria-label={`Move photo ${i + 1} later`}>
                      →
                    </button>
                    <button type="button" className="text-btn" onClick={() => set({ photos: d.photos.filter((_, j) => j !== i) })} aria-label={`Remove photo ${i + 1}`}>
                      Remove
                    </button>
                  </span>
                </li>
              ))}
            </ul>
          )}
          <label className="btn-square admin-upload">
            Add photos
            <input type="file" accept="image/*" multiple onChange={addPhotos} className="sr-only" />
          </label>
          <div className="fl fl-select admin-narrow">
            <select id="a-pos" value={d.imagePosition} onChange={(e) => set({ imagePosition: e.target.value })}>
              <option value="center top">Top of the photo</option>
              <option value="center 30%">Upper middle</option>
              <option value="center">Middle</option>
              <option value="center bottom">Bottom</option>
            </select>
            <label htmlFor="a-pos">When cropped, keep the</label>
          </div>
        </fieldset>

        <fieldset className="admin-block">
          <legend className="co-h">On the site</legend>
          <div className="fl fl-select admin-narrow">
            <select id="a-badge" value={d.badge} onChange={(e) => set({ badge: e.target.value as Draft['badge'] })}>
              <option value="">No badge</option>
              <option value="New in">New in</option>
              <option value="Bestseller">Bestseller</option>
            </select>
            <label htmlFor="a-badge">Badge</label>
          </div>
          <label className="admin-check">
            <input type="checkbox" checked={d.featured} onChange={(e) => set({ featured: e.target.checked })} />
            Show in The edit on the home page
          </label>
        </fieldset>

        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <div className="admin-save">
          <button className="btn-buy" type="submit" disabled={busy}>
            {busy ? 'Saving…' : d.originalSlug ? 'Save changes' : 'Add to the shop'}
          </button>
          <p className="muted small">The live site updates about a minute after you save.</p>
        </div>
      </form>
    </section>
  );
}
