import fs from 'node:fs/promises';
import path from 'node:path';
import { backendDir } from './env.js';
import { pool, query, one } from './db.js';
import { PACKAGES, SETTINGS } from './defaults.js';
import { hashPassword } from '../utils/password.js';

const schema = await fs.readFile(path.join(backendDir, 'models/schema.sql'), 'utf8');
await pool.query(schema);

// Seeding never overwrites what the admin has edited.
for (const p of PACKAGES) {
  await query(
    `INSERT INTO packages (code,name,price,advance_value,features,is_popular)
     VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT (code) DO NOTHING`,
    [p.code, p.name, p.price, p.advance, JSON.stringify(p.features), Boolean(p.popular)]);
}
for (const [key, value] of Object.entries(SETTINGS)) {
  await query('INSERT INTO admin_settings (key,value) VALUES ($1,$2) ON CONFLICT (key) DO NOTHING', [key, JSON.stringify(value)]);
}

const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD;
if (!(await one("SELECT 1 AS x FROM users WHERE role='superadmin'"))) {
  if (!email || !password || password.length < 10) {
    console.error('Set ADMIN_EMAIL and ADMIN_PASSWORD (10+ characters) to create the Super Admin.');
    process.exitCode = 1;
  } else {
    await query("INSERT INTO users (name,email,phone,password_hash,role) VALUES ('Super Admin',$1,'',$2,'superadmin')",
      [email, await hashPassword(password)]);
    console.log(`Super Admin created: ${email}`);
  }
}
console.log('Database ready.');
await pool.end();
