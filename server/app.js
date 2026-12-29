import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import api from './routes/index.js';
import { backendDir } from './config/env.js';
import { headers, corsPolicy, csrf, rateLimit } from './middleware/security.js';
import { errorHandler, notFound } from './middleware/error.js';

const app = express();
app.disable('x-powered-by');
// Behind one reverse proxy (Nginx, Render, Railway) set TRUST_PROXY=1 so rate limits see real client IPs.
app.set('trust proxy', Number(process.env.TRUST_PROXY || 0));
app.use(headers, corsPolicy);
app.use('/api', rateLimit({ windowMs: 15 * 60_000, max: 1000 }), csrf, express.json({ limit: '100kb' }), api, notFound);

const dist = path.join(backendDir, '../dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist, { index: false }));
  app.get('/{*path}', (req, res) => res.sendFile(path.join(dist, 'index.html')));
}
app.use(errorHandler);
export default app;
