import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import multer from 'multer';
import {
  orderStatusUpdateSchema,
  paymentVerifySchema,
  productInputSchema,
  resolveOrderRequestSchema,
  shopSettingsSchema,
  slugify,
  toCsv,
  getDhakaDayBoundsUtc,
} from '@feni/shared';
import { getDb, withTransaction } from '../db/connection.js';
import { requireAuth, requireRole, type AuthenticatedRequest } from '../middleware/auth.js';
import { getProductBySlugOrId, getShopSettings } from '../services/catalogService.js';
import {
  createPosSale,
  createPurchase,
  createStockAdjustment,
  hydratePosSale,
  listPurchases,
} from '../services/inventoryAndPosService.js';
import {
  createManualLedgerEntry,
  getDashboardSummary,
  getMoneyOverview,
  getReportsData,
  listLedgerEntries,
  recordMoneyTransaction,
  reverseLedgerSettlement,
  settleLedgerEntry,
  submitDailyCash,
} from '../services/ledgerAndMoneyService.js';
import {
  hydrateOrder,
  resolveOrderRequest,
  ServiceError,
  transitionOrderStatus,
  verifyOrRejectOrderPayment,
} from '../services/orderService.js';

export const adminRouter = Router();

adminRouter.use(requireAuth);

const uploadsDir = path.resolve(process.cwd(), 'uploads');
fs.mkdirSync(uploadsDir, { recursive: true });

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, uploadsDir),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname || '.png').toLowerCase() || '.png';
      cb(null, `${Date.now()}-${crypto.randomBytes(4).toString('hex')}${ext}`);
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
});

function handleErr(res: any, err: unknown): void {
  if (err instanceof ServiceError) {
    res.status(err.status).json({ error: err.message });
    return;
  }
  console.error(err);
  res.status(500).json({ error: 'সার্ভারে একটি ত্রুটি ঘটেছে' });
}

// Dashboard
adminRouter.get(
  '/dashboard',
  requireRole('owner', 'salesperson', 'inventory_staff'),
  (req, res) => {
    const fromDate = typeof req.query.fromDate === 'string' ? req.query.fromDate : undefined;
    const toDate = typeof req.query.toDate === 'string' ? req.query.toDate : undefined;
    res.json(getDashboardSummary(fromDate, toDate));
  },
);

// Settings
adminRouter.put('/settings', requireRole('owner'), (req, res) => {
  const parsed = shopSettingsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid settings' });
    return;
  }
  const d = parsed.data;
  const db = getDb();
  db.prepare(`
    UPDATE shop_settings
    SET payment_number = ?, payment_account_type = ?, enabled_payment_methods = ?,
        delivery_areas = ?, max_salesperson_discount_percent = ?, updated_at = ?
    WHERE id = 1
  `).run(
    d.paymentNumber,
    d.paymentAccountType,
    JSON.stringify(d.enabledPaymentMethods),
    JSON.stringify(d.deliveryAreas),
    d.maxSalespersonDiscountPercent,
    new Date().toISOString(),
  );
  res.json(getShopSettings());
});

// Upload image
adminRouter.post(
  '/upload',
  requireRole('owner', 'inventory_staff'),
  upload.single('file'),
  (req, res) => {
    if (!req.file) {
      res.status(400).json({ error: 'কোনো ফাইল আপলোড করা হয়নি' });
      return;
    }
    res.status(201).json({ url: `/uploads/${req.file.filename}` });
  },
);

// Products CRUD & CSV
adminRouter.post('/products', requireRole('owner', 'inventory_staff'), (req, res) => {
  const parsed = productInputSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid product' });
    return;
  }
  const input = parsed.data;
  try {
    const product = withTransaction((db) => {
      const productId = crypto.randomUUID();
      const now = new Date().toISOString();
      const baseSlug = input.slug ? slugify(input.slug) : slugify(input.nameEn) || `prod-${productId.slice(0, 6)}`;
      const dupSlug = db.prepare('SELECT id FROM products WHERE slug = ?').get(baseSlug);
      const finalSlug = dupSlug ? `${baseSlug}-${productId.slice(0, 4)}` : baseSlug;

      db.prepare(`
        INSERT INTO products (id, category_id, slug, name_bn, name_en, description_bn, description_en, images, status, featured, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        productId,
        input.categoryId,
        finalSlug,
        input.nameBn,
        input.nameEn,
        input.descriptionBn,
        input.descriptionEn,
        JSON.stringify(input.images),
        input.status,
        input.featured ? 1 : 0,
        now,
        now,
      );

      for (const v of input.variants) {
        const dupSku = db.prepare('SELECT id FROM product_variants WHERE sku = ?').get(v.sku);
        if (dupSku) throw new ServiceError(`SKU "${v.sku}" ইতিমধ্যে ব্যবহৃত হয়েছে`, 409);

        db.prepare(`
          INSERT INTO product_variants (id, product_id, sku, size, quality_grade, material_or_color, purchase_cost, selling_price, offer_price, stock_qty, low_stock_threshold, is_active, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          crypto.randomUUID(),
          productId,
          v.sku,
          v.size,
          v.qualityGrade,
          v.materialOrColor || null,
          v.purchaseCost,
          v.sellingPrice,
          v.offerPrice ?? null,
          v.stockQty,
          v.lowStockThreshold,
          v.isActive ? 1 : 0,
          now,
          now,
        );
      }

      return getProductBySlugOrId(productId, true, true)!;
    });
    res.status(201).json({ product });
  } catch (err) {
    handleErr(res, err);
  }
});

adminRouter.put('/products/:id', requireRole('owner', 'inventory_staff'), (req, res) => {
  const parsed = productInputSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid product' });
    return;
  }
  const input = parsed.data;
  const productId = String(req.params.id);

  try {
    const product = withTransaction((db) => {
      const existing = db.prepare('SELECT id FROM products WHERE id = ?').get(productId);
      if (!existing) throw new ServiceError('পণ্য পাওয়া যায়নি', 404);
      const now = new Date().toISOString();

      db.prepare(`
        UPDATE products
        SET category_id = ?, name_bn = ?, name_en = ?, description_bn = ?, description_en = ?,
            images = ?, status = ?, featured = ?, updated_at = ?
        WHERE id = ?
      `).run(
        input.categoryId,
        input.nameBn,
        input.nameEn,
        input.descriptionBn,
        input.descriptionEn,
        JSON.stringify(input.images),
        input.status,
        input.featured ? 1 : 0,
        now,
        productId,
      );

      for (const v of input.variants) {
        if (v.id) {
          db.prepare(`
            UPDATE product_variants
            SET sku = ?, size = ?, quality_grade = ?, material_or_color = ?,
                purchase_cost = ?, selling_price = ?, offer_price = ?,
                low_stock_threshold = ?, is_active = ?, updated_at = ?
            WHERE id = ? AND product_id = ?
          `).run(
            v.sku,
            v.size,
            v.qualityGrade,
            v.materialOrColor || null,
            v.purchaseCost,
            v.sellingPrice,
            v.offerPrice ?? null,
            v.lowStockThreshold,
            v.isActive ? 1 : 0,
            now,
            v.id,
            productId,
          );
        } else {
          db.prepare(`
            INSERT INTO product_variants (id, product_id, sku, size, quality_grade, material_or_color, purchase_cost, selling_price, offer_price, stock_qty, low_stock_threshold, is_active, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `).run(
            crypto.randomUUID(),
            productId,
            v.sku,
            v.size,
            v.qualityGrade,
            v.materialOrColor || null,
            v.purchaseCost,
            v.sellingPrice,
            v.offerPrice ?? null,
            v.stockQty,
            v.lowStockThreshold,
            v.isActive ? 1 : 0,
            now,
            now,
          );
        }
      }
      return getProductBySlugOrId(productId, true, true)!;
    });
    res.json({ product });
  } catch (err) {
    handleErr(res, err);
  }
});

adminRouter.patch('/products/:id/quick', requireRole('owner', 'inventory_staff'), (req, res) => {
  const productId = String(req.params.id);
  const { status, featured } = req.body || {};
  const db = getDb();
  const existing = db.prepare('SELECT * FROM products WHERE id = ?').get(productId) as any;
  if (!existing) {
    res.status(404).json({ error: 'পণ্য পাওয়া যায়নি' });
    return;
  }

  const nextStatus =
    status && ['draft', 'active', 'archived'].includes(status) ? status : existing.status;
  const nextFeatured =
    typeof featured === 'boolean' ? (featured ? 1 : 0) : existing.featured;

  db.prepare('UPDATE products SET status = ?, featured = ?, updated_at = ? WHERE id = ?').run(
    nextStatus,
    nextFeatured,
    new Date().toISOString(),
    productId,
  );
  res.json({ product: getProductBySlugOrId(productId, true, true) });
});

adminRouter.post('/products/bulk-status', requireRole('owner', 'inventory_staff'), (req, res) => {
  const ids = Array.isArray(req.body?.productIds) ? req.body.productIds : [];
  const status = req.body?.status;
  if (ids.length === 0 || !['draft', 'active', 'archived'].includes(status)) {
    res.status(400).json({ error: 'সঠিক পণ্য এবং স্ট্যাটাস নির্বাচন করুন' });
    return;
  }
  const now = new Date().toISOString();
  withTransaction((db) => {
    const stmt = db.prepare('UPDATE products SET status = ?, updated_at = ? WHERE id = ?');
    for (const id of ids) {
      stmt.run(status, now, String(id));
    }
  });
  res.json({ updated: ids.length, status });
});

adminRouter.delete('/products/:id', requireRole('owner', 'inventory_staff'), (req, res) => {
  const productId = String(req.params.id);
  const db = getDb();
  const existing = db.prepare('SELECT id FROM products WHERE id = ?').get(productId);
  if (!existing) {
    res.status(404).json({ error: 'পণ্য পাওয়া যায়নি' });
    return;
  }

  // Check if any variant of this product is referenced by orders, POS, or purchases
  const refOrder = db.prepare('SELECT id FROM order_items WHERE product_id = ? LIMIT 1').get(productId);
  const refPos = db.prepare('SELECT id FROM pos_sale_items WHERE product_id = ? LIMIT 1').get(productId);
  const refMov = db
    .prepare(
      'SELECT sm.id FROM stock_movements sm JOIN product_variants pv ON pv.id = sm.variant_id WHERE pv.product_id = ? LIMIT 1',
    )
    .get(productId);

  if (refOrder || refPos || refMov) {
    db.prepare("UPDATE products SET status = 'archived', updated_at = ? WHERE id = ?").run(
      new Date().toISOString(),
      productId,
    );
    res.json({ action: 'archived', message: 'পূর্বের অর্ডার/ইনভয়েস সংরক্ষণের জন্য পণ্যটি আর্কাইভ করা হয়েছে।' });
    return;
  }

  db.prepare('DELETE FROM products WHERE id = ?').run(productId);
  res.json({ action: 'deleted', message: 'পণ্যটি স্থায়ীভাবে মুছে ফেলা হয়েছে।' });
});

adminRouter.get('/products/export-csv', requireRole('owner', 'inventory_staff'), (_req, res) => {
  const db = getDb();
  const rows = db
    .prepare(`
      SELECT p.category_id, p.name_bn, p.name_en, p.status, v.sku, v.size, v.quality_grade,
             v.material_or_color, v.purchase_cost, v.selling_price, v.offer_price, v.stock_qty, v.low_stock_threshold
      FROM product_variants v
      JOIN products p ON p.id = v.product_id
      ORDER BY p.name_en ASC
    `)
    .all() as any[];

  const csv = toCsv(
    [
      'category_id',
      'name_bn',
      'name_en',
      'status',
      'sku',
      'size',
      'quality_grade',
      'material_or_color',
      'purchase_cost',
      'selling_price',
      'offer_price',
      'stock_qty',
      'low_stock_threshold',
    ],
    rows.map((r) => [
      r.category_id,
      r.name_bn,
      r.name_en,
      r.status,
      r.sku,
      r.size,
      r.quality_grade,
      r.material_or_color ?? '',
      r.purchase_cost,
      r.selling_price,
      r.offer_price ?? '',
      r.stock_qty,
      r.low_stock_threshold,
    ]),
  );
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="feni-porda-catalog.csv"');
  res.send(csv);
});

adminRouter.post('/products/import-csv', requireRole('owner', 'inventory_staff'), (req, res) => {
  const csvText = typeof req.body?.csvText === 'string' ? req.body.csvText : '';
  if (!csvText.trim()) {
    res.status(400).json({ error: 'CSV ডেটা খালি' });
    return;
  }

  const lines = csvText.trim().split(/\r?\n/);
  if (lines.length < 2) {
    res.status(400).json({ error: 'কমপক্ষে হেডার এবং একটি সারি থাকতে হবে' });
    return;
  }

  const headers = lines[0].split(',').map((h: string) => h.trim().replace(/^"|"$/g, ''));
  let created = 0;
  let updated = 0;
  const errors: string[] = [];

  withTransaction((db) => {
    const now = new Date().toISOString();
    for (let idx = 1; idx < lines.length; idx++) {
      const line = lines[idx].trim();
      if (!line) continue;
      const cols = line.split(',').map((c: string) => c.trim().replace(/^"|"$/g, ''));
      const row: Record<string, string> = {};
      headers.forEach((h: string, i: number) => {
        row[h] = cols[i] ?? '';
      });

      if (!row.sku || !row.name_bn || !row.name_en || !row.selling_price) {
        errors.push(`Row ${idx + 1}: missing required sku/name/selling_price`);
        continue;
      }

      const existingVar = db.prepare('SELECT id, product_id FROM product_variants WHERE sku = ?').get(row.sku) as any;
      if (existingVar) {
        db.prepare(`
          UPDATE product_variants
          SET size = ?, quality_grade = ?, purchase_cost = ?, selling_price = ?, offer_price = ?, updated_at = ?
          WHERE id = ?
        `).run(
          row.size || 'Standard',
          row.quality_grade || 'Standard',
          Number(row.purchase_cost || 0),
          Number(row.selling_price),
          row.offer_price ? Number(row.offer_price) : null,
          now,
          existingVar.id,
        );
        updated++;
      } else {
        const prodId = crypto.randomUUID();
        const slug = `${slugify(row.nameEn || row.name_en) || 'item'}-${prodId.slice(0, 5)}`;
        db.prepare(`
          INSERT INTO products (id, category_id, slug, name_bn, name_en, description_bn, description_en, images, status, featured, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, '', '', '[]', ?, 0, ?, ?)
        `).run(prodId, row.category_id || 'mattress', slug, row.name_bn, row.name_en, row.status || 'active', now, now);

        db.prepare(`
          INSERT INTO product_variants (id, product_id, sku, size, quality_grade, material_or_color, purchase_cost, selling_price, offer_price, stock_qty, low_stock_threshold, is_active, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
        `).run(
          crypto.randomUUID(),
          prodId,
          row.sku,
          row.size || 'Standard',
          row.quality_grade || 'Standard',
          row.material_or_color || null,
          Number(row.purchase_cost || 0),
          Number(row.selling_price),
          row.offer_price ? Number(row.offer_price) : null,
          Number(row.stock_qty || 0),
          Number(row.low_stock_threshold || 3),
          now,
          now,
        );
        created++;
      }
    }
  });

  res.json({ created, updated, errors });
});

// Orders Management
adminRouter.get('/orders', requireRole('owner', 'salesperson'), (req, res) => {
  const db = getDb();
  const conds: string[] = [];
  const args: any[] = [];

  if (typeof req.query.status === 'string' && req.query.status && req.query.status !== 'all') {
    conds.push('status = ?');
    args.push(req.query.status);
  }
  if (typeof req.query.paymentMethod === 'string' && req.query.paymentMethod && req.query.paymentMethod !== 'all') {
    conds.push('payment_method = ?');
    args.push(req.query.paymentMethod);
  }
  if (typeof req.query.fromDate === 'string' && req.query.fromDate) {
    conds.push('created_at >= ?');
    args.push(getDhakaDayBoundsUtc(req.query.fromDate).startIso);
  }
  if (typeof req.query.toDate === 'string' && req.query.toDate) {
    conds.push('created_at <= ?');
    args.push(getDhakaDayBoundsUtc(req.query.toDate).endIso);
  }
  if (typeof req.query.q === 'string' && req.query.q.trim()) {
    const q = `%${req.query.q.trim().toLowerCase()}%`;
    conds.push('(LOWER(order_ref) LIKE ? OR LOWER(customer_name) LIKE ? OR customer_phone LIKE ?)');
    args.push(q, q, q);
  }

  const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
  const rows = db
    .prepare(`SELECT id FROM online_orders ${where} ORDER BY created_at DESC`)
    .all(...args) as Array<{ id: string }>;

  res.json({ orders: rows.map((r) => hydrateOrder(r.id, true)).filter(Boolean) });
});

adminRouter.post('/orders/:orderId/status', requireRole('owner', 'salesperson'), (req: AuthenticatedRequest, res) => {
  const parsed = orderStatusUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid status' });
    return;
  }
  try {
    const order = transitionOrderStatus(
      String(req.params.orderId),
      parsed.data.status,
      req.user!,
      parsed.data.note,
    );
    res.json({ order });
  } catch (err) {
    handleErr(res, err);
  }
});

adminRouter.post(
  '/orders/:orderId/payments/:paymentId/verify',
  requireRole('owner', 'salesperson'),
  (req: AuthenticatedRequest, res) => {
    const parsed = paymentVerifySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid payment decision' });
      return;
    }
    try {
      const order = verifyOrRejectOrderPayment(
        String(req.params.orderId),
        String(req.params.paymentId),
        parsed.data.action,
        req.user!,
        parsed.data.reason,
        parsed.data.accountType,
      );
      res.json({ order });
    } catch (err) {
      handleErr(res, err);
    }
  },
);

adminRouter.post(
  '/orders/:orderId/requests/:requestId/resolve',
  requireRole('owner', 'salesperson'),
  (req: AuthenticatedRequest, res) => {
    const parsed = resolveOrderRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid request resolution' });
      return;
    }
    try {
      const order = resolveOrderRequest(
        String(req.params.orderId),
        String(req.params.requestId),
        parsed.data,
        req.user!,
      );
      res.json({ order });
    } catch (err) {
      handleErr(res, err);
    }
  },
);

// POS Sales
adminRouter.get('/pos/sales', requireRole('owner', 'salesperson'), (req, res) => {
  const db = getDb();
  const conds: string[] = [];
  const args: any[] = [];
  if (typeof req.query.fromDate === 'string' && req.query.fromDate) {
    conds.push('created_at >= ?');
    args.push(getDhakaDayBoundsUtc(req.query.fromDate).startIso);
  }
  if (typeof req.query.toDate === 'string' && req.query.toDate) {
    conds.push('created_at <= ?');
    args.push(getDhakaDayBoundsUtc(req.query.toDate).endIso);
  }
  if (typeof req.query.q === 'string' && req.query.q.trim()) {
    const q = `%${req.query.q.trim().toLowerCase()}%`;
    conds.push('(LOWER(invoice_no) LIKE ? OR LOWER(COALESCE(customer_name, \'\')) LIKE ? OR COALESCE(customer_phone, \'\') LIKE ?)');
    args.push(q, q, q);
  }
  const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
  const rows = db.prepare(`SELECT id FROM pos_sales ${where} ORDER BY created_at DESC`).all(...args) as Array<{ id: string }>;
  res.json({ sales: rows.map((r) => hydratePosSale(r.id, true)).filter(Boolean) });
});

adminRouter.post('/pos/sales', requireRole('owner', 'salesperson'), (req: AuthenticatedRequest, res) => {
  try {
    const sale = createPosSale(req.body, req.user!);
    res.status(201).json({ sale });
  } catch (err) {
    handleErr(res, err);
  }
});

// Purchases & Stock Movements
adminRouter.get('/purchases', requireRole('owner', 'inventory_staff'), (_req, res) => {
  res.json({ purchases: listPurchases() });
});

adminRouter.post('/purchases', requireRole('owner', 'inventory_staff'), (req: AuthenticatedRequest, res) => {
  try {
    const purchase = createPurchase(req.body, req.user!);
    res.status(201).json({ purchase });
  } catch (err) {
    handleErr(res, err);
  }
});

adminRouter.get('/stock-movements', requireRole('owner', 'inventory_staff', 'salesperson'), (req, res) => {
  const db = getDb();
  const conds: string[] = [];
  const args: any[] = [];
  if (typeof req.query.variantId === 'string' && req.query.variantId) {
    conds.push('variant_id = ?');
    args.push(req.query.variantId);
  }
  if (typeof req.query.movementType === 'string' && req.query.movementType && req.query.movementType !== 'all') {
    conds.push('movement_type = ?');
    args.push(req.query.movementType);
  }
  if (typeof req.query.fromDate === 'string' && req.query.fromDate) {
    conds.push('created_at >= ?');
    args.push(getDhakaDayBoundsUtc(req.query.fromDate).startIso);
  }
  if (typeof req.query.toDate === 'string' && req.query.toDate) {
    conds.push('created_at <= ?');
    args.push(getDhakaDayBoundsUtc(req.query.toDate).endIso);
  }
  const where = conds.length ? `WHERE ${conds.map((c) => `sm.${c}`).join(' AND ')}` : '';
  const rows = db
    .prepare(
      `SELECT sm.*, p.images AS product_images
       FROM stock_movements sm
       LEFT JOIN product_variants pv ON pv.id = sm.variant_id
       LEFT JOIN products p ON p.id = pv.product_id
       ${where}
       ORDER BY sm.created_at DESC
       LIMIT 300`,
    )
    .all(...args) as any[];
  res.json({
    movements: rows.map((row) => {
      let productImage: string | null = null;
      if (row.product_images) {
        try {
          const parsed = JSON.parse(row.product_images);
          if (Array.isArray(parsed) && parsed.length > 0) productImage = parsed[0];
        } catch {
          productImage = null;
        }
      }
      return {
        id: row.id,
        variantId: row.variant_id,
        sku: row.sku,
        productNameBn: row.product_name_bn,
        productImage,
        variantLabel: row.variant_label,
      movementType: row.movement_type,
      qtyChange: Number(row.qty_change),
      qtyBefore: Number(row.qty_before),
      qtyAfter: Number(row.qty_after),
      unitCost: row.unit_cost !== null ? Number(row.unit_cost) : null,
      reason: row.reason,
      referenceType: row.reference_type,
      referenceId: row.reference_id,
      reversedMovementId: row.reversed_movement_id,
      staffId: row.staff_id,
      staffName: row.staff_name,
      createdAt: row.created_at,
      };
    }),
  });
});

adminRouter.post('/stock-adjustments', requireRole('owner', 'inventory_staff'), (req: AuthenticatedRequest, res) => {
  try {
    const movement = createStockAdjustment(req.body, req.user!);
    res.status(201).json({ movement });
  } catch (err) {
    handleErr(res, err);
  }
});

// Due Ledger
adminRouter.get('/ledger', requireRole('owner', 'salesperson'), (req, res) => {
  const lt = req.query.ledgerType;
  const filter = lt === 'receivable' || lt === 'payable' ? lt : undefined;
  res.json({ entries: listLedgerEntries(filter) });
});

adminRouter.post('/ledger', requireRole('owner', 'salesperson'), (req: AuthenticatedRequest, res) => {
  try {
    const entry = createManualLedgerEntry(req.body, req.user!);
    res.status(201).json({ entry });
  } catch (err) {
    handleErr(res, err);
  }
});

adminRouter.post('/ledger/:entryId/settle', requireRole('owner', 'salesperson'), (req: AuthenticatedRequest, res) => {
  try {
    const entry = settleLedgerEntry(String(req.params.entryId), req.body, req.user!);
    res.json({ entry });
  } catch (err) {
    handleErr(res, err);
  }
});

adminRouter.post(
  '/ledger/:entryId/settlements/:settlementId/reverse',
  requireRole('owner'),
  (req: AuthenticatedRequest, res) => {
    try {
      const reason = typeof req.body?.reason === 'string' ? req.body.reason : '';
      const entry = reverseLedgerSettlement(
        String(req.params.entryId),
        String(req.params.settlementId),
        reason,
        req.user!,
      );
      res.json({ entry });
    } catch (err) {
      handleErr(res, err);
    }
  },
);

// Money & Daily Cash
adminRouter.get('/money', requireRole('owner', 'salesperson'), (req, res) => {
  const fromDate = typeof req.query.fromDate === 'string' ? req.query.fromDate : undefined;
  const toDate = typeof req.query.toDate === 'string' ? req.query.toDate : undefined;
  res.json(getMoneyOverview(fromDate, toDate));
});

adminRouter.post('/money/transactions', requireRole('owner', 'salesperson'), (req: AuthenticatedRequest, res) => {
  try {
    const transaction = recordMoneyTransaction(req.body, req.user!);
    res.status(201).json({ transaction });
  } catch (err) {
    handleErr(res, err);
  }
});

adminRouter.post('/money/daily-cash', requireRole('owner', 'salesperson'), (req: AuthenticatedRequest, res) => {
  try {
    const session = submitDailyCash(req.body, req.user!);
    res.status(201).json({ session });
  } catch (err) {
    handleErr(res, err);
  }
});

// Reports & Activity Logs
adminRouter.get('/reports', requireRole('owner', 'salesperson', 'inventory_staff'), (req, res) => {
  const fromDate = typeof req.query.fromDate === 'string' ? req.query.fromDate : undefined;
  const toDate = typeof req.query.toDate === 'string' ? req.query.toDate : undefined;
  res.json(getReportsData(fromDate, toDate));
});

adminRouter.get('/activity-logs', requireRole('owner', 'salesperson', 'inventory_staff'), (_req, res) => {
  const db = getDb();
  const logs = db.prepare('SELECT * FROM staff_activity_logs ORDER BY created_at DESC LIMIT 100').all();
  res.json({ logs });
});
