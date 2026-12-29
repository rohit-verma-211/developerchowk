import { query } from '../config/db.js';
import { settings } from '../services/orderService.js';
import { sendFile } from '../middleware/upload.js';
import { parse, text } from '../middleware/validate.js';
import { fail } from '../utils/http.js';

export const packages = async (req, res) => {
  const [list, config] = await Promise.all([query('SELECT * FROM packages WHERE is_active ORDER BY price'), settings()]);
  res.json({ packages: list, domainHosting: config.domainHosting, tax: config.tax, contact: config.contact });
};

export async function contact(req, res) {
  const data = parse({ name: text(100, 2), contact: text(150, 5), message: text(1500, 5) }, req.body);
  await query('INSERT INTO enquiries (name,contact,message) VALUES ($1,$2,$3)', [data.name, data.contact, data.message]);
  res.status(201).json({ ok: true });
}

export async function publicFile(req, res) {
  if (!/^[0-9a-f-]{36}\.(jpg|png|webp)$/.test(req.params.name)) fail(404, 'Not found');
  await sendFile(res, `public/${req.params.name}`);
}
