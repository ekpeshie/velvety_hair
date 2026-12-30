import { useMemo, useState, type FormEvent, type InputHTMLAttributes } from 'react';
import { PICKUP, deliveryOptions, getProduct, type DeliveryOption, describeChoice } from '../data/products';
import { NIGERIAN_STATES, countriesForSelect, countryName } from '../data/countries';
import { lineTotal, useCart, lineKey } from '../store/cart';
import { money } from '../lib/format';
import { useCurrency } from '../lib/currency';
import { Link, navigate } from '../lib/router';
import { PAYSTACK_KEY, payWithPaystack, verifyPayment } from '../lib/paystack';
import { saveOrder } from '../lib/orders';
import { ProductImage } from '../components/ProductCard';

/*
 * Checkout: contact, then Ship or Pickup, the address, a shipping method with an
 * estimated delivery date, and payment. The order summary sits in a side column
 * (a fold-out bar on phones). Nigeria is the default country; Lagos addresses get
 * the Lagos zones, other states the nationwide courier, and addresses abroad a
 * shipping quote after the order.
 */

type Form = {
  email: string;
  first: string;
  last: string;
  country: string;
  address: string;
  apartment: string;
  city: string;
  state: string;
  region: string;
  postcode: string;
  phone: string;
  notes: string;
};

const EMPTY: Form = { email: '', first: '', last: '', country: 'NG', address: '', apartment: '', city: '', state: 'Lagos', region: '', postcode: '', phone: '', notes: '' };

type Errors = Partial<Record<keyof Form, string>>;

function validate(f: Form, pickup: boolean): Errors {
  const e: Errors = {};
  if (!/^\S+@\S+\.\S+$/.test(f.email)) e.email = 'Enter an email so we can send your receipt.';
  if (f.first.trim().length < 1) e.first = 'Enter your first name.';
  if (f.last.trim().length < 1) e.last = 'Enter your last name.';
  if (!pickup) {
    if (f.address.trim().length < 5) e.address = 'Enter your street address.';
    if (f.city.trim().length < 2) e.city = 'Enter your city or area.';
  }
  if (f.phone.replace(/\D/g, '').length < (f.country === 'NG' ? 10 : 7)) e.phone = 'Enter a phone number we can call or WhatsApp.';
  return e;
}

/** "Wed, 30 Dec" or "Wed, 30 Dec–Fri, 1 Jan", counting working days (no Sundays) from today. */
function arrival(days?: [number, number]) {
  if (!days) return '';
  const add = (n: number) => {
    const d = new Date();
    while (n > 0) {
      d.setDate(d.getDate() + 1);
      if (d.getDay() !== 0) n--;
    }
    return `${d.toLocaleDateString('en-GB', { weekday: 'short' })}, ${d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}`;
  };
  const [a, b] = [add(days[0]), add(days[1])];
  return a === b ? a : `${a}–${b}`;
}

const feeText = (d: DeliveryOption) => (d.arranged ? 'Quoted later' : d.fee ? money(d.fee) : 'Free');

export function Checkout() {
  const { lines, subtotal, clear } = useCart();
  const { code: currency, convert } = useCurrency();
  const [form, setForm] = useState<Form>(EMPTY);
  const [mode, setMode] = useState<'ship' | 'pickup'>('ship');
  const [picked, setPicked] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState<false | 'paying' | 'confirming'>(false);
  const [payError, setPayError] = useState('');
  const [summaryOpen, setSummaryOpen] = useState(false);
  const countries = useMemo(countriesForSelect, []);

  const pickup = mode === 'pickup';
  const options = pickup ? [PICKUP] : deliveryOptions(form.country, form.state);
  // A new country or state swaps the list; fall back to its first choice.
  const option = options.find((d) => d.id === picked) ?? options[0];
  const total = subtotal + option.fee;
  const set = (k: keyof Form) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value });

  if (lines.length === 0) {
    return (
      <section className="band band-light page-top">
        <div className="wrap narrow center">
          <h1 className="h1">Your bag is empty.</h1>
          <p className="lede-dark">Add a unit to get started.</p>
          <Link to="/shop" className="btn btn-primary">
            Shop all units
          </Link>
        </div>
      </section>
    );
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const errs = validate(form, pickup);
    setErrors(errs);
    if (Object.keys(errs).length) {
      document.getElementById(`f-${Object.keys(errs)[0]}`)?.focus();
      return;
    }
    setBusy('paying');
    setPayError('');
    const reference = 'VH' + Date.now().toString(36).toUpperCase() + Math.random().toString(36).slice(2, 6).toUpperCase();
    const name = `${form.first.trim()} ${form.last.trim()}`;
    const country = pickup ? 'NG' : form.country;
    const state = pickup ? 'Lagos' : form.country === 'NG' ? form.state : form.region.trim();
    const address = pickup
      ? ''
      : [form.address, form.apartment, form.city, state, form.postcode, countryName(form.country)].map((x) => x.trim()).filter(Boolean).join(', ');
    let paid = false;
    let test = false;
    if (PAYSTACK_KEY) {
      try {
        const result = await payWithPaystack({
          email: form.email,
          amountNaira: total,
          reference,
          phone: form.phone,
          name,
          details: {
            items: lines.map((l) => `${getProduct(l.slug)!.name} ${describeChoice(l)} x${l.qty}`).join('; '),
            delivery: option.arranged ? `${option.label} (shipping to be quoted)` : option.label,
            address,
            notes: form.notes.trim(),
          },
        });
        if (result !== 'paid') {
          setBusy(false);
          setPayError('Payment was not completed. Your bag is saved, so you can try again.');
          return;
        }
      } catch {
        setBusy(false);
        setPayError('We could not reach the payment provider. Check your connection and try again.');
        return;
      }
      setBusy('confirming');
      try {
        const v = await verifyPayment(reference, lines, option.id, country, form.country === 'NG' || pickup ? state : '');
        paid = true;
        test = v.test;
      } catch {
        // The customer may have been charged, so give them the reference rather than a dead end.
        setBusy(false);
        setPayError(`We could not confirm your payment yet. If you were charged, message us with reference ${reference} and we will sort it out.`);
        return;
      }
    }
    saveOrder({
      id: reference,
      name,
      email: form.email,
      delivery: option.label,
      deliveryDetail: option.arranged ? 'We will send you a shipping quote on WhatsApp within 24 hours.' : arrival(option.days) || option.detail,
      address,
      lines: lines.map((l) => ({ ...l, name: getProduct(l.slug)!.name, total: lineTotal(l) })),
      subtotal,
      fee: option.fee,
      total,
      paid,
      test,
      shippingQuoted: !!option.arranged,
    });
    clear();
    navigate(`/order/${reference}`);
  };

  /** A text field with its label inside the box, floating up once there is text. */
  const field = (k: keyof Form, label: string, props: InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div className={`fl ${errors[k] ? 'has-error' : ''}`}>
      <input
        id={`f-${k}`}
        value={form[k]}
        onChange={set(k)}
        placeholder=" "
        aria-invalid={!!errors[k]}
        aria-describedby={errors[k] ? `e-${k}` : undefined}
        {...props}
      />
      <label htmlFor={`f-${k}`}>{label}</label>
      {errors[k] && (
        <p id={`e-${k}`} className="error">
          {errors[k]}
        </p>
      )}
    </div>
  );

  const fx = currency !== 'NGN' && (
    <p className="muted small fx-note">
      About {new Intl.NumberFormat('en', { style: 'currency', currency, maximumFractionDigits: 0 }).format(convert(total, currency))}. You pay in naira and your bank sets
      the exact rate. Rates by{' '}
      <a href="https://www.exchangerate-api.com" target="_blank" rel="noopener noreferrer">
        Exchange Rate API
      </a>
      .
    </p>
  );

  return (
    <section className="co">
      {/* order summary: a side column on wide screens, a fold-out bar on phones */}
      <aside className={`co-side ${summaryOpen ? 'is-open' : ''}`} aria-label="Order summary">
        <button type="button" className="co-side-toggle" aria-expanded={summaryOpen} onClick={() => setSummaryOpen(!summaryOpen)}>
          <span>{summaryOpen ? 'Hide order summary' : 'Show order summary'}</span>
          <strong>{money(total)}</strong>
        </button>
        <div className="co-side-inner">
          <ul className="co-lines">
            {lines.map((l) => {
              const p = getProduct(l.slug)!;
              return (
                <li key={lineKey(l)}>
                  <div className="co-thumb">
                    <ProductImage product={p} />
                    <span className="co-qty">{l.qty}</span>
                  </div>
                  <div className="grow">
                    <div className="co-line-name">{p.name}</div>
                    <div className="muted small">{describeChoice(l)}</div>
                  </div>
                  <div className="co-price">{money(lineTotal(l))}</div>
                </li>
              );
            })}
          </ul>
          <div className="co-totals">
            <div className="row-between">
              <span>Subtotal</span>
              <span>{money(subtotal)}</span>
            </div>
            <div className="row-between">
              <span>{pickup ? 'Pickup' : 'Shipping'}</span>
              <span>{feeText(option)}</span>
            </div>
            <div className="row-between co-total">
              <span>Total</span>
              <span>
                <small>NGN</small> {money(total)}
              </span>
            </div>
            {option.arranged && <p className="muted small">Shipping abroad is quoted after your order and paid separately.</p>}
          </div>
        </div>
      </aside>

      <form className="co-main" onSubmit={submit} noValidate>
        <div className="co-main-inner">
          <h1 className="sr-only">Checkout</h1>

          <section className="co-section" aria-labelledby="co-contact">
            <h2 id="co-contact" className="co-h">
              Contact
            </h2>
            {field('email', 'Email', { type: 'email', autoComplete: 'email', inputMode: 'email' })}
          </section>

          <section className="co-section" aria-labelledby="co-delivery">
            <h2 id="co-delivery" className="co-h">
              Delivery
            </h2>
            <div className="co-switch" role="radiogroup" aria-label="Ship or pick up">
              {(['ship', 'pickup'] as const).map((m) => (
                <button key={m} type="button" role="radio" aria-checked={mode === m} className={mode === m ? 'is-on' : ''} onClick={() => setMode(m)}>
                  {m === 'ship' ? 'Ship' : 'Pickup'}
                </button>
              ))}
            </div>

            {!pickup && (
              <div className="fl fl-select">
                <select id="f-country" value={form.country} onChange={set('country')} autoComplete="country">
                  {countries.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <label htmlFor="f-country">Country or region</label>
              </div>
            )}

            <div className="co-row">
              {field('first', 'First name', { autoComplete: 'given-name' })}
              {field('last', 'Last name', { autoComplete: 'family-name' })}
            </div>

            {!pickup && (
              <>
                {field('address', 'Address', { autoComplete: 'address-line1' })}
                {field('apartment', 'Apartment, estate, landmark (optional)', { autoComplete: 'address-line2' })}
                <div className="co-row co-row-3">
                  {field('city', form.country === 'NG' ? 'City or area' : 'Town or city', { autoComplete: 'address-level2' })}
                  {form.country === 'NG' ? (
                    <div className="fl fl-select">
                      <select id="f-state" value={form.state} onChange={set('state')} autoComplete="address-level1">
                        {NIGERIAN_STATES.map((s) => (
                          <option key={s}>{s}</option>
                        ))}
                      </select>
                      <label htmlFor="f-state">State</label>
                    </div>
                  ) : (
                    field('region', 'State or county (optional)', { autoComplete: 'address-level1' })
                  )}
                  {field('postcode', 'Postcode (optional)', { autoComplete: 'postal-code' })}
                </div>
              </>
            )}

            {field('phone', 'Phone (WhatsApp)', {
              type: 'tel',
              autoComplete: 'tel',
              inputMode: 'tel',
            })}
            <div className="fl">
              <textarea id="f-notes" rows={2} value={form.notes} onChange={set('notes')} placeholder=" " />
              <label htmlFor="f-notes">Delivery notes (optional)</label>
            </div>
          </section>

          <fieldset className="co-section co-methods">
            <legend className="co-h">{pickup ? 'Pickup' : 'Shipping method'}</legend>
            <div className="methods">
              {options.map((d) => (
                <label key={d.id} className={`method ${option.id === d.id ? 'is-on' : ''}`}>
                  <input type="radio" name="delivery" value={d.id} checked={option.id === d.id} onChange={() => setPicked(d.id)} />
                  <span className="method-text">
                    <span className="method-label">{d.label}</span>
                    {d.days && !d.arranged && <span className="method-date">{arrival(d.days)}</span>}
                    <span className="muted small">{d.detail}</span>
                  </span>
                  <span className="method-fee">{feeText(d)}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <section className="co-section" aria-labelledby="co-pay">
            <h2 id="co-pay" className="co-h">
              Payment
            </h2>
            <p className="muted small co-pay-note">
              {PAYSTACK_KEY
                ? 'Secure payment by Paystack: cards from any country, bank transfer and USSD. A Paystack window opens to complete your purchase.'
                : 'Demo mode: no payment is taken. Add a Paystack key to go live.'}
            </p>
            <p className="sr-only" aria-live="polite">
              {busy === 'confirming' ? 'Confirming your payment' : ''}
            </p>
            {payError && (
              <p className="error" role="alert">
                {payError}
              </p>
            )}
            <button className="btn-buy co-pay" type="submit" disabled={!!busy}>
              {busy === 'confirming' ? 'Confirming payment…' : busy ? 'Processing…' : PAYSTACK_KEY ? `Pay now · ${money(total)}` : `Place order · ${money(total)}`}
            </button>
            {fx}
          </section>
        </div>
      </form>
    </section>
  );
}
