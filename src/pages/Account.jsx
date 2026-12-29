import { useEffect, useState } from 'react';
import { api, useAuth, useFetch } from '../api.js';
import { inr } from '../config.js';
import { Link } from '../router.jsx';
import QR from '../components/QR.jsx';

const Tick = () => (
  <svg className="tick" viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="24" /><path d="M15 27l7 7 15-16" /></svg>
);

function Pay({ orderId }) {
  const page = useFetch(`/orders/${orderId}/payment`);
  const detail = useFetch(`/orders/${orderId}`);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [watching, setWatching] = useState(null); // jis payment ke approval ka intezaar hai
  const latest = detail.data?.payments.find((p) => p.kind === 'order');
  const waiting = latest?.status === 'Verification Pending';

  useEffect(() => { if (waiting) setWatching(latest.id); }, [waiting, latest?.id]);
  // Admin approve/reject kare to screen apne aap badal jaye.
  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => { detail.reload(); page.reload(); }, 8000);
    return () => clearInterval(timer);
  }, [waiting, detail.reload, page.reload]);

  const back = <Link className="text-link" to="/account">← Back to my orders</Link>;
  if (page.error || detail.error) return <>{back}<p className="error">{page.error || detail.error}</p></>;
  if (!page.data || !detail.data) return <p className="muted">Loading…</p>;
  const { order, upi, amount, rejectionReason } = page.data;
  const verified = latest?.status === 'Verified' && (latest.id === watching || order.balance === 0);

  const submit = async (e) => {
    e.preventDefault();
    const body = new FormData(e.currentTarget);
    body.set('orderId', orderId);
    setBusy(true);
    setMessage('');
    try {
      await api('/payments', { method: 'POST', body });
      await Promise.all([detail.reload(), page.reload()]);
    } catch (err) {
      setMessage(err.message);
    }
    setBusy(false);
  };

  let right;
  if (verified) right = (
    <div className="center" role="status"><Tick /><h3>Payment successful</h3><p className="muted">Your payment has been verified.</p><p><b>{inr(latest.amount)}</b></p></div>
  );
  else if (waiting) right = (
    <div className="center" role="status"><Tick /><h3>Payment details submitted</h3><p className="muted">We are checking your payment. This page updates on its own after verification.</p><p><b>{inr(latest.amount)}</b> · <code>{latest.utr}</code></p></div>
  );
  else if (order.status === 'Cancelled') right = <p>This order is cancelled.</p>;
  else if (!upi) right = <p>Online UPI payment is not enabled yet. Contact us on WhatsApp.</p>;
  else right = (
    <form className="form" onSubmit={submit}>
      {rejectionReason && <p className="error">Last payment was rejected: {rejectionReason}</p>}
      <div className="center">
        <h3>Scan and pay</h3>
        <p className="price">{inr(amount)}</p>
        {upi.qrUrl ? <img className="qr" src={upi.qrUrl} alt="UPI QR code" width="230" /> : upi.uri && <QR text={upi.uri} label="UPI QR code" />}
        <p><code>{upi.upiId}</code><br />{upi.holderName}</p>
        <div className="actions center-actions">
          <button type="button" className="btn ghost small" onClick={() => navigator.clipboard?.writeText(upi.upiId).then(() => setMessage('UPI ID copied'))}>Copy UPI ID</button>
          {upi.uri && <a className="btn ghost small" href={upi.uri}>Open UPI app</a>}
        </div>
        <p className="muted small-text">{upi.instructions}</p>
      </div>
      <label>Amount paid (₹)<input name="amount" type="number" min="1" max={order.balance} defaultValue={amount} required /></label>
      <label>UTR / reference number<input name="utr" required minLength={8} maxLength={35} /></label>
      <label>Payment screenshot<input name="file" type="file" accept="image/png,image/jpeg,image/webp" required /></label>
      {message && <p role="status">{message}</p>}
      <button className="btn" disabled={busy}>Submit payment</button>
    </form>
  );

  return (
    <>
      {back}
      <div className="pay-grid">
        <section className="card">
          <h3>Order summary</h3>
          <p><b>{order.order_no}</b><br />{order.business_name}</p>
          <div className="line"><span>{order.package_name}</span><span>{inr(order.package_price)}</span></div>
          {order.domain_selected && <div className="line"><span>Domain + Hosting (1 year)</span><span>{inr(order.domain_price)}</span></div>}
          {order.tax_amount > 0 && <div className="line"><span>Tax</span><span>{inr(order.tax_amount)}</span></div>}
          <div className="line strong"><span>Total order value</span><span>{inr(order.total)}</span></div>
          <div className="line"><span>Advance payment</span><span>{inr(order.advance_due)}</span></div>
          <div className="line"><span>Paid</span><span>{inr(order.paid)}</span></div>
          <div className="line strong"><span>Balance</span><span>{inr(order.balance)}</span></div>
        </section>
        <section className="card">{right}</section>
      </div>
    </>
  );
}

export default function Account({ payId }) {
  return payId ? <Pay key={payId} orderId={payId} /> : <Orders />;
}

function Orders() {
  const { user } = useAuth();
  const { data, error } = useFetch('/orders');
  return (
    <>
      <p className="muted">{user.name} · {user.email}</p>
      {error && <p className="error">{error}</p>}
      {data?.items.length === 0 && <p>No orders yet. <Link to="/order" className="text-link">Start your website</Link></p>}
      {data?.items.map((o) => (
        <article key={o.id} className="card">
          <div className="row"><b>{o.order_no}</b><span className="chip">{o.status}</span></div>
          <h3>{o.business_name}</h3>
          <p className="muted">{o.package_name}</p>
          <div className="line"><span>Total</span><span>{inr(o.total)}</span></div>
          <div className="line"><span>Paid</span><span>{inr(o.paid)}</span></div>
          <div className="line strong"><span>Balance</span><span>{inr(o.balance)}</span></div>
          {o.status !== 'Cancelled' && <Link className="btn small" to={`/account?pay=${o.id}`}>{o.balance > 0 ? 'Pay now' : 'View payment'}</Link>}
        </article>
      ))}
    </>
  );
}
