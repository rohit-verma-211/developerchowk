import { ZodError } from 'zod';

export const notFound = (req, res) => res.status(404).json({ message: 'Not found' });

// eslint-disable-next-line no-unused-vars
export function errorHandler(error, req, res, next) {
  if (error instanceof ZodError) {
    const errors = Object.fromEntries(error.issues.map((i) => [i.path.join('.'), i.message]));
    const [field, message] = Object.entries(errors)[0];
    return res.status(400).json({ message: `${field.replace(/_/g, ' ')}: ${message}`, errors });
  }
  if (error.code === '23505') {
    const messages = {
      payments_utr_live: 'This transaction reference has already been submitted',
      payments_one_pending: 'A payment for this order is already waiting for verification',
      users_email_key: 'An account with this email already exists',
    };
    return res.status(409).json({ message: messages[error.constraint] || 'That record already exists' });
  }
  const status = error.status || 500;
  if (status >= 500) console.error(error);
  if (error.type === 'entity.too.large') return res.status(413).json({ message: 'Image must be 3 MB or smaller' });
  res.status(status).json({ message: status >= 500 ? 'Something went wrong. Please try again.' : error.message });
}
