import { useState } from 'react';
import { LuCheck } from 'react-icons/lu';
import { inr } from '../config.js';
import { PACKAGES, HOSTING, EXCLUSIONS, quote } from '../data/packages.js';
import { Link } from '../router.jsx';

export function Terms() {
  return (
    <div className="grid two terms">
      <div className="card">
        <h3>Domain + Hosting (optional) – {inr(HOSTING.price)}/year</h3>
        <p className="muted">{HOSTING.includes.join(' · ')}</p>
        <p>{HOSTING.ownership}</p>
        <p><b>If it expires: </b>{HOSTING.expiry}</p>
      </div>
      <div className="card">
        <h3>Taxes and exclusions</h3>
        <p>No tax is added unless it is shown as a separate line in your order summary.</p>
        <p><b>Not included:</b></p>
        <ul className="muted">{EXCLUSIONS.map((x) => <li key={x}>{x}</li>)}</ul>
      </div>
    </div>
  );
}

export default function Pricing() {
  const [hosting, setHosting] = useState(false);
  return (
    <>
      <label className="check toggle">
        <input type="checkbox" checked={hosting} onChange={(e) => setHosting(e.target.checked)} />
        Add Domain + Hosting – {inr(HOSTING.price)}/year
      </label>
      <div className="grid three">
        {PACKAGES.map((p) => (
          <article key={p.code} className={`window plan ${p.popular ? 'popular' : ''}`}>
            <div className="bar"><i /><i /><i /><span>{p.file}</span>{p.popular && <em>popular</em>}</div>
            <div className="body">
              <h3>{p.name}</h3>
              <p className="muted">{p.tagline}</p>
              <p className="price">{inr(p.price)}</p>
              <p className="muted small-text">{hosting ? <>Total: <b>{inr(quote(p, true).total)}</b> with domain + hosting</> : `One-time website fee · ${inr(p.advance)} advance`}</p>
              <ul className="features">{p.features.map((f) => <li key={f}><LuCheck />{f}</li>)}</ul>
              <Link className={`btn ${p.popular ? '' : 'ghost'}`} to={`/order?plan=${p.code}${hosting ? '&hosting=1' : ''}`}>Select Package</Link>
            </div>
          </article>
        ))}
      </div>
      <Terms />
    </>
  );
}
