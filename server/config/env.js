import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const backendDir = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

function required(name) {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable ${name} (see backend/.env.example)`);
  return value;
}

const jwtSecret = required('JWT_SECRET');
if (jwtSecret.length < 32) throw new Error('JWT_SECRET must be at least 32 characters');

export const env = {
  isProd: process.env.NODE_ENV === 'production',
  port: Number(process.env.PORT || 5000),
  databaseUrl: required('DATABASE_URL'),
  jwtSecret,
  corsOrigins: (process.env.CORS_ORIGIN || '').split(',').map((s) => s.trim()).filter(Boolean),
};
