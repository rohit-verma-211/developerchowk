import { useEffect, useState } from 'react';
import { SITE, inr, whatsapp } from '../config.js';
import { PACKAGES, HOSTING, quote } from '../data/packages.js';
import { TYPES } from '../data/types.js';
import { Terms } from '../components/Pricing.jsx';
import { api, useAuth } from '../api.js';
import { Link } from '../router.jsx';
import AuthForm from './Auth.jsx';

const STEPS = ['Package', 'Domain', 'Details', 'Send'];
const Row = ({ label, value, strong }) => <div className={`line ${strong ? 'strong' : ''}`}><span>{label}</span><span>{value}</span></div>;

export default function Order({ query }) {
  const [step, setStep] = useState(0);
  const [code, setCode] = useState(query.get('plan') || 'content');
  const [hosting, setHosting] = useState(query.get('hosting') === '1');
  const [details, setDetails] = useState({ type: query.get('type') || TYPES[0].slug, business: '', owner: '', phone: '', city: '', state: 'Uttar Pradesh', domain: '', notes: '' });
  useEffect(() => { document.title = 'Start your project | Developer Chowk'; }, []);

  const pkg = PACKAGES.find((p) => p.code === code) || PACKAGES[1];
  const type = TYPES.find((t) => t.slug === details.type) || TYPES[0];
  const q = quote(pkg, hosting);
  const { user } = useAuth();
  const [placed, setPlaced] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const place = async () => {
    setBusy(true);
    setError('');
    try {
      const { order } = await api('/orders', { method: 'POST', body: {
        packageCode: pkg.code, domain: hosting, businessName: details.business, ownerName: details.owner, email: user.email,
        phone: details.phone, city: details.city, state: details.state, preferredDomain: hosting ? details.domain : '',
        requirements: [`Website type: ${type.name}`, details.notes].filter(Boolean).join('\n'), expectedTotal: q.total,
      } });
      setPlaced(order);
    } catch (e) {
      setError(e.message);
    }
    setBusy(false);
  };
  const go = (n) => { setStep(n); window.scrollTo(0, 0); };
  const field = (name) => ({ name, value: details[name], onChange: (e) => setDetails({ ...details, [name]: e.target.value }) });

  const message = [
    `Hello ${SITE.name}, I want to order a website.`,
    `Type: ${type.name}`,
    `Package: ${pkg.name} (${inr(pkg.price)})`,
    `Domain + Hosting: ${hosting ? `${inr(HOSTING.price)}/year` : 'No'}`,
    `Total: ${inr(q.total)} | Advance: ${inr(q.advance)} | Balance: ${inr(q.balance)}`,
    `Business: ${details.business}`,
    `Name: ${details.owner}`,
    `Mobile: ${details.phone}`,
    `City: ${details.city}`,
    hosting && details.domain ? `Preferred domain: ${details.domain}` : '',
    details.notes ? `Notes: ${details.notes}` : '',
  ].filter(Boolean).join('\n');

  return (
    <div className="wrap section narrow">
      <p className="tag">// new project</p>
      <h1>Start your website</h1>
      <ol className="progress">{STEPS.map((s, i) => <li key={s} className={i <= step ? 'on' : ''} aria-current={i === step ? 'step' : undefined}>{i + 1}. {s}</li>)}</ol>

      {step === 0 && (
        <>
          {PACKAGES.map((p) => (
            <label key={p.code} className={`card option ${p.code === pkg.code ? 'selected' : ''}`}>
              <input type="radio" name="plan" checked={p.code === pkg.code} onChange={() => setCode(p.code)} />
              <span><b>{p.name}</b><small className="muted">{p.tagline}</small></span>
              <b>{inr(p.price)}</b>
            </label>
          ))}
          <div className="actions end"><button className="btn" onClick={() => go(1)}>Continue</button></div>
        </>
      )}

      {step === 1 && (
        <>
          <div className="card">
            <label className="check"><input type="checkbox" checked={hosting} onChange={(e) => setHosting(e.target.checked)} />Add Domain + Hosting – {inr(HOSTING.price)}/year</label>
            <p className="price">Total: {inr(q.total)}</p>
          </div>
          <Terms />
          <div className="actions between"><button className="btn ghost" onClick={() => go(0)}>Back</button><button className="btn" onClick={() => go(2)}>Continue</button></div>
        </>
      )}

      {step === 2 && (
        <form className="card form" onSubmit={(e) => { e.preventDefault(); go(3); }}>
          <label>Website type<select {...field('type')}>{TYPES.map((t) => <option key={t.slug} value={t.slug}>{t.name}</option>)}</select></label>
          <label>Business / project name<input {...field('business')} required minLength={2} /></label>
          <label>Your name<input {...field('owner')} required minLength={2} /></label>
          <label>Mobile number<input {...field('phone')} type="tel" required pattern="(\+91[ \-]?)?[6-9][0-9]{9}" title="10-digit Indian mobile number" /></label>
          <label>City<input {...field('city')} required minLength={2} /></label>
          <label>State<input {...field('state')} required minLength={2} /></label>
          {hosting && <label>Preferred domain (optional)<input {...field('domain')} placeholder="mybrand.in" /></label>}
          <label>What should the website do?<textarea {...field('notes')} rows={3} maxLength={1000} /></label>
          <div className="actions between"><button type="button" className="btn ghost" onClick={() => go(1)}>Back</button><button className="btn">Review order</button></div>
        </form>
      )}

      {step === 3 && (
        <>
          <div className="card">
            <h3>Summary for {details.business}</h3>
            <Row label={type.name} value="" />
            <Row label={pkg.name} value={inr(pkg.price)} />
            <Row label="Domain + Hosting (1 year)" value={hosting ? inr(HOSTING.price) : 'Not selected'} />
            <Row strong label="Total order value" value={inr(q.total)} />
            <Row label="Advance payment" value={inr(q.advance)} />
            <Row label="Remaining balance" value={inr(q.balance)} />
          </div>
          {placed ? (
            <div className="card center">
              <h3>Order placed: {placed.order_no}</h3>
              <p>Pay the advance from your account.</p>
              <Link className="btn" to="/account">Go to my orders</Link>
              <p><a className="text-link" href={whatsapp(message)} target="_blank" rel="noreferrer">Send order on WhatsApp</a></p>
            </div>
          ) : !user ? (
            <>
              <p className="center">Log in or create an account to place your order.</p>
              <AuthForm />
            </>
          ) : user.role === 'superadmin' ? (
            <p className="center">Log in with a customer account to place an order.</p>
          ) : (
            <div className="card center">
              {error && <p className="error" role="alert">{error}</p>}
              <button className="btn" disabled={busy} onClick={place}>Place order</button>
            </div>
          )}
          <div className="actions"><button className="btn ghost" onClick={() => go(2)}>Back</button></div>
        </>
      )}
    </div>
  );
}
