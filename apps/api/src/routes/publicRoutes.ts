import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { bdPhoneSchema, customerOrderRequestSchema } from '@feni/shared';
import { getDb } from '../db/connection.js';
import { isStaffRole, optionalAuth, requireAuth, type AuthenticatedRequest } from '../middleware/auth.js';
import { getProductBySlugOrId, getShopSettings, listProducts } from '../services/catalogService.js';
import { buildInvoiceData, createOnlineOrder, hydrateOrder, ServiceError } from '../services/orderService.js';
import {
  createBkashPaymentSession,
  executeAndVerifyBkashPayment,
  isBkashGatewayConfigured,
} from '../services/bkashService.js';

export const publicRouter = Router();

publicRouter.get('/health', (_req, res) => {
  res.json({ ok: true, service: 'feni-porda-gallery-api', timestamp: new Date().toISOString() });
});

publicRouter.get('/settings', (_req, res) => {
  res.json(getShopSettings());
});

publicRouter.get('/products', optionalAuth, (req: AuthenticatedRequest, res) => {
  const staff = isStaffRole(req.user?.role);
  const includeAll = staff && req.query.includeAll === 'true';

  const products = listProducts({
    includeStaffFields: staff,
    includeNonActiveProducts: includeAll,
    q: typeof req.query.q === 'string' ? req.query.q : undefined,
    category: typeof req.query.category === 'string' ? req.query.category : undefined,
    size: typeof req.query.size === 'string' ? req.query.size : undefined,
    grade: typeof req.query.grade === 'string' ? req.query.grade : undefined,
    minPrice: req.query.minPrice ? Number(req.query.minPrice) : undefined,
    maxPrice: req.query.maxPrice ? Number(req.query.maxPrice) : undefined,
    inStock: req.query.inStock === 'true',
    featured: req.query.featured === 'true',
    status: typeof req.query.status === 'string' ? req.query.status : undefined,
    sort: typeof req.query.sort === 'string' ? req.query.sort : undefined,
  });

  res.json({ products });
});

publicRouter.get('/products/:slug', optionalAuth, (req: AuthenticatedRequest, res) => {
  const staff = isStaffRole(req.user?.role);
  const product = getProductBySlugOrId(String(req.params.slug), staff, staff);
  if (!product) {
    res.status(404).json({ error: 'পণ্যটি পাওয়া যায়নি' });
    return;
  }
  res.json({ product });
});

publicRouter.post('/orders', optionalAuth, (req: AuthenticatedRequest, res) => {
  try {
    const order = createOnlineOrder(req.body, req.user);
    res.status(201).json({ order });
  } catch (err) {
    if (err instanceof ServiceError) {
      res.status(err.status).json({ error: err.message });
      return;
    }
    throw err;
  }
});

publicRouter.get('/orders/my', requireAuth, (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const rows = db
    .prepare('SELECT id FROM online_orders WHERE customer_id = ? ORDER BY created_at DESC')
    .all(req.user!.id) as Array<{ id: string }>;
  const orders = rows.map((r) => hydrateOrder(r.id, false)).filter(Boolean);
  res.json({ orders });
});

publicRouter.post('/orders/track/request-otp', (req, res) => {
  const parsed = z
    .object({
      orderRef: z.string().trim().min(4),
      phone: bdPhoneSchema,
    })
    .safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({ error: 'অর্ডার নম্বর এবং সঠিক মোবাইল নম্বর দিন' });
    return;
  }

  const db = getDb();
  const order = db
    .prepare('SELECT id, order_ref, customer_phone FROM online_orders WHERE UPPER(order_ref) = UPPER(?)')
    .get(parsed.data.orderRef) as any;

  if (!order || order.customer_phone !== parsed.data.phone) {
    res.status(404).json({ error: 'অর্ডার নম্বর ও মোবাইল নম্বর মেলেনি' });
    return;
  }

  const otpCode = process.env.DEMO_MODE === 'false' ? String(Math.floor(100000 + Math.random() * 900000)) : '4829';
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();

  db.prepare('INSERT INTO tracking_otps (id, order_ref, phone, otp_code, expires_at) VALUES (?, ?, ?, ?, ?)').run(
    crypto.randomUUID(),
    order.order_ref,
    order.customer_phone,
    otpCode,
    expiresAt,
  );

  res.json({
    message: 'যাচাইকরণ কোড (OTP) পাঠানো হয়েছে',
    ...(process.env.DEMO_MODE !== 'false' ? { demoOtp: otpCode } : {}),
  });
});

publicRouter.get('/orders/track', optionalAuth, (req: AuthenticatedRequest, res) => {
  const orderRef = typeof req.query.orderRef === 'string' ? req.query.orderRef.trim() : '';
  const token = typeof req.query.token === 'string' ? req.query.token.trim() : '';
  const phone = typeof req.query.phone === 'string' ? req.query.phone.trim() : '';
  const otp = typeof req.query.otp === 'string' ? req.query.otp.trim() : '';

  if (!orderRef) {
    res.status(400).json({ error: 'অর্ডার নম্বর (Order Reference) দিন' });
    return;
  }

  const db = getDb();
  const row = db
    .prepare('SELECT * FROM online_orders WHERE UPPER(order_ref) = UPPER(?)')
    .get(orderRef) as any;

  if (!row) {
    res.status(404).json({ error: 'অর্ডার পাওয়া যায়নি' });
    return;
  }

  const staff = isStaffRole(req.user?.role);
  const ownsAsCustomer = req.user && row.customer_id && row.customer_id === req.user.id;
  const validToken = token && token === row.tracking_token;

  let validPhoneOtp = false;
  if (phone && otp && phone === row.customer_phone) {
    const otpRow = db
      .prepare('SELECT * FROM tracking_otps WHERE order_ref = ? AND phone = ? AND otp_code = ? ORDER BY created_at DESC LIMIT 1')
      .get(row.order_ref, phone, otp) as any;
    if (otpRow && new Date(otpRow.expires_at).getTime() > Date.now()) {
      validPhoneOtp = true;
    }
  }

  if (!staff && !ownsAsCustomer && !validToken && !validPhoneOtp) {
    res.status(403).json({
      error: 'অর্ডার ট্র্যাক করতে সঠিক ট্র্যাকিং লিংক অথবা অর্ডার নম্বর + মোবাইল OTP যাচাই করুন',
    });
    return;
  }

  const order = hydrateOrder(row.id, staff);
  res.json({ order });
});

publicRouter.post('/orders/:orderId/request', optionalAuth, (req: AuthenticatedRequest, res) => {
  const parsed = customerOrderRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid request' });
    return;
  }

  const db = getDb();
  const order = db.prepare('SELECT * FROM online_orders WHERE id = ?').get(String(req.params.orderId)) as any;
  if (!order) {
    res.status(404).json({ error: 'অর্ডার পাওয়া যায়নি' });
    return;
  }

  const owns =
    isStaffRole(req.user?.role) ||
    (req.user && order.customer_id === req.user.id) ||
    (parsed.data.trackingToken && parsed.data.trackingToken === order.tracking_token);

  if (!owns) {
    res.status(403).json({ error: 'এই অর্ডারে অনুরোধ করার অনুমতি নেই' });
    return;
  }

  if (parsed.data.requestType === 'cancel' && !['pending', 'accepted', 'packed'].includes(order.status)) {
    res.status(400).json({ error: 'পাঠানো বা ডেলিভারি সম্পন্ন অর্ডার বাতিল করা যাবে না; রিটার্ন অনুরোধ করুন' });
    return;
  }
  if (parsed.data.requestType === 'return' && order.status !== 'delivered') {
    res.status(400).json({ error: 'কেবল ডেলিভারি সম্পন্ন অর্ডারের জন্য রিটার্ন অনুরোধ করা যাবে' });
    return;
  }

  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO order_requests (id, order_id, request_type, reason, status, created_at, updated_at)
    VALUES (?, ?, ?, ?, 'requested', ?, ?)
  `).run(crypto.randomUUID(), order.id, parsed.data.requestType, parsed.data.reason, now, now);

  res.status(201).json({ order: hydrateOrder(order.id, isStaffRole(req.user?.role)) });
});

// Saved Addresses
publicRouter.get('/addresses', requireAuth, (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const rows = db
    .prepare('SELECT * FROM saved_addresses WHERE user_id = ? ORDER BY is_default DESC, created_at DESC')
    .all(req.user!.id) as any[];
  res.json({
    addresses: rows.map((a) => ({
      id: a.id,
      userId: a.user_id,
      label: a.label,
      recipientName: a.recipient_name,
      phone: a.phone,
      areaId: a.area_id,
      addressLine: a.address_line,
      isDefault: Boolean(a.is_default),
    })),
  });
});

publicRouter.post('/addresses', requireAuth, (req: AuthenticatedRequest, res) => {
  const schema = z.object({
    label: z.string().trim().min(1).max(60),
    recipientName: z.string().trim().min(2).max(120),
    phone: bdPhoneSchema,
    areaId: z.string().trim().min(1),
    addressLine: z.string().trim().min(5).max(400),
    isDefault: z.boolean().default(false),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid address' });
    return;
  }
  const db = getDb();
  const id = crypto.randomUUID();
  if (parsed.data.isDefault) {
    db.prepare('UPDATE saved_addresses SET is_default = 0 WHERE user_id = ?').run(req.user!.id);
  }
  db.prepare(`
    INSERT INTO saved_addresses (id, user_id, label, recipient_name, phone, area_id, address_line, is_default)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    req.user!.id,
    parsed.data.label,
    parsed.data.recipientName,
    parsed.data.phone,
    parsed.data.areaId,
    parsed.data.addressLine,
    parsed.data.isDefault ? 1 : 0,
  );
  res.status(201).json({
    address: {
      id,
      userId: req.user!.id,
      ...parsed.data,
    },
  });
});

publicRouter.delete('/addresses/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const db = getDb();
  db.prepare('DELETE FROM saved_addresses WHERE id = ? AND user_id = ?').run(String(req.params.id), req.user!.id);
  res.json({ ok: true });
});

// Invoices
publicRouter.get('/invoices/:type/:id', optionalAuth, (req: AuthenticatedRequest, res) => {
  const type = req.params.type;
  const id = String(req.params.id);
  const token = typeof req.query.token === 'string' ? req.query.token : '';
  if (type !== 'online' && type !== 'pos') {
    res.status(400).json({ error: 'Invalid invoice type' });
    return;
  }

  const db = getDb();
  const staff = isStaffRole(req.user?.role);

  if (type === 'pos') {
    if (!staff) {
      res.status(403).json({ error: 'অনুমতি নেই' });
      return;
    }
  } else {
    const order = db
      .prepare('SELECT customer_id, tracking_token FROM online_orders WHERE id = ? OR order_ref = ?')
      .get(id, id) as any;
    if (!order) {
      res.status(404).json({ error: 'ইনভয়েস পাওয়া যায়নি' });
      return;
    }
    const owns = (req.user && order.customer_id === req.user.id) || (token && token === order.tracking_token);
    if (!staff && !owns) {
      res.status(403).json({ error: 'ইনভয়েস দেখার অনুমতি নেই' });
      return;
    }
  }

  try {
    const invoice = buildInvoiceData(type, id);
    res.json({ invoice });
  } catch (err) {
    if (err instanceof ServiceError) {
      res.status(err.status).json({ error: err.message });
      return;
    }
    throw err;
  }
});

// bKash Tokenized Checkout API Integration
publicRouter.get('/payments/bkash/status', (_req, res) => {
  const settings = getShopSettings();
  res.json({
    gatewayConfigured: isBkashGatewayConfigured(),
    merchantNumber: settings.paymentNumber,
    accountType: settings.paymentAccountType,
  });
});

publicRouter.post('/payments/bkash/create', optionalAuth, async (req: AuthenticatedRequest, res) => {
  try {
    if (!isBkashGatewayConfigured()) {
      res.status(503).json({
        error:
          'bKash Merchant API credentials (BKASH_APP_KEY, BKASH_APP_SECRET, BKASH_USERNAME, BKASH_PASSWORD) সার্ভারে সেট করা নেই। ম্যানুয়াল মার্চেন্ট পেমেন্ট (01918244690) ব্যবহার করুন।',
      });
      return;
    }

    const orderId = typeof req.body?.orderId === 'string' ? req.body.orderId : '';
    let order = orderId ? hydrateOrder(orderId, false) : null;
    if (!order && req.body?.checkoutPayload) {
      order = createOnlineOrder(req.body.checkoutPayload, req.user);
    }
    if (!order) {
      res.status(400).json({ error: 'Valid orderId or checkoutPayload is required' });
      return;
    }

    const apiBase = (process.env.PUBLIC_API_URL || `http://${req.headers.host || 'localhost:4000'}`).replace(/\/$/, '');
    const callbackUrl = `${apiBase}/api/payments/bkash/callback`;

    const session = await createBkashPaymentSession({
      orderId: order.id,
      orderRef: order.orderRef,
      amount: order.totalAmount,
      customerPhone: order.customerPhone,
      callbackUrl,
    });

    res.json({
      order,
      paymentID: session.paymentID,
      bkashURL: session.bkashURL,
    });
  } catch (err) {
    if (err instanceof ServiceError) {
      res.status(err.status).json({ error: err.message });
      return;
    }
    console.error(err);
    res.status(500).json({ error: 'bKash গেটওয়ে শুরু করতে সমস্যা হয়েছে' });
  }
});

publicRouter.get('/payments/bkash/callback', async (req, res) => {
  const paymentID = typeof req.query.paymentID === 'string' ? req.query.paymentID : '';
  const status = typeof req.query.status === 'string' ? req.query.status : '';
  const webBase = (process.env.PUBLIC_WEB_URL || 'http://localhost:5173').replace(/\/$/, '');

  if (status !== 'success' || !paymentID) {
    res.redirect(`${webBase}/checkout?bkashStatus=${encodeURIComponent(status || 'failed')}`);
    return;
  }

  try {
    const result = await executeAndVerifyBkashPayment(paymentID);
    res.redirect(
      `${webBase}/track?orderRef=${encodeURIComponent(result.orderRef)}&token=${encodeURIComponent(result.trackingToken)}&bkashPaid=1`,
    );
  } catch (err: any) {
    res.redirect(`${webBase}/checkout?bkashError=${encodeURIComponent(err?.message || 'Payment verification failed')}`);
  }
});
