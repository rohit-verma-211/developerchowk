import { Router } from 'express';
import * as auth from '../controllers/auth.js';
import * as pub from '../controllers/public.js';
import * as orders from '../controllers/orders.js';
import * as payments from '../controllers/payments.js';
import * as admin from '../controllers/admin.js';
import { requireAuth, optionalAuth, requireRole } from '../middleware/auth.js';
import { multipart } from '../middleware/upload.js';
import { rateLimit } from '../middleware/security.js';

const api = Router();
const authLimit = rateLimit({ windowMs: 15 * 60_000, max: 30, message: 'Too many attempts. Try again in a few minutes.' });
const formLimit = rateLimit({ windowMs: 15 * 60_000, max: 20 });

api.post('/auth/register', authLimit, auth.register);
api.post('/auth/login', authLimit, auth.login);
api.post('/auth/logout', optionalAuth, auth.logout);
api.get('/auth/me', optionalAuth, auth.me);
api.put('/auth/profile', requireAuth, auth.updateProfile);
api.put('/auth/password', authLimit, requireAuth, auth.changePassword);

api.get('/packages', pub.packages);
api.post('/contact', formLimit, pub.contact);
api.get('/files/public/:name', pub.publicFile);

api.post('/orders', requireAuth, orders.create);
api.get('/orders', requireAuth, orders.mine);
api.get('/orders/overview', requireAuth, orders.overview);
api.get('/orders/:id', requireAuth, orders.detail);
api.post('/orders/:id/requirements', requireAuth, orders.addRequirement);
api.get('/orders/:id/payment', requireAuth, payments.paymentPage);
api.post('/support', formLimit, requireAuth, orders.support);

api.get('/payments', requireAuth, payments.history);
api.post('/payments', formLimit, requireAuth, multipart, payments.submit);
api.get('/payments/:id/screenshot', requireAuth, payments.screenshot);
api.get('/payments/:id/receipt', requireAuth, payments.receipt);

const su = Router();
su.use(requireAuth, requireRole('superadmin'));
su.get('/analytics', admin.analytics);
su.get('/customers', admin.customers);
su.get('/customers/:id', admin.customer);
su.put('/customers/:id', admin.setCustomerActive);
su.get('/orders', admin.orders);
su.put('/orders/:id/status', admin.updateStatus);
su.post('/orders/:id/events', admin.addEvent);
su.get('/payments', payments.adminList);
su.post('/payments', payments.record);
su.post('/payments/:id/approve', payments.approve);
su.post('/payments/:id/reject', payments.reject);
su.get('/payments/:id/audit', payments.audit);
su.get('/settings', admin.getSettings);
su.put('/packages/:id', admin.updatePackage);
su.put('/settings/:key', admin.updateSettings);
su.put('/upi', multipart, admin.updateUpi);
su.get('/domains', admin.domains);
su.put('/domains/:id', admin.updateDomain);
su.post('/domains/:id/remind', admin.remind);
su.get('/enquiries', admin.enquiries);
su.put('/enquiries/:id', admin.resolveEnquiry);
api.use('/admin', su);

export default api;
