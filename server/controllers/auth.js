import { one, query } from '../config/db.js';
import { startSession, endSession } from '../middleware/auth.js';
import { parse, text, email, phone } from '../middleware/validate.js';
import { hashPassword, verifyPassword } from '../utils/password.js';
import { fail } from '../utils/http.js';

const publicUser = ({ id, name, email, phone, role }) => ({ id, name, email, phone, role });
const password = text(100, 8);
const dummyHash = await hashPassword('timing-equaliser');

export async function register(req, res) {
  const data = parse({ name: text(100, 2), email, phone, password }, req.body);
  const user = await one(
    'INSERT INTO users (name,email,phone,password_hash) VALUES ($1,$2,$3,$4) RETURNING *',
    [data.name, data.email, data.phone, await hashPassword(data.password)]);
  await startSession(res, user);
  res.status(201).json({ user: publicUser(user) });
}

export async function login(req, res) {
  const data = parse({ email, password: text(100) }, req.body);
  const user = await one('SELECT * FROM users WHERE email=$1', [data.email]);
  const valid = await verifyPassword(data.password, user?.password_hash ?? dummyHash);
  if (!user || !valid) fail(401, 'Incorrect email or password');
  if (!user.is_active) fail(403, 'This account is disabled. Contact support.');
  await startSession(res, user);
  res.json({ user: publicUser(user) });
}

export async function logout(req, res) {
  // Invalidates every token issued to this account, not only this browser's cookie.
  if (req.user) await query('UPDATE users SET token_version=token_version+1 WHERE id=$1', [req.user.id]);
  endSession(res);
  res.json({ ok: true });
}

export const me = (req, res) => res.json({ user: req.user && publicUser(req.user) });

export async function updateProfile(req, res) {
  const data = parse({ name: text(100, 2), phone: req.user.role === 'customer' ? phone : text(20, 0) }, req.body);
  const user = await one('UPDATE users SET name=$1, phone=$2 WHERE id=$3 RETURNING *', [data.name, data.phone, req.user.id]);
  res.json({ user: publicUser(user) });
}

export async function changePassword(req, res) {
  const data = parse({ current: text(100), next: password }, req.body);
  const row = await one('SELECT password_hash FROM users WHERE id=$1', [req.user.id]);
  if (!(await verifyPassword(data.current, row.password_hash))) fail(400, 'Current password is incorrect');
  const user = await one('UPDATE users SET password_hash=$1, token_version=token_version+1 WHERE id=$2 RETURNING *',
    [await hashPassword(data.next), req.user.id]);
  await startSession(res, user);
  res.json({ ok: true });
}
