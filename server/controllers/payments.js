import { query, one, transaction } from '../config/db.js';
import { ORDER_SELECT, DOMAIN_SELECT, getSetting, provision } from '../services/orderService.js';
import { saveFile, removeFile, sendFile } from '../middleware/upload.js';
import { parse, text, money } from '../middleware/validate.js';
import { ownOrder } from './orders.js';
import { fail, id, paging, search } from '../utils/http.js';
import { z } from 'zod';

const utr = z.string().trim().toUpperCase().regex(/^[A-Z0-9]{8,35}$/, 'Enter the 8–35 character reference shown by your UPI app (letters and digits only)');
const RENEWAL_WINDOW = 60;

async function renewalInfo(order) {
  const domain = await one(`${DOMAIN_SELECT} WHERE d.order_id=$1`, [order.id]);
  if (!domain?.renewal_date || domain.status === 'Cancelled' || domain.days_left > RENEWAL_WINDOW) return null;
  return { amount: (await getSetting('domainHosting')).price, renewalDate: domain.renewal_date };
}

export async function paymentPage(req, res) {
  const order = await ownOrder(req, req.params.id);
  const kind = req.query.kind === 'renewal' ? 'renewal' : 'order';
  const upi = await getSetting('upi');
  const renewal = kind === 'renewal' ? await renewalInfo(order) : null;
  if (kind === 'renewal' && !renewal) fail(400, 'No renewal is due for this order');
  const amount = kind === 'renewal' ? renewal.amount
    : order.paid < order.advance_due ? order.advance_due - order.paid : order.balance;
  const pending = await one("SELECT id,amount,utr,created_at FROM payments WHERE order_id=$1 AND kind=$2 AND status='Verification Pending'", [order.id, kind]);
  const rejected = await one('SELECT status,rejection_reason FROM payments WHERE order_id=$1 AND kind=$2 ORDER BY id DESC LIMIT 1', [order.id, kind]);
  const available = Boolean(upi.enabled && (upi.qrFile || (upi.dynamicQr && upi.upiId)));
  res.json({
    order, kind, amount, pending,
    rejectionReason: rejected?.status === 'Rejected' ? rejected.rejection_reason : null,
    upi: available ? {
      upiId: upi.upiId, holderName: upi.holderName, instructions: upi.instructions,
      qrUrl: upi.qrFile ? `/api/files/${upi.qrFile}` : null,
      uri: upi.dynamicQr && upi.upiId && amount > 0
        ? `upi://pay?${new URLSearchParams({ pa: upi.upiId, pn: upi.holderName, am: amount.toFixed(2), cu: 'INR', tn: order.order_no }).toString().replace(/\+/g, '%20')}`
        : null,
    } : null,
  });
}

export async function submit(req, res) {
  const d = parse({ orderId: z.coerce.number().int(), amount: money.min(1), utr, kind: z.enum(['order', 'renewal']).default('order') }, req.body);
  const order = await ownOrder(req, d.orderId);
  if (order.customer_id !== req.user.id) fail(403, 'Only the customer can submit this payment');
  if (!(await getSetting('upi')).enabled) fail(400, 'UPI payments are currently disabled');
  if (order.status === 'Cancelled') fail(400, 'This order is cancelled');
  if (d.kind === 'order' && d.amount > order.balance) fail(400, `Amount cannot be more than the balance of ₹${order.balance}`);
  if (d.kind === 'renewal') {
    const renewal = await renewalInfo(order);
    if (!renewal || d.amount !== renewal.amount) fail(400, renewal ? `Renewal amount is ₹${renewal.amount}` : 'No renewal is due');
  }
  if (!req.file) fail(400, 'Attach the payment screenshot');

  const file = await saveFile(req.file, 'private');
  try {
    const payment = await transaction(async (tx) => {
      const row = await tx.one(
        `INSERT INTO payments (order_id,customer_id,kind,amount,utr,screenshot_path) VALUES ($1,$2,$3,$4,$5,$6)
         RETURNING id,amount,utr,status,created_at`,
        [order.id, req.user.id, d.kind, d.amount, d.utr, file]);
      if (d.kind === 'order') {
        await tx.query("UPDATE orders SET status='Payment Verification Pending' WHERE id=$1 AND status='Awaiting Advance Payment'", [order.id]);
      }
      return row;
    });
    res.status(201).json({ payment });
  } catch (error) {
    await removeFile(file);
    throw error;
  }
}

export async function history(req, res) {
  const { page, size, offset } = paging(req);
  const rows = await query(
    `SELECT p.id,p.kind,p.amount,p.utr,p.status,p.created_at,p.verified_at,p.rejection_reason,p.receipt_no,
       o.id AS order_id,o.order_no, COUNT(*) OVER()::int AS total
     FROM payments p JOIN orders o ON o.id=p.order_id WHERE p.customer_id=$1 ORDER BY p.id DESC LIMIT $2 OFFSET $3`,
    [req.user.id, size, offset]);
  res.json({ items: rows, total: rows[0]?.total ?? 0, page, size });
}

async function visiblePayment(req) {
  const p = await one('SELECT * FROM payments WHERE id=$1', [id(req.params.id)]);
  if (!p || (req.user.role !== 'superadmin' && p.customer_id !== req.user.id)) fail(404, 'Payment not found');
  return p;
}

export async function screenshot(req, res) {
  const p = await visiblePayment(req);
  if (!p.screenshot_path) fail(404, 'No screenshot');
  res.set('Cache-Control', 'private, no-store');
  await sendFile(res, p.screenshot_path);
}

export async function receipt(req, res) {
  const p = await visiblePayment(req);
  if (p.status !== 'Verified') fail(400, 'A receipt is available only after the payment is verified');
  const order = await one(`${ORDER_SELECT} WHERE o.id=$1`, [p.order_id]);
  const { paid } = await one(
    "SELECT COALESCE(SUM(amount),0)::int AS paid FROM payments WHERE order_id=$1 AND kind='order' AND status='Verified' AND (verified_at,id) <= (SELECT verified_at,id FROM payments WHERE id=$2)",
    [p.order_id, p.id]);
  const { screenshot_path, ...payment } = p;
  res.json({ payment, order, paidToDate: paid, balanceAfter: Math.max(order.total - paid, 0), contact: await getSetting('contact') });
}

// ---------- Super Admin ----------

export async function adminList(req, res) {
  const { page, size, offset } = paging(req);
  const status = ['Verification Pending', 'Verified', 'Rejected'].includes(req.query.status) ? req.query.status : null;
  const rows = await query(
    `SELECT p.id,p.kind,p.source,p.amount,p.utr,p.status,p.created_at,p.verified_at,p.rejection_reason,p.receipt_no,
       (p.screenshot_path IS NOT NULL) AS has_screenshot, o.id AS order_id, o.order_no, o.owner_name AS customer_name,
       o.phone, o.total, o.advance_due, o.balance, COUNT(*) OVER()::int AS count
     FROM payments p JOIN (${ORDER_SELECT}) o ON o.id=p.order_id
     WHERE ($1::text IS NULL OR p.status=$1) AND (o.order_no ILIKE $2 OR p.utr ILIKE $2 OR o.owner_name ILIKE $2 OR o.phone ILIKE $2)
     ORDER BY p.id DESC LIMIT $3 OFFSET $4`,
    [status, search(req.query.q), size, offset]);
  res.json({ items: rows, total: rows[0]?.count ?? 0, page, size });
}

export async function audit(req, res) {
  const rows = await query(
    `SELECT l.action,l.detail,l.created_at,u.name AS admin_name FROM payment_audit_logs l
     JOIN users u ON u.id=l.admin_id WHERE l.payment_id=$1 ORDER BY l.id`, [id(req.params.id)]);
  res.json({ items: rows });
}

const log = (tx, paymentId, adminId, action, detail = '') =>
  tx.query('INSERT INTO payment_audit_logs (payment_id,admin_id,action,detail) VALUES ($1,$2,$3,$4)', [paymentId, adminId, action, detail]);

// Row locks serialise concurrent approvals and manual entries for the same order.
const lockOrder = (tx, orderId) => tx.one('SELECT id FROM orders WHERE id=$1 FOR UPDATE', [orderId]);

async function extendSubscription(tx, orderId) {
  await tx.query(
    `UPDATE domain_subscriptions SET renewal_date=(COALESCE(renewal_date,CURRENT_DATE) + INTERVAL '1 year')::date,
       status='Active', last_reminder_at=NULL WHERE order_id=$1`, [orderId]);
}

async function markVerified(tx, payment, adminId) {
  const receiptNo = `RCPT-${new Date().getFullYear()}-${String(payment.id).padStart(5, '0')}`;
  await tx.query("UPDATE payments SET status='Verified', verified_at=now(), verified_by=$1, receipt_no=$2 WHERE id=$3",
    [adminId, receiptNo, payment.id]);
  if (payment.kind === 'renewal') return extendSubscription(tx, payment.order_id);
  const order = await tx.one(`${ORDER_SELECT} WHERE o.id=$1`, [payment.order_id]);
  if (order.paid >= order.advance_due && order.status !== 'Cancelled') {
    if (['Awaiting Advance Payment', 'Payment Verification Pending'].includes(order.status)) {
      await tx.query("UPDATE orders SET status='Payment Received' WHERE id=$1", [order.id]);
      await tx.query("INSERT INTO order_events (order_id,type,message,created_by) VALUES ($1,'status','Advance payment received',$2)", [order.id, adminId]);
    }
    await provision(tx, order);
  } else {
    await tx.query("UPDATE orders SET status='Awaiting Advance Payment' WHERE id=$1 AND status='Payment Verification Pending'", [order.id]);
  }
}

async function lockPending(tx, paymentId) {
  const ref = await tx.one('SELECT order_id FROM payments WHERE id=$1', [paymentId]);
  if (!ref) fail(404, 'Payment not found');
  await lockOrder(tx, ref.order_id);
  const payment = await tx.one('SELECT * FROM payments WHERE id=$1 FOR UPDATE', [paymentId]);
  if (payment.status !== 'Verification Pending') fail(409, `This payment is already ${payment.status.toLowerCase()}`);
  return payment;
}

export async function approve(req, res) {
  // The admin must state that they found the money in their own bank / UPI history.
  if (req.body?.confirmedInBank !== true) fail(400, 'Confirm that you checked this transaction in your bank or UPI history');
  await transaction(async (tx) => {
    const payment = await lockPending(tx, id(req.params.id));
    await markVerified(tx, payment, req.user.id);
    await log(tx, payment.id, req.user.id, 'approved', `₹${payment.amount}, UTR ${payment.utr}`);
  });
  res.json({ ok: true });
}

export async function reject(req, res) {
  const { reason } = parse({ reason: text(500, 5) }, req.body);
  await transaction(async (tx) => {
    const payment = await lockPending(tx, id(req.params.id));
    await tx.query("UPDATE payments SET status='Rejected', rejection_reason=$1, verified_at=now(), verified_by=$2 WHERE id=$3",
      [reason, req.user.id, payment.id]);
    if (payment.kind === 'order') {
      await tx.query("UPDATE orders SET status='Awaiting Advance Payment' WHERE id=$1 AND status='Payment Verification Pending'", [payment.order_id]);
    }
    await log(tx, payment.id, req.user.id, 'rejected', reason);
  });
  res.json({ ok: true });
}

/** Money the admin received outside the website (cash, direct UPI, bank transfer). */
export async function record(req, res) {
  const d = parse({ orderId: z.coerce.number().int(), amount: money.min(1), utr: text(35, 3), kind: z.enum(['order', 'renewal']).default('order') }, req.body);
  await transaction(async (tx) => {
    if (!(await lockOrder(tx, id(d.orderId)))) fail(404, 'Order not found');
    const order = await tx.one(`${ORDER_SELECT} WHERE o.id=$1`, [d.orderId]);
    if (order.status === 'Cancelled') fail(400, 'This order is cancelled');
    if (order.payment_status === 'Verification Pending') fail(409, 'Approve or reject the pending submission first');
    if (d.kind === 'order' && d.amount > order.balance) fail(400, `Balance is only ₹${order.balance}`);
    if (d.kind === 'renewal' && !(await tx.one('SELECT 1 AS x FROM domain_subscriptions WHERE order_id=$1', [order.id]))) {
      fail(400, 'This order has no domain subscription');
    }
    const payment = await tx.one(
      "INSERT INTO payments (order_id,customer_id,kind,source,amount,utr) VALUES ($1,$2,$3,'admin',$4,$5) RETURNING *",
      [order.id, order.customer_id, d.kind, d.amount, d.utr.toUpperCase()]);
    await markVerified(tx, payment, req.user.id);
    await log(tx, payment.id, req.user.id, 'recorded', `₹${d.amount}, ref ${d.utr}`);
  });
  res.status(201).json({ ok: true });
}
