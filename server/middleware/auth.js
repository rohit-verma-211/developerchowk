import { SignJWT, jwtVerify } from 'jose';
import { env } from '../config/env.js';
import { one } from '../config/db.js';
import { fail } from '../utils/http.js';

const secret = new TextEncoder().encode(env.jwtSecret);
const COOKIE = 'devchowk_session';
const cookieOptions = { httpOnly: true, sameSite: 'lax', secure: env.isProd, path: '/' };

export async function startSession(res, user) {
  const token = await new SignJWT({ v: user.token_version })
    .setProtectedHeader({ alg: 'HS256' }).setSubject(String(user.id)).setIssuedAt().setExpirationTime('7d').sign(secret);
  res.cookie(COOKIE, token, { ...cookieOptions, maxAge: 7 * 86400_000 });
}
export const endSession = (res) => res.clearCookie(COOKIE, cookieOptions);

async function readUser(req) {
  const token = req.headers.cookie?.split(';').map((c) => c.trim().split('=')).find(([k]) => k === COOKIE)?.[1];
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret, { algorithms: ['HS256'] });
    const user = await one('SELECT id,name,email,phone,role,is_active,token_version FROM users WHERE id=$1', [payload.sub]);
    return user?.is_active && user.token_version === payload.v ? user : null;
  } catch (error) {
    if (error.code?.startsWith('ERR_J')) return null; // invalid or expired token
    throw error;
  }
}

export async function optionalAuth(req, res, next) {
  req.user = await readUser(req);
  next();
}
export async function requireAuth(req, res, next) {
  req.user = await readUser(req);
  if (!req.user) fail(401, 'Please log in');
  next();
}
export const requireRole = (role) => (req, res, next) => {
  if (req.user?.role !== role) fail(403, 'You do not have access to this');
  next();
};
