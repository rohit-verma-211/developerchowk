import cors from 'cors';
import { env } from '../config/env.js';
import { HttpError } from '../utils/http.js';

export function headers(req, res, next) {
  res.set({
    'Content-Security-Policy': "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'",
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    ...(env.isProd && { 'Strict-Transport-Security': 'max-age=31536000; includeSubDomains' }),
  });
  next();
}

export const corsPolicy = cors({ origin: env.corsOrigins.length ? env.corsOrigins : false, credentials: true });

// Cookie auth needs CSRF protection: browsers cannot add this header cross-site without passing CORS.
export function csrf(req, res, next) {
  if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) && req.get('X-Requested-With') !== 'devchowk') {
    return next(new HttpError(403, 'Request blocked'));
  }
  next();
}

// In-memory limiter (per server instance).
export function rateLimit({ windowMs, max, message = 'Too many requests. Try again later.' }) {
  const hits = new Map();
  setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of hits) if (entry.reset <= now) hits.delete(key);
  }, windowMs).unref();
  return (req, res, next) => {
    const now = Date.now();
    let entry = hits.get(req.ip);
    if (!entry || entry.reset <= now) hits.set(req.ip, (entry = { count: 0, reset: now + windowMs }));
    if (++entry.count > max) {
      res.set('Retry-After', Math.ceil((entry.reset - now) / 1000));
      return next(new HttpError(429, message));
    }
    next();
  };
}
