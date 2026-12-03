import crypto from 'node:crypto';
import {
  BUSINESS_INFO,
  checkoutSchema,
  getDhakaDateString,
  type InvoiceData,
  type OnlineOrder,
  type OrderStatus,
  type UserProfile,
} from '@feni/shared';
import { getDb, withTransaction } from '../db/connection.js';
import { getShopSettings } from './catalogService.js';

export class ServiceError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

function logStaffActivity(
  staff: UserProfile,
  action: string,
  entityType: string,
  entityId: string,
  details?: Record<string, unknown>,
): void {
  const db = getDb();
  db.prepare(`
    INSERT INTO staff_activity_logs (id, staff_id, staff_name, action, entity_type, entity_id, details, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    crypto.randomUUID(),
    staff.id,
    staff.name,
    action,
    entityType,
    entityId,
    details ? JSON.stringify(details) : null,
    new Date().toISOString(),
  );
}

export function hydrateOrder(orderId: string, includeStaffFields: boolean): OnlineOrder | null {
  const db = getDb();
  const row = db.prepare('SELECT * FROM online_orders WHERE id = ?').get(orderId) as any;
  if (!row) return null;

  const itemRows = db
    .prepare(
      `SELECT oi.*, p.images AS product_images
       FROM order_items oi
       LEFT JOIN products p ON p.id = oi.product_id
       WHERE oi.order_id = ?`,
    )
    .all(orderId) as any[];
  const paymentRows = db
    .prepare('SELECT * FROM payment_submissions WHERE order_id = ? ORDER BY created_at DESC')
    .all(orderId) as any[];
  const historyRows = db
    .prepare('SELECT * FROM order_status_history WHERE order_id = ? ORDER BY created_at ASC')
    .all(orderId) as any[];
  const requestRows = db
    .prepare('SELECT * FROM order_requests WHERE order_id = ? ORDER BY created_at DESC')
    .all(orderId) as any[];

  return {
    id: row.id,
    orderRef: row.order_ref,
    trackingToken: row.tracking_token,
    customerId: row.customer_id,
    customerName: row.customer_name,
    customerPhone: row.customer_phone,
    deliveryAreaId: row.delivery_area_id,
    deliveryAreaName: row.delivery_area_name,
    deliveryAddress: row.delivery_address,
    deliveryNotes: row.delivery_notes,
    status: row.status,
    paymentStatus: row.payment_status,
    paymentMethod: row.payment_method,
    subtotal: Number(row.subtotal),
    discount: Number(row.discount),
    deliveryFee: Number(row.delivery_fee),
    totalAmount: Number(row.total_amount),
    paidAmount: Number(row.paid_amount),
    dueAmount: Number(row.due_amount),
    items: itemRows.map((i) => {
      let productImage: string | null = null;
      if (i.product_images) {
        try {
          const parsed = JSON.parse(i.product_images);
          if (Array.isArray(parsed) && parsed.length > 0) productImage = parsed[0];
        } catch {
          productImage = null;
        }
      }
      return {
        id: i.id,
        orderId: i.order_id,
        variantId: i.variant_id,
        productId: i.product_id,
        sku: i.sku,
        productNameBn: i.product_name_bn,
        productNameEn: i.product_name_en,
        productImage,
        variantLabel: i.variant_label,
        qty: Number(i.qty),
        unitPrice: Number(i.unit_price),
        ...(includeStaffFields ? { unitCostAtSale: Number(i.unit_cost_at_sale) } : {}),
        lineTotal: Number(i.line_total),
      };
    }),
    payments: paymentRows.map((p) => ({
      id: p.id,
      orderId: p.order_id,
      posSaleId: p.pos_sale_id,
      method: p.method,
      amount: Number(p.amount),
      senderNumber: p.sender_number,
      transactionId: p.transaction_id,
      status: p.status,
      rejectionReason: p.rejection_reason,
      verifiedByName: p.verified_by_name,
      verifiedAt: p.verified_at,
      createdAt: p.created_at,
    })),
    statusHistory: historyRows.map((h) => ({
      id: h.id,
      orderId: h.order_id,
      fromStatus: h.from_status,
      toStatus: h.to_status,
      note: h.note,
      changedByName: h.changed_by_name,
      createdAt: h.created_at,
    })),
    requests: requestRows.map((r) => ({
      id: r.id,
      orderId: r.order_id,
      requestType: r.request_type,
      reason: r.reason,
      status: r.status,
      staffNote: r.staff_note,
      restockQty: Number(r.restock_qty),
      refundAmount: Number(r.refund_amount),
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    })),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function createOnlineOrder(rawBody: unknown, user?: UserProfile): OnlineOrder {
  const parsed = checkoutSchema.safeParse(rawBody);
  if (!parsed.success) {
    throw new ServiceError(parsed.error.issues[0]?.message || 'Invalid checkout payload', 400);
  }
  const input = parsed.data;
  const settings = getShopSettings();

  if (!settings.enabledPaymentMethods.includes(input.paymentMethod)) {
    throw new ServiceError('নির্বাচিত পেমেন্ট মাধ্যমটি বর্তমানে সক্রিয় নেই', 400);
  }

  const area = settings.deliveryAreas.find((a) => a.id === input.deliveryAreaId && a.enabled);
  if (!area) {
    throw new ServiceError('নির্বাচিত ডেলিভারি এলাকাটি পাওয়া যায়নি বা বন্ধ রয়েছে', 400);
  }

  return withTransaction((db) => {
    // Idempotency check
    const existing = db
      .prepare('SELECT id FROM online_orders WHERE client_request_id = ?')
      .get(input.clientRequestId) as { id: string } | undefined;
    if (existing) {
      const order = hydrateOrder(existing.id, false);
      if (order) return order;
    }

    // Duplicate transaction ID guard for manual bKash / Nagad
    if (input.paymentMethod === 'bkash' || input.paymentMethod === 'nagad') {
      const txNorm = input.transactionId!.trim().toLowerCase();
      const dupTx = db
        .prepare(
          "SELECT id FROM payment_submissions WHERE LOWER(transaction_id) = ? AND status <> 'rejected'",
        )
        .get(txNorm) as { id: string } | undefined;
      if (dupTx) {
        throw new ServiceError(
          'এই ট্রানজেকশন আইডি (Transaction ID) ইতিমধ্যে ব্যবহৃত হয়েছে। সঠিক আইডি দিন অথবা দোকানে যোগাযোগ করুন।',
          409,
        );
      }
    }

    let subtotal = 0;
    const resolvedItems: Array<{
      variantId: string;
      productId: string;
      sku: string;
      productNameBn: string;
      productNameEn: string;
      variantLabel: string;
      qty: number;
      unitPrice: number;
      lineTotal: number;
    }> = [];

    for (const reqItem of input.items) {
      const row = db
        .prepare(`
          SELECT v.*, p.name_bn, p.name_en, p.status as product_status
          FROM product_variants v
          JOIN products p ON p.id = v.product_id
          WHERE v.id = ?
        `)
        .get(reqItem.variantId) as any;

      if (!row || row.product_status !== 'active' || !row.is_active) {
        throw new ServiceError('একটি নির্বাচিত পণ্য বর্তমানে বিক্রয়ের জন্য সক্রিয় নয়', 400);
      }
      if (Number(row.stock_qty) < reqItem.qty) {
        throw new ServiceError(
          `"${row.name_bn}" (${row.size}) পর্যাপ্ত স্টকে নেই (বর্তমান স্টক: ${row.stock_qty} পিস)`,
          400,
        );
      }

      const unitPrice = Number(row.offer_price ?? row.selling_price);
      const lineTotal = unitPrice * reqItem.qty;
      subtotal += lineTotal;

      resolvedItems.push({
        variantId: row.id,
        productId: row.product_id,
        sku: row.sku,
        productNameBn: row.name_bn,
        productNameEn: row.name_en,
        variantLabel: `${row.size} / ${row.quality_grade}${row.material_or_color ? ` (${row.material_or_color})` : ''}`,
        qty: reqItem.qty,
        unitPrice,
        lineTotal,
      });
    }

    const deliveryFee = Number(area.fee);
    const totalAmount = subtotal + deliveryFee;
    const now = new Date().toISOString();
    const orderId = crypto.randomUUID();
    const orderRef = `FPG-${getDhakaDateString().replace(/-/g, '').slice(2, 6)}-${Math.floor(1000 + Math.random() * 9000)}`;
    const trackingToken = `trk-${crypto.randomBytes(12).toString('hex')}`;
    const paymentStatus = input.paymentMethod === 'cod' ? 'unpaid' : 'awaiting_verification';

    db.prepare(`
      INSERT INTO online_orders (
        id, order_ref, client_request_id, tracking_token, customer_id,
        customer_name, customer_phone, delivery_area_id, delivery_area_name,
        delivery_address, delivery_notes, status, payment_status, payment_method,
        subtotal, discount, delivery_fee, total_amount, paid_amount, due_amount,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?, 0, ?, ?, 0, ?, ?, ?)
    `).run(
      orderId,
      orderRef,
      input.clientRequestId,
      trackingToken,
      user?.id ?? null,
      input.customerName,
      input.customerPhone,
      area.id,
      area.nameBn,
      input.deliveryAddress,
      input.deliveryNotes ?? null,
      paymentStatus,
      input.paymentMethod,
      subtotal,
      deliveryFee,
      totalAmount,
      totalAmount,
      now,
      now,
    );

    for (const item of resolvedItems) {
      db.prepare(`
        INSERT INTO order_items (
          id, order_id, variant_id, product_id, sku,
          product_name_bn, product_name_en, variant_label, qty, unit_price, unit_cost_at_sale, line_total
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)
      `).run(
        crypto.randomUUID(),
        orderId,
        item.variantId,
        item.productId,
        item.sku,
        item.productNameBn,
        item.productNameEn,
        item.variantLabel,
        item.qty,
        item.unitPrice,
        item.lineTotal,
      );
    }

    db.prepare(`
      INSERT INTO order_status_history (id, order_id, from_status, to_status, note, changed_by, changed_by_name, created_at)
      VALUES (?, ?, NULL, 'pending', ?, ?, ?, ?)
    `).run(
      crypto.randomUUID(),
      orderId,
      input.paymentMethod === 'cod'
        ? 'অর্ডার জমা হয়েছে — দোকান থেকে গ্রহণ করার পর স্টক নিশ্চিত হবে'
        : 'অর্ডার জমা হয়েছে — ম্যানুয়াল পেমেন্ট যাচাইয়ের অপেক্ষায়',
      user?.id ?? null,
      input.customerName,
      now,
    );

    if (input.paymentMethod === 'bkash' || input.paymentMethod === 'nagad') {
      db.prepare(`
        INSERT INTO payment_submissions (id, order_id, method, amount, sender_number, transaction_id, status, created_at)
        VALUES (?, ?, ?, ?, ?, ?, 'awaiting_verification', ?)
      `).run(
        crypto.randomUUID(),
        orderId,
        input.paymentMethod,
        totalAmount,
        input.senderNumber!.trim(),
        input.transactionId!.trim(),
        now,
      );
    }

    return hydrateOrder(orderId, false)!;
  });
}

export function acceptOrder(orderId: string, staff: UserProfile, note?: string): OnlineOrder {
  return withTransaction((db) => {
    const order = db.prepare('SELECT * FROM online_orders WHERE id = ?').get(orderId) as any;
    if (!order) throw new ServiceError('অর্ডার পাওয়া যায়নি', 404);
    if (order.status !== 'pending') {
      throw new ServiceError(`অর্ডারটি ইতিমধ্যে "${order.status}" অবস্থায় আছে — পুনরায় স্টক কাটা যাবে না`, 409);
    }

    const items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(orderId) as any[];
    const now = new Date().toISOString();

    for (const item of items) {
      const variant = db.prepare('SELECT * FROM product_variants WHERE id = ?').get(item.variant_id) as any;
      if (!variant) {
        throw new ServiceError(`SKU ${item.sku} পাওয়া যায়নি`, 400);
      }
      if (Number(variant.stock_qty) < Number(item.qty)) {
        throw new ServiceError(
          `পর্যাপ্ত স্টক নেই: ${item.product_name_bn} (${item.sku}) — স্টকে আছে ${variant.stock_qty} পিস, অর্ডারে ${item.qty} পিস`,
          409,
        );
      }
    }

    for (const item of items) {
      const variant = db.prepare('SELECT * FROM product_variants WHERE id = ?').get(item.variant_id) as any;
      const qtyBefore = Number(variant.stock_qty);
      const qtyAfter = qtyBefore - Number(item.qty);
      const unitCost = Number(variant.purchase_cost);

      db.prepare('UPDATE product_variants SET stock_qty = ?, updated_at = ? WHERE id = ?').run(
        qtyAfter,
        now,
        variant.id,
      );
      db.prepare('UPDATE order_items SET unit_cost_at_sale = ? WHERE id = ?').run(unitCost, item.id);
      db.prepare(`
        INSERT INTO stock_movements (
          id, variant_id, sku, product_name_bn, variant_label, movement_type,
          qty_change, qty_before, qty_after, unit_cost, reason,
          reference_type, reference_id, staff_id, staff_name, created_at
        ) VALUES (?, ?, ?, ?, ?, 'sale', ?, ?, ?, ?, ?, 'online_order', ?, ?, ?, ?)
      `).run(
        crypto.randomUUID(),
        variant.id,
        variant.sku,
        item.product_name_bn,
        item.variant_label,
        -Number(item.qty),
        qtyBefore,
        qtyAfter,
        unitCost,
        `Online order accepted: ${order.order_ref}`,
        order.id,
        staff.id,
        staff.name,
        now,
      );
    }

    db.prepare("UPDATE online_orders SET status = 'accepted', updated_at = ? WHERE id = ?").run(now, orderId);
    db.prepare(`
      INSERT INTO order_status_history (id, order_id, from_status, to_status, note, changed_by, changed_by_name, created_at)
      VALUES (?, ?, 'pending', 'accepted', ?, ?, ?, ?)
    `).run(
      crypto.randomUUID(),
      orderId,
      note || 'দোকান থেকে স্টক নিশ্চিত করে অর্ডার গ্রহণ করা হয়েছে',
      staff.id,
      staff.name,
      now,
    );

    logStaffActivity(staff, 'order_accepted', 'online_order', orderId, { orderRef: order.order_ref });
    return hydrateOrder(orderId, true)!;
  });
}

export function transitionOrderStatus(
  orderId: string,
  targetStatus: OrderStatus,
  staff: UserProfile,
  note?: string,
): OnlineOrder {
  if (targetStatus === 'accepted') {
    return acceptOrder(orderId, staff, note);
  }

  return withTransaction((db) => {
    const order = db.prepare('SELECT * FROM online_orders WHERE id = ?').get(orderId) as any;
    if (!order) throw new ServiceError('অর্ডার পাওয়া যায়নি', 404);

    const currentStatus = order.status as OrderStatus;
    if (currentStatus === targetStatus) {
      throw new ServiceError(`অর্ডারটি ইতিমধ্যে ${targetStatus} অবস্থায় রয়েছে`, 409);
    }

    const allowedTransitions: Record<OrderStatus, OrderStatus[]> = {
      pending: ['accepted', 'cancelled'],
      accepted: ['packed', 'shipped', 'delivered', 'cancelled'],
      packed: ['shipped', 'delivered', 'cancelled'],
      shipped: ['delivered', 'cancelled'],
      delivered: ['returned'],
      cancelled: [],
      returned: [],
    };

    if (!allowedTransitions[currentStatus]?.includes(targetStatus)) {
      throw new ServiceError(`${currentStatus} থেকে ${targetStatus} অবস্থায় নেওয়া যাবে না`, 400);
    }

    const now = new Date().toISOString();

    // If cancelling an accepted/packed/shipped order, restore stock ONCE
    if (targetStatus === 'cancelled' && ['accepted', 'packed', 'shipped'].includes(currentStatus)) {
      const existingReversal = db
        .prepare("SELECT id FROM stock_movements WHERE reference_type = 'online_order' AND reference_id = ? AND movement_type = 'cancellation_reversal'")
        .get(orderId) as { id: string } | undefined;

      if (!existingReversal) {
        const saleMovements = db
          .prepare("SELECT * FROM stock_movements WHERE reference_type = 'online_order' AND reference_id = ? AND movement_type = 'sale'")
          .all(orderId) as any[];

        for (const sm of saleMovements) {
          const restoreQty = Math.abs(Number(sm.qty_change));
          const variant = db.prepare('SELECT * FROM product_variants WHERE id = ?').get(sm.variant_id) as any;
          if (!variant) continue;
          const qtyBefore = Number(variant.stock_qty);
          const qtyAfter = qtyBefore + restoreQty;

          db.prepare('UPDATE product_variants SET stock_qty = ?, updated_at = ? WHERE id = ?').run(
            qtyAfter,
            now,
            variant.id,
          );

          db.prepare(`
            INSERT INTO stock_movements (
              id, variant_id, sku, product_name_bn, variant_label, movement_type,
              qty_change, qty_before, qty_after, unit_cost, reason,
              reference_type, reference_id, reversed_movement_id, staff_id, staff_name, created_at
            ) VALUES (?, ?, ?, ?, ?, 'cancellation_reversal', ?, ?, ?, ?, ?, 'online_order', ?, ?, ?, ?, ?)
          `).run(
            crypto.randomUUID(),
            variant.id,
            variant.sku,
            sm.product_name_bn,
            sm.variant_label,
            restoreQty,
            qtyBefore,
            qtyAfter,
            sm.unit_cost,
            `Order cancelled (${order.order_ref}): ${note || 'স্টক ফেরত'}`,
            order.id,
            sm.id,
            staff.id,
            staff.name,
            now,
          );
        }
      }
    }

    // If COD order is delivered, optionally mark cash collected if paid_amount was 0?
    // Keep payment separate unless explicitly recorded, OR record COD collection on delivery if paidAmount == 0?
    // Wait: prompt says "Keep payment state separate from fulfillment state. Support unpaid, awaiting verification, partially paid, paid, rejected, and refunded."
    // So delivering does NOT silently fabricate payment; staff can mark COD paid or record payment explicitly!
    db.prepare('UPDATE online_orders SET status = ?, updated_at = ? WHERE id = ?').run(targetStatus, now, orderId);

    db.prepare(`
      INSERT INTO order_status_history (id, order_id, from_status, to_status, note, changed_by, changed_by_name, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(crypto.randomUUID(), orderId, currentStatus, targetStatus, note || null, staff.id, staff.name, now);

    logStaffActivity(staff, `order_${targetStatus}`, 'online_order', orderId, {
      orderRef: order.order_ref,
      fromStatus: currentStatus,
      toStatus: targetStatus,
    });

    return hydrateOrder(orderId, true)!;
  });
}

export function verifyOrRejectOrderPayment(
  orderId: string,
  paymentId: string,
  action: 'verify' | 'reject',
  staff: UserProfile,
  reason?: string,
  accountType?: 'cash' | 'bkash' | 'nagad' | 'bank',
): OnlineOrder {
  return withTransaction((db) => {
    const order = db.prepare('SELECT * FROM online_orders WHERE id = ?').get(orderId) as any;
    if (!order) throw new ServiceError('অর্ডার পাওয়া যায়নি', 404);

    const payment = db
      .prepare('SELECT * FROM payment_submissions WHERE id = ? AND order_id = ?')
      .get(paymentId, orderId) as any;
    if (!payment) throw new ServiceError('পেমেন্ট তথ্য পাওয়া যায়নি', 404);

    if (payment.status === 'paid' && action === 'verify') {
      throw new ServiceError('এই পেমেন্টটি ইতিমধ্যে যাচাই করা হয়েছে', 409);
    }

    const now = new Date().toISOString();
    const todayDhaka = getDhakaDateString();

    if (action === 'verify') {
      const targetAcc =
        accountType ||
        (payment.method === 'bkash' || payment.method === 'nagad' || payment.method === 'bank'
          ? payment.method
          : 'cash');

      db.prepare(`
        UPDATE payment_submissions
        SET status = 'paid', verified_by = ?, verified_by_name = ?, verified_at = ?
        WHERE id = ?
      `).run(staff.id, staff.name, now, paymentId);

      const newPaid = Math.min(Number(order.total_amount), Number(order.paid_amount) + Number(payment.amount));
      const newDue = Math.max(0, Number(order.total_amount) - newPaid);
      const newPayStatus = newDue === 0 ? 'paid' : 'partially_paid';

      db.prepare(`
        UPDATE online_orders SET paid_amount = ?, due_amount = ?, payment_status = ?, updated_at = ? WHERE id = ?
      `).run(newPaid, newDue, newPayStatus, now, orderId);

      db.prepare('UPDATE money_accounts SET balance = balance + ?, updated_at = ? WHERE account_type = ?').run(
        Number(payment.amount),
        now,
        targetAcc,
      );

      db.prepare(`
        INSERT INTO money_transactions (
          id, tx_type, account_type, amount, direction, category, description,
          reference_type, reference_id, tx_date, staff_id, staff_name, created_at
        ) VALUES (?, 'sale', ?, ?, 'in', 'Online Order Payment', ?, 'online_order', ?, ?, ?, ?, ?)
      `).run(
        crypto.randomUUID(),
        targetAcc,
        Number(payment.amount),
        `অনলাইন অর্ডার পেমেন্ট (${order.order_ref} - ${payment.method}${payment.transaction_id ? ` / ${payment.transaction_id}` : ''})`,
        orderId,
        todayDhaka,
        staff.id,
        staff.name,
        now,
      );

      logStaffActivity(staff, 'payment_verified', 'online_order', orderId, {
        paymentId,
        amount: payment.amount,
      });
    } else {
      if (!reason || reason.trim().length < 2) {
        throw new ServiceError('পেমেন্ট বাতিলের কারণ উল্লেখ করুন', 400);
      }
      db.prepare(`
        UPDATE payment_submissions
        SET status = 'rejected', rejection_reason = ?, verified_by = ?, verified_by_name = ?, verified_at = ?
        WHERE id = ?
      `).run(reason.trim(), staff.id, staff.name, now, paymentId);

      db.prepare(`
        UPDATE online_orders SET payment_status = 'rejected', updated_at = ? WHERE id = ?
      `).run(now, orderId);

      logStaffActivity(staff, 'payment_rejected', 'online_order', orderId, {
        paymentId,
        reason: reason.trim(),
      });
    }

    return hydrateOrder(orderId, true)!;
  });
}

export function resolveOrderRequest(
  orderId: string,
  requestId: string,
  payload: {
    decision: 'approved' | 'rejected';
    staffNote?: string;
    restockQty?: number;
    refundAmount?: number;
    refundAccount?: 'cash' | 'bkash' | 'nagad' | 'bank';
  },
  staff: UserProfile,
): OnlineOrder {
  return withTransaction((db) => {
    const order = db.prepare('SELECT * FROM online_orders WHERE id = ?').get(orderId) as any;
    if (!order) throw new ServiceError('অর্ডার পাওয়া যায়নি', 404);

    const reqRow = db
      .prepare('SELECT * FROM order_requests WHERE id = ? AND order_id = ?')
      .get(requestId, orderId) as any;
    if (!reqRow) throw new ServiceError('অনুরোধ পাওয়া যায়নি', 404);
    if (reqRow.status !== 'requested') {
      throw new ServiceError('এই অনুরোধটি ইতিমধ্যে নিষ্পত্তি হয়েছে', 409);
    }

    const now = new Date().toISOString();
    const todayDhaka = getDhakaDateString();

    db.prepare(`
      UPDATE order_requests
      SET status = ?, staff_note = ?, restock_qty = ?, refund_amount = ?, updated_at = ?
      WHERE id = ?
    `).run(
      payload.decision,
      payload.staffNote || null,
      payload.restockQty ?? 0,
      payload.refundAmount ?? 0,
      now,
      requestId,
    );

    if (payload.decision === 'approved') {
      if (reqRow.request_type === 'cancel' && order.status !== 'cancelled' && order.status !== 'delivered') {
        // Cancel order & restore stock if accepted
        if (['accepted', 'packed', 'shipped'].includes(order.status)) {
          const existingRev = db
            .prepare("SELECT id FROM stock_movements WHERE reference_type = 'online_order' AND reference_id = ? AND movement_type = 'cancellation_reversal'")
            .get(orderId);
          if (!existingRev) {
            const saleMovements = db
              .prepare("SELECT * FROM stock_movements WHERE reference_type = 'online_order' AND reference_id = ? AND movement_type = 'sale'")
              .all(orderId) as any[];
            for (const sm of saleMovements) {
              const restoreQty = Math.abs(Number(sm.qty_change));
              const variant = db.prepare('SELECT * FROM product_variants WHERE id = ?').get(sm.variant_id) as any;
              if (!variant) continue;
              const qtyBefore = Number(variant.stock_qty);
              const qtyAfter = qtyBefore + restoreQty;
              db.prepare('UPDATE product_variants SET stock_qty = ?, updated_at = ? WHERE id = ?').run(qtyAfter, now, variant.id);
              db.prepare(`
                INSERT INTO stock_movements (
                  id, variant_id, sku, product_name_bn, variant_label, movement_type,
                  qty_change, qty_before, qty_after, unit_cost, reason,
                  reference_type, reference_id, reversed_movement_id, staff_id, staff_name, created_at
                ) VALUES (?, ?, ?, ?, ?, 'cancellation_reversal', ?, ?, ?, ?, ?, 'online_order', ?, ?, ?, ?, ?)
              `).run(
                crypto.randomUUID(), variant.id, variant.sku, sm.product_name_bn, sm.variant_label,
                restoreQty, qtyBefore, qtyAfter, sm.unit_cost,
                `Approved cancel request for ${order.order_ref}`,
                order.id, sm.id, staff.id, staff.name, now,
              );
            }
          }
        }
        db.prepare("UPDATE online_orders SET status = 'cancelled', updated_at = ? WHERE id = ?").run(now, orderId);
        db.prepare(`
          INSERT INTO order_status_history (id, order_id, from_status, to_status, note, changed_by, changed_by_name, created_at)
          VALUES (?, ?, ?, 'cancelled', ?, ?, ?, ?)
        `).run(crypto.randomUUID(), orderId, order.status, payload.staffNote || 'বাতিল অনুরোধ অনুমোদিত', staff.id, staff.name, now);
      }

      if (reqRow.request_type === 'return' && order.status === 'delivered') {
        const items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(orderId) as any[];
        const totalOrderedQty = items.reduce((sum, i) => sum + Number(i.qty), 0);
        let remainingRestock = Math.min(payload.restockQty ?? 0, totalOrderedQty);

        const existingReturnMov = db
          .prepare("SELECT id FROM stock_movements WHERE reference_type = 'online_order' AND reference_id = ? AND movement_type = 'return'")
          .get(orderId);

        if (remainingRestock > 0 && !existingReturnMov) {
          for (const item of items) {
            if (remainingRestock <= 0) break;
            const toRestore = Math.min(remainingRestock, Number(item.qty));
            remainingRestock -= toRestore;
            const variant = db.prepare('SELECT * FROM product_variants WHERE id = ?').get(item.variant_id) as any;
            if (!variant) continue;
            const qtyBefore = Number(variant.stock_qty);
            const qtyAfter = qtyBefore + toRestore;
            const saleMov = db
              .prepare("SELECT id FROM stock_movements WHERE reference_type = 'online_order' AND reference_id = ? AND variant_id = ? AND movement_type = 'sale'")
              .get(orderId, variant.id) as { id: string } | undefined;

            db.prepare('UPDATE product_variants SET stock_qty = ?, updated_at = ? WHERE id = ?').run(qtyAfter, now, variant.id);
            db.prepare(`
              INSERT INTO stock_movements (
                id, variant_id, sku, product_name_bn, variant_label, movement_type,
                qty_change, qty_before, qty_after, unit_cost, reason,
                reference_type, reference_id, reversed_movement_id, staff_id, staff_name, created_at
              ) VALUES (?, ?, ?, ?, ?, 'return', ?, ?, ?, ?, ?, 'online_order', ?, ?, ?, ?, ?)
            `).run(
              crypto.randomUUID(), variant.id, variant.sku, item.product_name_bn, item.variant_label,
              toRestore, qtyBefore, qtyAfter, item.unit_cost_at_sale,
              `Approved resale return for ${order.order_ref}`,
              order.id, saleMov?.id ?? null, staff.id, staff.name, now,
            );
          }
        }

        db.prepare("UPDATE online_orders SET status = 'returned', updated_at = ? WHERE id = ?").run(now, orderId);
        db.prepare(`
          INSERT INTO order_status_history (id, order_id, from_status, to_status, note, changed_by, changed_by_name, created_at)
          VALUES (?, ?, 'delivered', 'returned', ?, ?, ?, ?)
        `).run(crypto.randomUUID(), orderId, payload.staffNote || 'রিটার্ন অনুমোদিত হয়েছে', staff.id, staff.name, now);
      }

      if ((payload.refundAmount ?? 0) > 0 && Number(order.paid_amount) > 0) {
        const refundAmt = Math.min(Number(payload.refundAmount), Number(order.paid_amount));
        const acc = payload.refundAccount || 'cash';
        db.prepare('UPDATE money_accounts SET balance = balance - ?, updated_at = ? WHERE account_type = ?').run(
          refundAmt,
          now,
          acc,
        );
        db.prepare(`
          INSERT INTO money_transactions (
            id, tx_type, account_type, amount, direction, category, description,
            reference_type, reference_id, tx_date, staff_id, staff_name, created_at
          ) VALUES (?, 'refund', ?, ?, 'out', 'Order Refund', ?, 'online_order', ?, ?, ?, ?, ?)
        `).run(
          crypto.randomUUID(),
          acc,
          refundAmt,
          `অর্ডার রিফান্ড (${order.order_ref})`,
          orderId,
          todayDhaka,
          staff.id,
          staff.name,
          now,
        );
        db.prepare("UPDATE online_orders SET payment_status = 'refunded', updated_at = ? WHERE id = ?").run(now, orderId);
      }
    }

    logStaffActivity(staff, `request_${payload.decision}`, 'order_request', requestId, {
      orderId,
      restockQty: payload.restockQty,
      refundAmount: payload.refundAmount,
    });

    return hydrateOrder(orderId, true)!;
  });
}

export function buildInvoiceData(type: 'online' | 'pos', idOrRef: string): InvoiceData {
  const db = getDb();
  const settings = getShopSettings();
  const shop = {
    nameBn: settings.shopNameBn || BUSINESS_INFO.nameBn,
    nameEn: settings.shopNameEn || BUSINESS_INFO.nameEn,
    addressBn: settings.addressBn || BUSINESS_INFO.addressBn,
    addressEn: settings.addressEn || BUSINESS_INFO.addressEn,
    phone: settings.phone || BUSINESS_INFO.phone,
  };

  if (type === 'online') {
    const order = db
      .prepare('SELECT * FROM online_orders WHERE id = ? OR order_ref = ?')
      .get(idOrRef, idOrRef) as any;
    if (!order) throw new ServiceError('ইনভয়েস পাওয়া যায়নি', 404);
    const items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(order.id) as any[];
    return {
      invoiceType: 'online',
      invoiceNo: order.order_ref,
      date: order.created_at,
      customerName: order.customer_name,
      customerPhone: order.customer_phone,
      customerAddress: `${order.delivery_address} (${order.delivery_area_name})`,
      paymentMethod: order.payment_method,
      paymentStatus: order.payment_status,
      orderStatus: order.status,
      items: items.map((i) => ({
        sku: i.sku,
        productNameBn: i.product_name_bn,
        productNameEn: i.product_name_en,
        variantLabel: i.variant_label,
        qty: Number(i.qty),
        unitPrice: Number(i.unit_price),
        lineTotal: Number(i.line_total),
      })),
      subtotal: Number(order.subtotal),
      discount: Number(order.discount),
      deliveryFee: Number(order.delivery_fee),
      totalAmount: Number(order.total_amount),
      paidAmount: Number(order.paid_amount),
      dueAmount: Number(order.due_amount),
      shop,
    };
  }

  const sale = db
    .prepare('SELECT * FROM pos_sales WHERE id = ? OR invoice_no = ?')
    .get(idOrRef, idOrRef) as any;
  if (!sale) throw new ServiceError('পিওএস ইনভয়েস পাওয়া যায়নি', 404);
  const items = db.prepare('SELECT * FROM pos_sale_items WHERE pos_sale_id = ?').all(sale.id) as any[];

  return {
    invoiceType: 'pos',
    invoiceNo: sale.invoice_no,
    date: sale.created_at,
    customerName: sale.customer_name || 'কাউন্টার ক্রেতা (Walk-in)',
    customerPhone: sale.customer_phone || '-',
    customerAddress: null,
    paymentMethod: sale.payment_method,
    paymentStatus: sale.payment_status,
    items: items.map((i) => ({
      sku: i.sku,
      productNameBn: i.product_name_bn,
      productNameEn: i.product_name_en,
      variantLabel: i.variant_label,
      qty: Number(i.qty),
      unitPrice: Number(i.unit_price),
      lineTotal: Number(i.line_total),
    })),
    subtotal: Number(sale.subtotal),
    discount: Number(sale.discount),
    deliveryFee: 0,
    totalAmount: Number(sale.total_amount),
    paidAmount: Number(sale.paid_amount),
    dueAmount: Number(sale.due_amount),
    shop,
  };
}
