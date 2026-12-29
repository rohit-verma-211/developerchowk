import { z } from 'zod';

export const text = (max = 200, min = 1) => z.string().trim().min(min, min > 1 ? `Enter at least ${min} characters` : 'Required').max(max);
export const optional = (max = 200) => z.string().trim().max(max).default('');
export const email = z.string().trim().toLowerCase().email('Enter a valid email address').max(200);
export const phone = z.string().trim().regex(/^(\+91[\s-]?)?[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number');
export const money = z.coerce.number().int('Use whole rupees').min(0).max(10_000_000);
export const flag = z.preprocess((v) => v === true || v === 'true', z.boolean());

export const parse = (shape, data) => z.object(shape).parse(data ?? {});
