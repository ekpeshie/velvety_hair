import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { colourChoices, densityChoices, getProduct, priceFor } from '../data/products';

/** One line of the bag: a wig in one length, colour and density. */
export type CartLine = { slug: string; length: number; colour: string; density: string; qty: number };
export type CartItem = Omit<CartLine, 'qty'>;

type CartState = {
  lines: CartLine[];
  count: number;
  subtotal: number;
  open: boolean;
  setOpen: (v: boolean) => void;
  add: (item: CartItem, qty?: number) => void;
  setQty: (item: CartItem, qty: number) => void;
  remove: (item: CartItem) => void;
  clear: () => void;
};

const KEY = 'velvety-cart-v1';
export const lineKey = (l: CartItem) => `${l.slug}|${l.length}|${l.colour}|${l.density}`;
const CartContext = createContext<CartState | null>(null);

function load(): CartLine[] {
  try {
    const raw = localStorage.getItem(KEY);
    const parsed = raw ? (JSON.parse(raw) as Partial<CartLine>[]) : [];
    // bags saved before colours and densities get the standard ones; lines no longer on offer drop out
    return parsed.flatMap((l) => {
      const p = l.slug ? getProduct(l.slug) : undefined;
      if (!p || typeof l.length !== 'number' || typeof l.qty !== 'number') return [];
      const line = { slug: p.slug, length: l.length, qty: l.qty, colour: l.colour ?? colourChoices(p)[0].name, density: l.density ?? densityChoices(p)[0].name };
      return priceFor(p, line.length, line.colour, line.density) ? [line] : [];
    });
  } catch {
    return [];
  }
}

export function lineTotal(l: CartLine) {
  const p = getProduct(l.slug);
  return p ? (priceFor(p, l.length, l.colour, l.density) ?? 0) * l.qty : 0;
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>(load);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(lines));
    } catch {
      /* storage unavailable: the cart still works for this visit */
    }
  }, [lines]);

  const value = useMemo<CartState>(() => {
    const same = (l: CartItem, item: CartItem) => lineKey(l) === lineKey(item);
    const pick = (i: CartItem): CartItem => ({ slug: i.slug, length: i.length, colour: i.colour, density: i.density });
    return {
      lines,
      open,
      setOpen,
      count: lines.reduce((n, l) => n + l.qty, 0),
      subtotal: lines.reduce((n, l) => n + lineTotal(l), 0),
      add: (item, qty = 1) =>
        setLines((ls) =>
          ls.some((l) => same(l, item))
            ? ls.map((l) => (same(l, item) ? { ...l, qty: Math.min(l.qty + qty, 10) } : l))
            : [...ls, { ...pick(item), qty }],
        ),
      setQty: (item, qty) =>
        setLines((ls) => (qty <= 0 ? ls.filter((l) => !same(l, item)) : ls.map((l) => (same(l, item) ? { ...l, qty: Math.min(qty, 10) } : l)))),
      remove: (item) => setLines((ls) => ls.filter((l) => !same(l, item))),
      clear: () => setLines([]),
    };
  }, [lines, open]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const c = useContext(CartContext);
  if (!c) throw new Error('useCart must be used inside CartProvider');
  return c;
}
