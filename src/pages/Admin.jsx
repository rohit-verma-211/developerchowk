import { useState } from 'react';
import { api, useFetch } from '../api.js';
import { inr } from '../config.js';

const STATUSES = ['Payment Received', 'Requirements Collection', 'Development', 'Review', 'Completed', 'Cancelled'];

// Har action ke baad list dobara load hoti hai; error upar dikhta hai.
function useAction(reload) {
  const [message, setMessage] = useState('');
  const run = async (path, method, body) => {
    try {
      await api(path, { method, body });
      setMessage('Saved');
      reload();
    } catch (e) {
      setMessage(e.message);
    }
  };
  return [message, run];
}

function List({ path, empty, children }) {
  const [page, setPage] = useState(1);
  const { data, error, reload } = useFetch(`${path}?page=${page}`);
  const [message, run] = useAction(reload);
  if (error) return <p className="error">{error}</p>;
  if (!data) return <p className="muted">Loading…</p>;
  return (
    <>
      {message && <p role="status">{message}</p>}
      {data.items.length === 0 && <p className="muted">{empty}</p>}
      {data.items.map((x) => <article key={x.id} className="card">{children(x, run)}</article>)}
      {data.total > data.size && (
        <div className="actions between">
          <button className="btn ghost small" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</button>
          <button className="btn ghost small" disabled={page * data.size >= data.total} onClick={() => setPage(page + 1)}>Next</button>
        </div>
      )}
    </>
  );
}

const Orders = () => (
  <List path="/admin/orders" empty="No orders yet.">{(o, run) => (
    <>
      <div className="row"><b>{o.order_no}</b><span className="chip">{o.status}</span></div>
      <h3>{o.business_name}</h3>
      <p>{o.owner_name} · <a href={`tel:${o.phone}`}>{o.phone}</a> · {o.email}<br />{o.city}, {o.state}</p>
      <p className="muted">{o.package_name} · {inr(o.total)} · Paid {inr(o.paid)} {o.preferred_domain}</p>
      {o.requirements && <p>{o.requirements}</p>}
      <label className="form">Change status
        <select value="" onChange={(e) => run(`/admin/orders/${o.id}/status`, 'PUT', { status: e.target.value })}>
          <option value="" disabled>Choose status</option>
          {STATUSES.map((s) => <option key={s}>{s}</option>)}
        </select>
      </label>
    </>
  )}</List>
);

const Payments = () => (
  <List path="/admin/payments" empty="No payments yet.">{(p, run) => (
    <>
      <div className="row"><b>{inr(p.amount)}</b><span className="chip">{p.status}</span></div>
      <p>{p.order_no} · {p.customer_name}<br />UTR: <code>{p.utr}</code></p>
      {p.has_screenshot && <a className="text-link" href={`/api/payments/${p.id}/screenshot`} target="_blank" rel="noreferrer">View screenshot</a>}
      {p.status === 'Verification Pending' && (
        <div className="actions">
          <button className="btn small" onClick={() => window.confirm(`Did you find ${inr(p.amount)} (UTR ${p.utr}) in your bank or UPI history?`) && run(`/admin/payments/${p.id}/approve`, 'POST', { confirmedInBank: true })}>Approve</button>
          <button className="btn ghost small" onClick={() => { const reason = window.prompt('Reason for rejection'); if (reason) run(`/admin/payments/${p.id}/reject`, 'POST', { reason }); }}>Reject</button>
        </div>
      )}
    </>
  )}</List>
);

const Customers = () => (
  <List path="/admin/customers" empty="No customers yet.">{(c, run) => (
    <>
      <div className="row"><b>{c.name}</b><span className="chip">{c.is_active ? 'Active' : 'Disabled'}</span></div>
      <p>{c.email} · {c.phone} · Orders: {c.orders}</p>
      <button className="btn ghost small" onClick={() => run(`/admin/customers/${c.id}`, 'PUT', { active: !c.is_active })}>{c.is_active ? 'Disable' : 'Enable'}</button>
    </>
  )}</List>
);

const Messages = () => (
  <List path="/admin/enquiries" empty="No messages yet.">{(m, run) => (
    <>
      <div className="row"><b>{m.name}</b><span className="chip">{m.status}</span></div>
      <p>{m.contact}</p><p>{m.message}</p>
      {m.status === 'New' && <button className="btn ghost small" onClick={() => run(`/admin/enquiries/${m.id}`, 'PUT', {})}>Mark resolved</button>}
    </>
  )}</List>
);

function Settings() {
  const { data, error, reload } = useFetch('/admin/settings');
  const [message, run] = useAction(reload);
  if (error) return <p className="error">{error}</p>;
  if (!data) return <p className="muted">Loading…</p>;
  const { upi, packages } = data;
  const saveUpi = (e) => {
    e.preventDefault();
    const body = new FormData(e.currentTarget);
    body.set('enabled', body.has('enabled'));
    body.set('dynamicQr', body.has('dynamicQr'));
    if (!body.get('file')?.size) body.delete('file');
    run('/admin/upi', 'PUT', body);
  };
  const savePackage = (p) => (e) => {
    e.preventDefault();
    const { price, advance_value } = Object.fromEntries(new FormData(e.currentTarget));
    run(`/admin/packages/${p.id}`, 'PUT', { ...p, price, advance_value });
  };
  return (
    <>
      {message && <p role="status">{message}</p>}
      <form className="card form" onSubmit={saveUpi}>
        <h3>UPI settings</h3>
        <label>UPI ID<input name="upiId" defaultValue={upi.upiId} /></label>
        <label>Account holder name<input name="holderName" defaultValue={upi.holderName} /></label>
        <label>Instructions<textarea name="instructions" defaultValue={upi.instructions} required /></label>
        <label>QR image (optional)<input name="file" type="file" accept="image/png,image/jpeg,image/webp" /></label>
        <label className="check"><input type="checkbox" name="dynamicQr" defaultChecked={upi.dynamicQr} />Make QR automatically</label>
        <label className="check"><input type="checkbox" name="enabled" defaultChecked={upi.enabled} />Enable UPI payments</label>
        <button className="btn">Save</button>
      </form>
      {packages.map((p) => (
        <form key={p.id} className="card form" onSubmit={savePackage(p)}>
          <h3>{p.name}</h3>
          <label>Price (₹)<input name="price" type="number" min="0" defaultValue={p.price} required /></label>
          <label>Advance (₹)<input name="advance_value" type="number" min="0" defaultValue={p.advance_value} required /></label>
          <button className="btn">Save</button>
        </form>
      ))}
    </>
  );
}

const TABS = { Orders, Payments, Customers, Messages, Settings };

export default function Admin() {
  const [tab, setTab] = useState('Orders');
  const Tab = TABS[tab];
  return (
    <>
      <div className="tabs">{Object.keys(TABS).map((t) => <button key={t} aria-pressed={t === tab} onClick={() => setTab(t)}>{t}</button>)}</div>
      <Tab key={tab} />
    </>
  );
}
