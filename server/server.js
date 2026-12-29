import app from './app.js';
import { env } from './config/env.js';
import { pool } from './config/db.js';

await pool.query('SELECT 1'); // fail fast if the database is unreachable
const server = app.listen(env.port, () => console.log(`Developer Chowk running on http://localhost:${env.port}`));

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => server.close(() => pool.end().then(() => process.exit(0))));
}
