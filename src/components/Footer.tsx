import { useState, type FormEvent } from 'react';
import { Link } from '../lib/router';
import { VIEWS } from '../lib/filters';
import { FooterArt } from './FooterArt';

const SHOP = [
  { to: '/shop', label: 'Shop all' },
  { to: '/shop/new', label: 'New in' },
  { to: '/shop/best', label: 'Bestsellers' },
  { to: '/shop/bob', label: 'Bobs' },
];
const COLLECTIONS = VIEWS.filter((v) => v.group === 'collection').map((v) => ({ to: `/shop/${v.id}`, label: v.label }));
const HELP = [
  { to: '/care', label: 'Wig care' },
  { to: '/faq', label: 'FAQ' },
  { to: '/checkout', label: 'Your bag and checkout' },
];

function Column({ title, links }: { title: string; links: { to: string; label: string }[] }) {
  return (
    <nav className="footer-col" aria-label={title}>
      <h2 className="footer-h">{title}</h2>
      <ul>
        {links.map((l) => (
          <li key={l.to}>
            <Link to={l.to}>{l.label}</Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function Footer() {
  const [email, setEmail] = useState('');
  const [done, setDone] = useState(false);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    // TODO: send to your email list provider (Mailchimp, Brevo, Kit...)
    setDone(true);
  };

  return (
    <footer className="footer">
      <div className="footer-top">
        <p className="footer-about">
          Velvety Hairs makes premium human-hair wigs with HD lace that melts into deep and warm skin. Every unit is pre-plucked and ready to wear, so the
          first day feels like your own hair, only softer.
        </p>
        <div className="footer-news">
          {done ? (
            <p role="status">You are on the list. We will only write when something new lands.</p>
          ) : (
            <form onSubmit={submit} className="news-form">
              <label htmlFor="news-email" className="sr-only">
                Email address
              </label>
              <input id="news-email" type="email" required placeholder="Email address" value={email} onChange={(e) => setEmail(e.target.value)} />
              <button className="btn-square" type="submit">
                Sign up
              </button>
            </form>
          )}
          <p className="footer-fine">First look at new drops. You can unsubscribe at any time.</p>
        </div>
      </div>

      <div className="footer-cols">
        <Column title="Shop" links={SHOP} />
        <Column title="Collections" links={COLLECTIONS} />
        <Column title="Help" links={HELP} />
        <nav className="footer-col" aria-label="Follow">
          <h2 className="footer-h">Follow</h2>
          <ul>
            <li>
              <a href="https://instagram.com/" target="_blank" rel="noreferrer">
                Instagram
              </a>
            </li>
          </ul>
        </nav>
      </div>

      <div className="footer-bottom">
        <p className="footer-legal">© {new Date().getFullYear()} Velvety Hairs. Sample products and prices shown.</p>
        <FooterArt />
      </div>
    </footer>
  );
}
