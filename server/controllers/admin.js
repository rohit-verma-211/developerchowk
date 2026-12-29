import { query, one, transaction } from '../config/db.js';
import { ORDER_SELECT, DOMAIN_SELECT, settings, getSetting, advanceReceived } from '../services/orderService.js';
import { saveFile, removeFile } from '../middleware/upload.js';
import { parse, text, optional, money, flag } from '../middleware/validate.js';
import { fail, id, paging, search } from '../utils/http.js';
import { z } from 'zod';

export async function analytics(req, res) {
  const stats = await one(`
    SELECT (SELECT COUNT(*) FROM users WHERE role='customer')::int AS customers,
      (SELECT COUNT(*) FROM orders)::int AS orders,
      (SELECT COALESCE(SUM(amount),0) FROM payments WHERE status='Verified')::int AS revenue,
      (SELECT COUNT(*) FROM payments WHERE status='Verification Pending')::int AS "pendingPayments",
      (SELECT COALESCE(SUM(balance),0) FROM (${ORDER_SELECT}) x WHERE status<>'Cancelled')::int AS "pendingBalances",
      (SELECT COUNT(*) FROM orders WHERE status='Completed')::int AS completed,
      (SELECT COUNT(*) FROM domain_subscriptions WHERE status IN ('Active','Expired') AND renewal_date <= CURRENT_DATE + 60)::int AS renewals`);
  // Last six calendar months, including months with no activity.
  const months = await query(`
    SELECT to_char(m,'Mon YY') AS label,
      (SELECT COUNT(*) FROM orders WHERE date_trunc('month',created_at)=m)::int AS orders,
      (SELECT COALESCE(SUM(amount),0) FROM payments WHERE status='Verified' AND date_trunc('month',verified_at)=m)::int AS revenue
    FROM generate_series(date_trunc('month',now()) - INTERVAL '5 months', date_trunc('month',now()), INTERVAL '1 month') m ORDER BY m`);
  const payments = await query('SELECT status AS label, COUNT(*)::int AS value FROM payments GROUP BY 1 ORDER BY 1');
  const statuses = await query('SELECT status AS label, COUNT(*)::int AS value FROM orders GROUP BY 1 ORDER BY 2 DESC');
  res.json({ stats, months, payments, statuses });
}

export async function customers(req, res) {
  const { page, size, offset } = paging(req);
  const rows = await query(
    `SELECT u.id,u.name,u.email,u.phone,u.is_active,u.created_at,
       (SELECT COUNT(*) FROM orders WHERE customer_id=u.id)::int AS orders, COUNT(*) OVER()::int AS total
     FROM users u WHERE role='customer' AND (name ILIKE $1 OR email ILIKE $1 OR phone ILIKE $1) ORDER BY u.id DESC LIMIT $2 OFFSET $3`,
    [search(req.query.q), size, offset]);
  res.json({ items: rows, total: rows[0]?.total ?? 0, page, size });
}

export async function customer(req, res) {
  const user = await one("SELECT id,name,email,phone,is_active,created_at FROM users WHERE id=$1 AND role='customer'", [id(req.params.id)]);
  if (!user) fail(404, 'Customer not found');
  res.json({ customer: user, orders: await query(`${ORDER_SELECT} WHERE o.customer_id=$1 ORDER BY o.id DESC`, [user.id]) });
}

export async function setCustomerActive(req, res) {
  const { active } = parse({ active: flag }, req.body);
  const row = await one("UPDATE users SET is_active=$1, token_version=token_version+1 WHERE id=$2 AND role='customer' RETURNING id", [active, id(req.params.id)]);
  if (!row) fail(404, 'Customer not found');
  res.json({ ok: true });
}

export const STATUSES = ['Awaiting Advance Payment', 'Payment Verification Pending', 'Payment Received', 'Requirements Collection', 'Development', 'Review', 'Completed', 'Cancelled'];

export async function orders(req, res) {
  const { page, size, offset } = paging(req);
  const status = STATUSES.includes(req.query.status) ? req.query.status : null;
  const rows = await query(
    `SELECT *, COUNT(*) OVER()::int AS count FROM (${ORDER_SELECT}) o
     WHERE ($1::text IS NULL OR status=$1) AND (order_no ILIKE $2 OR business_name ILIKE $2 OR owner_name ILIKE $2)
     ORDER BY id DESC LIMIT $3 OFFSET $4`, [status, search(req.query.q), size, offset]);
  res.json({ items: rows, total: rows[0]?.count ?? 0, page, size });
}

export async function updateStatus(req, res) {
  // The two payment-waiting states are set by the payment workflow only.
  const { status } = parse({ status: z.enum(STATUSES.slice(2)) }, req.body);
  await transaction(async (tx) => {
    await tx.one('SELECT id FROM orders WHERE id=$1 FOR UPDATE', [id(req.params.id)]);
    const order = await tx.one(`${ORDER_SELECT} WHERE o.id=$1`, [id(req.params.id)]);
    if (!order) fail(404, 'Order not found');
    if (status !== 'Cancelled' && !advanceReceived(order)) fail(400, 'The advance must be verified before the project can move forward');
    await tx.query('UPDATE orders SET status=$1 WHERE id=$2', [status, order.id]);
    await tx.query("INSERT INTO order_events (order_id,type,message,created_by) VALUES ($1,'status',$2,$3)", [order.id, `Status: ${status}`, req.user.id]);
  });
  res.json({ ok: true });
}

export async function addEvent(req, res) {
  const d = parse({ type: z.enum(['internal_note', 'milestone']), message: text(2000, 3) }, req.body);
  if (!(await one('SELECT 1 AS x FROM orders WHERE id=$1', [id(req.params.id)]))) fail(404, 'Order not found');
  await query('INSERT INTO order_events (order_id,type,message,created_by) VALUES ($1,$2,$3,$4)', [id(req.params.id), d.type, d.message, req.user.id]);
  res.status(201).json({ ok: true });
}

export async function getSettings(req, res) {
  const config = await settings();
  res.json({
    packages: await query('SELECT * FROM packages ORDER BY price'),
    ...config,
    upi: { ...config.upi, qrUrl: config.upi.qrFile ? `/api/files/${config.upi.qrFile}` : null },
  });
}

export async function updatePackage(req, res) {
  const d = parse({
    name: text(100, 3), price: money, advance_type: z.enum(['fixed', 'percent']), advance_value: money,
    features: z.array(text(200)).min(1).max(30), is_active: flag, is_popular: flag,
  }, req.body);
  if (d.advance_type === 'percent' && d.advance_value > 100) fail(400, 'Advance percentage cannot exceed 100');
  if (d.advance_type === 'fixed' && d.advance_value > d.price) fail(400, 'Advance cannot exceed the package price');
  const row = await one(
    `UPDATE packages SET name=$1,price=$2,advance_type=$3,advance_value=$4,features=$5,is_active=$6,is_popular=$7 WHERE id=$8 RETURNING id`,
    [d.name, d.price, d.advance_type, d.advance_value, JSON.stringify(d.features), d.is_active, d.is_popular, id(req.params.id)]);
  if (!row) fail(404, 'Package not found');
  res.json({ ok: true });
}

const save = (key, value) => query('UPDATE admin_settings SET value=$1 WHERE key=$2', [JSON.stringify(value), key]);
const lines = z.array(text(200)).max(20);

export async function updateSettings(req, res) {
  const shapes = {
    domainHosting: { enabled: flag, price: money, includes: lines, ownershipNote: text(500), expiryPolicy: text(1000) },
    tax: { percent: z.coerce.number().min(0).max(50), note: optional(500), exclusions: lines },
    contact: { email: optional(200), phone: optional(20), whatsapp: optional(20), address: optional(300) },
  };
  const { key } = req.params;
  if (!Object.hasOwn(shapes, key)) fail(404, 'Unknown setting');
  await save(key, parse(shapes[key], req.body));
  res.json({ ok: true });
}

export async function updateUpi(req, res) {
  const d = parse({
    enabled: flag, dynamicQr: flag,
    upiId: z.string().trim().max(100).regex(/^$|^[\w.-]+@[A-Za-z][\w.-]*$/, 'Use a UPI ID like name@bank'),
    holderName: optional(100), instructions: text(1000, 10),
  }, req.body);
  const old = await getSetting('upi');
  const qrFile = req.file ? await saveFile(req.file, 'public') : old.qrFile;
  if (d.enabled && (!d.upiId || !d.holderName || !(qrFile || d.dynamicQr))) {
    if (req.file) await removeFile(qrFile);
    fail(400, 'To enable UPI, set the UPI ID, account holder name and a QR code');
  }
  await save('upi', { ...d, qrFile });
  if (req.file) await removeFile(old.qrFile);
  res.json({ ok: true });
}

export async function domains(req, res) {
  const { page, size, offset } = paging(req);
  const rows = await query(
    `SELECT *, COUNT(*) OVER()::int AS total FROM (${DOMAIN_SELECT}) d
     WHERE domain_name ILIKE $1 OR business_name ILIKE $1 OR order_no ILIKE $1
     ORDER BY renewal_date NULLS FIRST, id LIMIT $2 OFFSET $3`, [search(req.query.q), size, offset]);
  res.json({ items: rows, total: rows[0]?.total ?? 0, page, size });
}

export async function updateDomain(req, res) {
  const date = z.union([z.string().date(), z.literal('')]).transform((v) => v || null);
  const d = parse({ domain_name: optional(100), registration_date: date, renewal_date: date, status: z.enum(['Pending Setup', 'Active', 'Expired', 'Cancelled']) }, req.body);
  if (d.status === 'Active' && (!d.domain_name || !d.registration_date)) fail(400, 'Enter the domain name and registration date');
  const row = await one(
    `UPDATE domain_subscriptions SET domain_name=$1, registration_date=$2::date,
       renewal_date=COALESCE($3::date, ($2::date + INTERVAL '1 year')::date), status=$4 WHERE id=$5 RETURNING id`,
    [d.domain_name, d.registration_date, d.renewal_date, d.status, id(req.params.id)]);
  if (!row) fail(404, 'Subscription not found');
  res.json({ ok: true });
}

// No e-mail/SMS provider: this records the reminder and returns a ready message the admin sends by WhatsApp.
export async function remind(req, res) {
  const d = await one(`${DOMAIN_SELECT} WHERE d.id=$1`, [id(req.params.id)]);
  if (!d?.renewal_date) fail(400, 'Set a renewal date first');
  await query('UPDATE domain_subscriptions SET last_reminder_at=now() WHERE id=$1', [d.id]);
  const { price } = await getSetting('domainHosting');
  const message = `Hello ${d.owner_name}, the domain and hosting for ${d.business_name} (${d.domain_name || d.order_no}) ${d.days_left < 0 ? 'expired' : 'is due for renewal'} on ${d.renewal_date}. Renewal is ₹${price} per year. Nothing is charged automatically; you can pay from your Developer Chowk account.`;
  res.json({ message, whatsappUrl: `https://wa.me/91${d.phone.slice(-10)}?text=${encodeURIComponent(message)}` });
}

export async function enquiries(req, res) {
  const { page, size, offset } = paging(req);
  const rows = await query('SELECT *, COUNT(*) OVER()::int AS total FROM enquiries ORDER BY id DESC LIMIT $1 OFFSET $2', [size, offset]);
  res.json({ items: rows, total: rows[0]?.total ?? 0, page, size });
}

export async function resolveEnquiry(req, res) {
  await query("UPDATE enquiries SET status='Resolved' WHERE id=$1", [id(req.params.id)]);
  res.json({ ok: true });
}

