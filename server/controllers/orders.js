import { query, one, transaction } from '../config/db.js';
import { ORDER_SELECT, DOMAIN_SELECT, quote, settings, advanceReceived } from '../services/orderService.js';
import { parse, text, optional, email, phone, flag } from '../middleware/validate.js';
import { fail, id, paging } from '../utils/http.js';
import { z } from 'zod';

export async function ownOrder(req, value) {
  const order = await one(`${ORDER_SELECT} WHERE o.id=$1`, [id(value)]);
  // 404 (not 403) so other customers' order numbers are not revealed.
  if (!order || (req.user.role !== 'superadmin' && order.customer_id !== req.user.id)) fail(404, 'Order not found');
  return order;
}

export async function create(req, res) {
  if (req.user.role !== 'customer') fail(403, 'Log in with a customer account to place an order');
  const d = parse({
    packageCode: z.enum(['starter', 'content', 'admin']), domain: flag,
    businessName: text(150, 2), ownerName: text(100, 2), email, phone, city: text(80, 2), state: text(80, 2),
    preferredDomain: z.string().trim().toLowerCase().max(100)
      .regex(/^$|^[a-z0-9-]+(\.[a-z0-9-]+)+$/, 'Use a form like mybusiness.in').default(''),
    requirements: optional(2000),
    expectedTotal: z.coerce.number().int(),
  }, req.body);
  const config = await settings();
  const pkg = await one('SELECT * FROM packages WHERE code=$1 AND is_active', [d.packageCode]);
  if (!pkg) fail(400, 'This package is not available');
  if (d.domain && !config.domainHosting.enabled) fail(400, 'Domain + Hosting is not available right now');
  // Prices come from the database; the client only confirms what it showed.
  const q = quote(pkg, d.domain, config);
  if (q.total !== d.expectedTotal) fail(409, 'Prices have changed. Review the updated summary and confirm again.');

  const order = await transaction(async (tx) => {
    const { n } = await tx.one("SELECT nextval(pg_get_serial_sequence('orders','id'))::int AS n");
    const orderNo = `DC-${new Date().getFullYear()}-${String(n).padStart(5, '0')}`;
    await tx.query(
      `INSERT INTO orders (id,order_no,customer_id,package_id,package_code,package_name,package_price,domain_selected,
        domain_price,tax_percent,tax_amount,total,advance_due,business_name,owner_name,email,phone,city,state,preferred_domain,requirements)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21)`,
      [n, orderNo, req.user.id, pkg.id, pkg.code, pkg.name, q.packagePrice, d.domain, q.domainPrice, q.taxPercent, q.taxAmount,
        q.total, q.advance, d.businessName, d.ownerName, d.email, d.phone, d.city, d.state, d.domain ? d.preferredDomain : '', d.requirements]);
    await tx.query("INSERT INTO order_events (order_id,type,message,created_by) VALUES ($1,'status','Order created',$2)", [n, req.user.id]);
    return tx.one(`${ORDER_SELECT} WHERE o.id=$1`, [n]);
  });
  res.status(201).json({ order });
}

export async function mine(req, res) {
  const { page, size, offset } = paging(req);
  const orders = await query(`${ORDER_SELECT} WHERE o.customer_id=$1 ORDER BY o.id DESC LIMIT $2 OFFSET $3`, [req.user.id, size, offset]);
  const { total } = await one('SELECT COUNT(*)::int AS total FROM orders WHERE customer_id=$1', [req.user.id]);
  res.json({ items: orders, total, page, size });
}

export async function overview(req, res) {
  const orders = await query(`${ORDER_SELECT} WHERE o.customer_id=$1 ORDER BY o.id DESC`, [req.user.id]);
  const domains = await query(`${DOMAIN_SELECT} WHERE d.customer_id=$1 ORDER BY d.renewal_date NULLS FIRST`, [req.user.id]);
  const open = orders.filter((o) => o.status !== 'Cancelled');
  res.json({
    stats: {
      totalOrders: orders.length,
      activeProjects: open.filter((o) => advanceReceived(o) && o.status !== 'Completed').length,
      completed: open.filter((o) => o.status === 'Completed').length,
      pendingPayments: open.reduce((sum, o) => sum + o.balance, 0),
    },
    recent: orders.slice(0, 5),
    domains,
  });
}

export async function detail(req, res) {
  const order = await ownOrder(req, req.params.id);
  const isAdmin = req.user.role === 'superadmin';
  const events = await query(
    `SELECT id,type,message,created_at FROM order_events WHERE order_id=$1 ${isAdmin ? '' : "AND type<>'internal_note'"} ORDER BY id`, [order.id]);
  const payments = await query(
    `SELECT id,kind,source,amount,utr,status,created_at,verified_at,rejection_reason,receipt_no,
       (screenshot_path IS NOT NULL) AS has_screenshot FROM payments WHERE order_id=$1 ORDER BY id DESC`, [order.id]);
  const domain = await one(`${DOMAIN_SELECT} WHERE d.order_id=$1`, [order.id]);
  res.json({ order, events, payments, domain });
}

export async function addRequirement(req, res) {
  const order = await ownOrder(req, req.params.id);
  const { message } = parse({ message: text(2000, 5) }, req.body);
  if (['Completed', 'Cancelled'].includes(order.status)) fail(400, 'This order is closed. Contact support instead.');
  await query("INSERT INTO order_events (order_id,type,message,created_by) VALUES ($1,'requirement',$2,$3)", [order.id, message, req.user.id]);
  res.status(201).json({ ok: true });
}

export async function support(req, res) {
  const { message } = parse({ message: text(1500, 5) }, req.body);
  await query('INSERT INTO enquiries (user_id,name,contact,message) VALUES ($1,$2,$3,$4)',
    [req.user.id, req.user.name, `${req.user.email} ${req.user.phone}`, message]);
  res.status(201).json({ ok: true });
}
