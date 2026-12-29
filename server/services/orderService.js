import { query, one } from '../config/db.js';

export const settings = async () => Object.fromEntries((await query('SELECT key,value FROM admin_settings')).map((r) => [r.key, r.value]));
export const getSetting = async (key) => (await one('SELECT value FROM admin_settings WHERE key=$1', [key])).value;

export function quote(pkg, wantsDomain, config) {
  const domainPrice = wantsDomain ? config.domainHosting.price : 0;
  const subtotal = pkg.price + domainPrice;
  const taxPercent = Number(config.tax.percent) || 0;
  const taxAmount = Math.round((subtotal * taxPercent) / 100);
  const total = subtotal + taxAmount;
  const advance = pkg.advance_type === 'percent' ? Math.ceil((total * pkg.advance_value) / 100) : pkg.advance_value;
  return { packagePrice: pkg.price, domainPrice, taxPercent, taxAmount, total, advance: Math.min(advance, total) };
}

// Paid amounts are always derived from payments the Super Admin verified.
export const ORDER_SELECT = `
  SELECT o.*, o.tax_percent::float AS tax_percent,
    COALESCE(p.paid,0)::int AS paid,
    GREATEST(o.total - COALESCE(p.paid,0),0)::int AS balance,
    CASE WHEN p.pending > 0 THEN 'Verification Pending'
         WHEN COALESCE(p.paid,0) > 0 THEN 'Verified'
         WHEN p.last_status = 'Rejected' THEN 'Rejected'
         ELSE 'Not Paid' END AS payment_status
  FROM orders o
  LEFT JOIN LATERAL (
    SELECT SUM(amount) FILTER (WHERE status='Verified') AS paid,
           COUNT(*) FILTER (WHERE status='Verification Pending') AS pending,
           (array_agg(status ORDER BY id DESC))[1] AS last_status
    FROM payments WHERE order_id=o.id AND kind='order') p ON TRUE`;

export const advanceReceived = (order) => order.paid >= order.advance_due;

/** Creates the domain record once the advance is verified. Safe to call repeatedly. */
export async function provision(tx, order) {
  if (order.domain_selected) {
    await tx.query(
      `INSERT INTO domain_subscriptions (order_id,customer_id,domain_name) VALUES ($1,$2,$3) ON CONFLICT (order_id) DO NOTHING`,
      [order.id, order.customer_id, order.preferred_domain]);
  }
}

// An Active subscription past its date is reported as Expired.
export const DOMAIN_SELECT = `
  SELECT d.id, d.order_id, d.customer_id, d.domain_name, d.registration_date, d.renewal_date, d.last_reminder_at,
    CASE WHEN d.status='Active' AND d.renewal_date < CURRENT_DATE THEN 'Expired' ELSE d.status END AS status,
    (d.renewal_date - CURRENT_DATE)::int AS days_left,
    o.order_no, o.business_name, o.owner_name, o.phone, o.email
  FROM domain_subscriptions d JOIN orders o ON o.id=d.order_id`;
