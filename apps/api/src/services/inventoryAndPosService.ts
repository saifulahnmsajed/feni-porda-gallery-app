import crypto from 'node:crypto';
import {
  getDhakaDateString,
  posSaleSchema,
  purchaseSchema,
  stockAdjustmentSchema,
  type PosSale,
  type PurchaseRecord,
  type StockMovement,
  type UserProfile,
} from '@feni/shared';
import { getDb, withTransaction } from '../db/connection.js';
import { getShopSettings } from './catalogService.js';
import { ServiceError } from './orderService.js';

export function hydratePosSale(saleId: string, includeCost: boolean): PosSale | null {
  const db = getDb();
  const row = db.prepare('SELECT * FROM pos_sales WHERE id = ?').get(saleId) as any;
  if (!row) return null;
  const itemRows = db.prepare('SELECT * FROM pos_sale_items WHERE pos_sale_id = ?').all(saleId) as any[];
  return {
    id: row.id,
    invoiceNo: row.invoice_no,
    customerName: row.customer_name,
    customerPhone: row.customer_phone,
    subtotal: Number(row.subtotal),
    discount: Number(row.discount),
    totalAmount: Number(row.total_amount),
    paidAmount: Number(row.paid_amount),
    dueAmount: Number(row.due_amount),
    changeAmount: Number(row.change_amount),
    paymentMethod: row.payment_method,
    paymentStatus: row.payment_status,
    note: row.note,
    staffId: row.staff_id,
    staffName: row.staff_name,
    items: itemRows.map((i) => ({
      id: i.id,
      posSaleId: i.pos_sale_id,
      variantId: i.variant_id,
      productId: i.product_id,
      sku: i.sku,
      productNameBn: i.product_name_bn,
      productNameEn: i.product_name_en,
      variantLabel: i.variant_label,
      qty: Number(i.qty),
      unitPrice: Number(i.unit_price),
      ...(includeCost ? { unitCostAtSale: Number(i.unit_cost_at_sale) } : {}),
      lineTotal: Number(i.line_total),
    })),
    createdAt: row.created_at,
  };
}

export function createPosSale(rawBody: unknown, staff: UserProfile): PosSale {
  const parsed = posSaleSchema.safeParse(rawBody);
  if (!parsed.success) {
    throw new ServiceError(parsed.error.issues[0]?.message || 'Invalid POS payload', 400);
  }
  const input = parsed.data;
  const settings = getShopSettings();

  return withTransaction((db) => {
    const existing = db
      .prepare('SELECT id FROM pos_sales WHERE client_request_id = ?')
      .get(input.clientRequestId) as { id: string } | undefined;
    if (existing) {
      return hydratePosSale(existing.id, true)!;
    }

    let subtotal = 0;
    const resolvedItems: Array<{
      variant: any;
      qty: number;
      unitPrice: number;
      lineTotal: number;
    }> = [];

    for (const item of input.items) {
      const variant = db
        .prepare(`
          SELECT v.*, p.name_bn, p.name_en, p.status as product_status
          FROM product_variants v
          JOIN products p ON p.id = v.product_id
          WHERE v.id = ?
        `)
        .get(item.variantId) as any;
      if (!variant) {
        throw new ServiceError('পণ্য ভ্যারিয়েন্ট পাওয়া যায়নি', 404);
      }
      if (Number(variant.stock_qty) < item.qty) {
        throw new ServiceError(
          `পর্যাপ্ত স্টক নেই: ${variant.name_bn} (${variant.sku}) — স্টকে আছে ${variant.stock_qty} পিস`,
          409,
        );
      }
      const unitPrice = item.unitPriceOverride ?? Number(variant.offer_price ?? variant.selling_price);
      const lineTotal = unitPrice * item.qty;
      subtotal += lineTotal;
      resolvedItems.push({ variant, qty: item.qty, unitPrice, lineTotal });
    }

    const discount = Number(input.discount || 0);
    if (discount > subtotal) {
      throw new ServiceError('ডিসকাউন্ট মোট মূল্যের চেয়ে বেশি হতে পারবে না', 400);
    }

    if (staff.role === 'salesperson' && subtotal > 0) {
      const discountPercent = (discount / subtotal) * 100;
      if (discountPercent > settings.maxSalespersonDiscountPercent) {
        throw new ServiceError(
          `বিক্রয়কর্মী সর্বোচ্চ ${settings.maxSalespersonDiscountPercent}% ডিসকাউন্ট দিতে পারবেন (অনুরোধকৃত: ${discountPercent.toFixed(1)}%)`,
          403,
        );
      }
    }

    const totalAmount = Math.max(0, subtotal - discount);
    const tendered = input.paymentMethod === 'credit' ? 0 : Number(input.paidAmount);
    const appliedPaid = Math.min(totalAmount, tendered);
    const changeAmount = Math.max(0, tendered - totalAmount);
    const dueAmount = Math.max(0, totalAmount - appliedPaid);

    if (dueAmount > 0 && (!input.customerName?.trim() || !input.customerPhone?.trim())) {
      throw new ServiceError('বাকি/বকেয়া বিক্রয়ের জন্য ক্রেতার নাম এবং মোবাইল নম্বর বাধ্যতামূলক', 400);
    }

    const paymentStatus =
      dueAmount === 0 ? 'paid' : appliedPaid > 0 ? 'partially_paid' : 'unpaid';

    const now = new Date().toISOString();
    const todayDhaka = getDhakaDateString();
    const saleId = crypto.randomUUID();
    const invoiceNo = `INV-POS-${getDhakaDateString().replace(/-/g, '').slice(2, 6)}-${Math.floor(1000 + Math.random() * 9000)}`;

    db.prepare(`
      INSERT INTO pos_sales (
        id, invoice_no, client_request_id, customer_name, customer_phone,
        subtotal, discount, total_amount, paid_amount, due_amount, change_amount,
        payment_method, payment_status, note, staff_id, staff_name, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      saleId,
      invoiceNo,
      input.clientRequestId,
      input.customerName?.trim() || null,
      input.customerPhone?.trim() || null,
      subtotal,
      discount,
      totalAmount,
      appliedPaid,
      dueAmount,
      changeAmount,
      input.paymentMethod,
      paymentStatus,
      input.note || null,
      staff.id,
      staff.name,
      now,
    );

    for (const item of resolvedItems) {
      const v = item.variant;
      const qtyBefore = Number(v.stock_qty);
      const qtyAfter = qtyBefore - item.qty;
      const variantLabel = `${v.size} / ${v.quality_grade}${v.material_or_color ? ` (${v.material_or_color})` : ''}`;

      db.prepare(`
        INSERT INTO pos_sale_items (
          id, pos_sale_id, variant_id, product_id, sku,
          product_name_bn, product_name_en, variant_label, qty, unit_price, unit_cost_at_sale, line_total
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        crypto.randomUUID(),
        saleId,
        v.id,
        v.product_id,
        v.sku,
        v.name_bn,
        v.name_en,
        variantLabel,
        item.qty,
        item.unitPrice,
        Number(v.purchase_cost),
        item.lineTotal,
      );

      db.prepare('UPDATE product_variants SET stock_qty = ?, updated_at = ? WHERE id = ?').run(
        qtyAfter,
        now,
        v.id,
      );

      db.prepare(`
        INSERT INTO stock_movements (
          id, variant_id, sku, product_name_bn, variant_label, movement_type,
          qty_change, qty_before, qty_after, unit_cost, reason,
          reference_type, reference_id, staff_id, staff_name, created_at
        ) VALUES (?, ?, ?, ?, ?, 'sale', ?, ?, ?, ?, ?, 'pos_sale', ?, ?, ?, ?)
      `).run(
        crypto.randomUUID(),
        v.id,
        v.sku,
        v.name_bn,
        variantLabel,
        -item.qty,
        qtyBefore,
        qtyAfter,
        Number(v.purchase_cost),
        `POS Sale ${invoiceNo}`,
        saleId,
        staff.id,
        staff.name,
        now,
      );
    }

    if (appliedPaid > 0) {
      const targetAccount =
        input.paymentMethod === 'bkash' || input.paymentMethod === 'nagad' || input.paymentMethod === 'bank'
          ? input.paymentMethod
          : 'cash';

      db.prepare('UPDATE money_accounts SET balance = balance + ?, updated_at = ? WHERE account_type = ?').run(
        appliedPaid,
        now,
        targetAccount,
      );

      db.prepare(`
        INSERT INTO money_transactions (
          id, tx_type, account_type, amount, direction, category, description,
          reference_type, reference_id, tx_date, staff_id, staff_name, created_at
        ) VALUES (?, 'sale', ?, ?, 'in', 'POS Sale', ?, 'pos_sale', ?, ?, ?, ?, ?)
      `).run(
        crypto.randomUUID(),
        targetAccount,
        appliedPaid,
        `কাউন্টার বিক্রয় ${invoiceNo}${input.customerName ? ` (${input.customerName})` : ''}`,
        saleId,
        todayDhaka,
        staff.id,
        staff.name,
        now,
      );
    }

    if (dueAmount > 0) {
      db.prepare(`
        INSERT INTO ledger_entries (
          id, ledger_type, party_name, party_phone, source_type, source_id, source_ref,
          original_amount, settled_amount, outstanding_amount, status, entry_date, note, staff_id, created_at
        ) VALUES (?, 'receivable', ?, ?, 'pos_sale', ?, ?, ?, 0, ?, 'open', ?, ?, ?, ?)
      `).run(
        crypto.randomUUID(),
        input.customerName!.trim(),
        input.customerPhone!.trim(),
        saleId,
        invoiceNo,
        dueAmount,
        dueAmount,
        todayDhaka,
        `POS ইনভয়েস ${invoiceNo} এর বাকি`,
        staff.id,
        now,
      );
    }

    return hydratePosSale(saleId, true)!;
  });
}

export function createPurchase(rawBody: unknown, staff: UserProfile): PurchaseRecord {
  const parsed = purchaseSchema.safeParse(rawBody);
  if (!parsed.success) {
    throw new ServiceError(parsed.error.issues[0]?.message || 'Invalid purchase payload', 400);
  }
  const input = parsed.data;

  return withTransaction((db) => {
    const dupRef = db
      .prepare('SELECT id FROM purchases WHERE purchase_ref = ?')
      .get(input.purchaseRef) as { id: string } | undefined;
    if (dupRef) {
      throw new ServiceError(`ক্রয় রেফারেন্স "${input.purchaseRef}" ইতিমধ্যে রয়েছে`, 409);
    }

    let totalAmount = 0;
    const resolvedItems: Array<{ variant: any; qty: number; unitCost: number; lineTotal: number }> = [];

    for (const item of input.items) {
      const variant = db
        .prepare(`
          SELECT v.*, p.name_bn
          FROM product_variants v
          JOIN products p ON p.id = v.product_id
          WHERE v.id = ?
        `)
        .get(item.variantId) as any;
      if (!variant) throw new ServiceError('ভ্যারিয়েন্ট পাওয়া যায়নি', 404);
      const lineTotal = item.qty * item.unitCost;
      totalAmount += lineTotal;
      resolvedItems.push({ variant, qty: item.qty, unitCost: item.unitCost, lineTotal });
    }

    if (input.paidAmount > totalAmount) {
      throw new ServiceError('পরিশোধিত টাকা মোট ক্রয় মূল্যের চেয়ে বেশি হতে পারবে না', 400);
    }

    const unpaidAmount = totalAmount - input.paidAmount;
    const now = new Date().toISOString();
    const purchaseId = crypto.randomUUID();

    db.prepare(`
      INSERT INTO purchases (
        id, purchase_ref, supplier_name, supplier_phone, purchase_date,
        total_amount, paid_amount, unpaid_amount, payment_account, note, staff_id, staff_name, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      purchaseId,
      input.purchaseRef,
      input.supplierName,
      input.supplierPhone || null,
      input.purchaseDate,
      totalAmount,
      input.paidAmount,
      unpaidAmount,
      input.paymentAccount,
      input.note || null,
      staff.id,
      staff.name,
      now,
    );

    for (const item of resolvedItems) {
      const v = item.variant;
      const qtyBefore = Number(v.stock_qty);
      const oldCost = Number(v.purchase_cost);
      const qtyAfter = qtyBefore + item.qty;

      // Weighted average cost calculation
      const newAvgCost =
        qtyAfter > 0
          ? Number((((qtyBefore * oldCost) + (item.qty * item.unitCost)) / qtyAfter).toFixed(2))
          : item.unitCost;

      const variantLabel = `${v.size} / ${v.quality_grade}${v.material_or_color ? ` (${v.material_or_color})` : ''}`;

      db.prepare(`
        INSERT INTO purchase_items (id, purchase_id, variant_id, sku, product_name_bn, variant_label, qty, unit_cost, line_total)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        crypto.randomUUID(),
        purchaseId,
        v.id,
        v.sku,
        v.name_bn,
        variantLabel,
        item.qty,
        item.unitCost,
        item.lineTotal,
      );

      db.prepare(
        'UPDATE product_variants SET stock_qty = ?, purchase_cost = ?, updated_at = ? WHERE id = ?',
      ).run(qtyAfter, newAvgCost, now, v.id);

      db.prepare(`
        INSERT INTO stock_movements (
          id, variant_id, sku, product_name_bn, variant_label, movement_type,
          qty_change, qty_before, qty_after, unit_cost, reason,
          reference_type, reference_id, staff_id, staff_name, created_at
        ) VALUES (?, ?, ?, ?, ?, 'purchase', ?, ?, ?, ?, ?, 'purchase', ?, ?, ?, ?)
      `).run(
        crypto.randomUUID(),
        v.id,
        v.sku,
        v.name_bn,
        variantLabel,
        item.qty,
        qtyBefore,
        qtyAfter,
        item.unitCost,
        `Supplier purchase ${input.purchaseRef} (${input.supplierName})`,
        purchaseId,
        staff.id,
        staff.name,
        now,
      );
    }

    if (input.paidAmount > 0) {
      db.prepare('UPDATE money_accounts SET balance = balance - ?, updated_at = ? WHERE account_type = ?').run(
        input.paidAmount,
        now,
        input.paymentAccount,
      );
      db.prepare(`
        INSERT INTO money_transactions (
          id, tx_type, account_type, amount, direction, category, description,
          reference_type, reference_id, tx_date, staff_id, staff_name, created_at
        ) VALUES (?, 'purchase', ?, ?, 'out', 'Supplier Purchase', ?, 'purchase', ?, ?, ?, ?, ?)
      `).run(
        crypto.randomUUID(),
        input.paymentAccount,
        input.paidAmount,
        `সরবরাহকারী ক্রয় ${input.purchaseRef} (${input.supplierName})`,
        purchaseId,
        input.purchaseDate,
        staff.id,
        staff.name,
        now,
      );
    }

    if (unpaidAmount > 0) {
      db.prepare(`
        INSERT INTO ledger_entries (
          id, ledger_type, party_name, party_phone, source_type, source_id, source_ref,
          original_amount, settled_amount, outstanding_amount, status, entry_date, note, staff_id, created_at
        ) VALUES (?, 'payable', ?, ?, 'purchase', ?, ?, ?, 0, ?, 'open', ?, ?, ?, ?)
      `).run(
        crypto.randomUUID(),
        input.supplierName,
        input.supplierPhone || null,
        purchaseId,
        input.purchaseRef,
        unpaidAmount,
        unpaidAmount,
        input.purchaseDate,
        `ক্রয় বিল ${input.purchaseRef} এর বকেয়া`,
        staff.id,
        now,
      );
    }

    return listPurchases().find((p) => p.id === purchaseId)!;
  });
}

export function listPurchases(): PurchaseRecord[] {
  const db = getDb();
  const rows = db.prepare('SELECT * FROM purchases ORDER BY purchase_date DESC, created_at DESC').all() as any[];
  const items = db.prepare('SELECT * FROM purchase_items').all() as any[];
  const map = new Map<string, any[]>();
  for (const i of items) {
    const arr = map.get(i.purchase_id) ?? [];
    arr.push({
      id: i.id,
      purchaseId: i.purchase_id,
      variantId: i.variant_id,
      sku: i.sku,
      productNameBn: i.product_name_bn,
      variantLabel: i.variant_label,
      qty: Number(i.qty),
      unitCost: Number(i.unit_cost),
      lineTotal: Number(i.line_total),
    });
    map.set(i.purchase_id, arr);
  }
  return rows.map((r) => ({
    id: r.id,
    purchaseRef: r.purchase_ref,
    supplierName: r.supplier_name,
    supplierPhone: r.supplier_phone,
    purchaseDate: r.purchase_date,
    totalAmount: Number(r.total_amount),
    paidAmount: Number(r.paid_amount),
    unpaidAmount: Number(r.unpaid_amount),
    paymentAccount: r.payment_account,
    note: r.note,
    staffName: r.staff_name,
    items: map.get(r.id) ?? [],
    createdAt: r.created_at,
  }));
}

export function createStockAdjustment(rawBody: unknown, staff: UserProfile): StockMovement {
  const parsed = stockAdjustmentSchema.safeParse(rawBody);
  if (!parsed.success) {
    throw new ServiceError(parsed.error.issues[0]?.message || 'Invalid adjustment', 400);
  }
  const input = parsed.data;
  if (input.movementType === 'damage' && input.qtyChange > 0) {
    throw new ServiceError('ক্ষতি/ড্যামেজ এন্ট্রির পরিমাণ ঋণাত্মক (-) হতে হবে', 400);
  }

  return withTransaction((db) => {
    const variant = db
      .prepare(`
        SELECT v.*, p.name_bn
        FROM product_variants v
        JOIN products p ON p.id = v.product_id
        WHERE v.id = ?
      `)
      .get(input.variantId) as any;
    if (!variant) throw new ServiceError('ভ্যারিয়েন্ট পাওয়া যায়নি', 404);

    const qtyBefore = Number(variant.stock_qty);
    const qtyAfter = qtyBefore + input.qtyChange;
    if (qtyAfter < 0) {
      throw new ServiceError(`স্টক ০ এর নিচে নামতে পারবে না (বর্তমান স্টক: ${qtyBefore})`, 400);
    }

    const now = new Date().toISOString();
    const id = crypto.randomUUID();
    const variantLabel = `${variant.size} / ${variant.quality_grade}${variant.material_or_color ? ` (${variant.material_or_color})` : ''}`;

    db.prepare('UPDATE product_variants SET stock_qty = ?, updated_at = ? WHERE id = ?').run(
      qtyAfter,
      now,
      variant.id,
    );

    db.prepare(`
      INSERT INTO stock_movements (
        id, variant_id, sku, product_name_bn, variant_label, movement_type,
        qty_change, qty_before, qty_after, unit_cost, reason,
        reference_type, reference_id, staff_id, staff_name, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'manual_adjustment', ?, ?, ?, ?)
    `).run(
      id,
      variant.id,
      variant.sku,
      variant.name_bn,
      variantLabel,
      input.movementType,
      input.qtyChange,
      qtyBefore,
      qtyAfter,
      Number(variant.purchase_cost),
      input.reason,
      id,
      staff.id,
      staff.name,
      now,
    );

    const row = db.prepare('SELECT * FROM stock_movements WHERE id = ?').get(id) as any;
    return {
      id: row.id,
      variantId: row.variant_id,
      sku: row.sku,
      productNameBn: row.product_name_bn,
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
  });
}
