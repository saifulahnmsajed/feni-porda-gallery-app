import crypto from 'node:crypto';
import { getDhakaDateString } from '@feni/shared';
import { withTransaction } from '../db/connection.js';
import { ServiceError } from './orderService.js';

export function isBkashGatewayConfigured(): boolean {
  return Boolean(
    process.env.BKASH_APP_KEY?.trim() &&
      process.env.BKASH_APP_SECRET?.trim() &&
      process.env.BKASH_USERNAME?.trim() &&
      process.env.BKASH_PASSWORD?.trim(),
  );
}

function getBkashBaseUrl(): string {
  return (process.env.BKASH_BASE_URL || 'https://tokenized.sandbox.bka.sh/v1.2.0-beta').replace(/\/$/, '');
}

async function grantBkashToken(): Promise<string> {
  if (!isBkashGatewayConfigured()) {
    throw new ServiceError(
      'bKash Merchant API credentials (BKASH_APP_KEY, BKASH_APP_SECRET, BKASH_USERNAME, BKASH_PASSWORD) are not configured on the server',
      503,
    );
  }

  const res = await fetch(`${getBkashBaseUrl()}/tokenized/checkout/token/grant`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      username: process.env.BKASH_USERNAME!.trim(),
      password: process.env.BKASH_PASSWORD!.trim(),
    },
    body: JSON.stringify({
      app_key: process.env.BKASH_APP_KEY!.trim(),
      app_secret: process.env.BKASH_APP_SECRET!.trim(),
    }),
  });

  const data = (await res.json()) as any;
  if (!res.ok || !data?.id_token) {
    throw new ServiceError(data?.statusMessage || 'bKash token grant failed', 502);
  }
  return data.id_token as string;
}

export async function createBkashPaymentSession(params: {
  orderId: string;
  orderRef: string;
  amount: number;
  customerPhone: string;
  callbackUrl: string;
}): Promise<{ paymentID: string; bkashURL: string }> {
  const idToken = await grantBkashToken();

  const res = await fetch(`${getBkashBaseUrl()}/tokenized/checkout/create`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: idToken,
      'X-APP-Key': process.env.BKASH_APP_KEY!.trim(),
    },
    body: JSON.stringify({
      mode: '0011',
      payerReference: params.customerPhone,
      callbackURL: params.callbackUrl,
      amount: String(Math.round(params.amount)),
      currency: 'BDT',
      intent: 'sale',
      merchantInvoiceNumber: params.orderRef,
    }),
  });

  const data = (await res.json()) as any;
  if (!res.ok || !data?.paymentID || !data?.bkashURL) {
    throw new ServiceError(data?.statusMessage || 'bKash payment creation failed', 502);
  }

  return {
    paymentID: data.paymentID,
    bkashURL: data.bkashURL,
  };
}

export async function executeAndVerifyBkashPayment(paymentID: string): Promise<{
  orderId: string;
  orderRef: string;
  trackingToken: string;
  trxID: string;
  amount: number;
}> {
  const idToken = await grantBkashToken();

  const res = await fetch(`${getBkashBaseUrl()}/tokenized/checkout/execute`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: idToken,
      'X-APP-Key': process.env.BKASH_APP_KEY!.trim(),
    },
    body: JSON.stringify({ paymentID }),
  });

  const data = (await res.json()) as any;
  if (!res.ok || data?.transactionStatus !== 'Completed' || !data?.trxID) {
    throw new ServiceError(data?.statusMessage || 'bKash payment execution failed', 400);
  }

  const paidAmount = Number(data.amount || 0);
  const trxID = String(data.trxID).trim();
  const orderRef = String(data.merchantInvoiceNumber || '').trim();

  return withTransaction((db) => {
    const order = db
      .prepare('SELECT * FROM online_orders WHERE order_ref = ?')
      .get(orderRef) as any;
    if (!order) {
      throw new ServiceError('Order not found for bKash merchantInvoiceNumber', 404);
    }

    const dupTx = db
      .prepare("SELECT id FROM payment_submissions WHERE LOWER(transaction_id) = LOWER(?) AND status <> 'rejected'")
      .get(trxID);
    if (!dupTx) {
      const now = new Date().toISOString();
      const todayDhaka = getDhakaDateString();

      db.prepare(`
        INSERT INTO payment_submissions (
          id, order_id, method, amount, sender_number, transaction_id, status, verified_by_name, verified_at, created_at
        ) VALUES (?, ?, 'bkash', ?, ?, ?, 'paid', 'bKash Gateway API', ?, ?)
      `).run(
        crypto.randomUUID(),
        order.id,
        paidAmount,
        data.customerMsisdn || order.customer_phone,
        trxID,
        now,
        now,
      );

      const newPaid = Math.min(Number(order.total_amount), Number(order.paid_amount) + paidAmount);
      const newDue = Math.max(0, Number(order.total_amount) - newPaid);
      const newStatus = newDue === 0 ? 'paid' : 'partially_paid';

      db.prepare(`
        UPDATE online_orders SET paid_amount = ?, due_amount = ?, payment_status = ?, updated_at = ? WHERE id = ?
      `).run(newPaid, newDue, newStatus, now, order.id);

      db.prepare('UPDATE money_accounts SET balance = balance + ?, updated_at = ? WHERE account_type = ?').run(
        paidAmount,
        now,
        'bkash',
      );

      db.prepare(`
        INSERT INTO money_transactions (
          id, tx_type, account_type, amount, direction, category, description,
          reference_type, reference_id, tx_date, staff_name, created_at
        ) VALUES (?, 'sale', 'bkash', ?, 'in', 'Online Order Payment', ?, 'online_order', ?, ?, 'bKash Gateway API', ?)
      `).run(
        crypto.randomUUID(),
        paidAmount,
        `bKash Gateway পেমেন্ট (${order.order_ref} / TrxID: ${trxID})`,
        order.id,
        todayDhaka,
        now,
      );
    }

    return {
      orderId: order.id,
      orderRef: order.order_ref,
      trackingToken: order.tracking_token,
      trxID,
      amount: paidAmount,
    };
  });
}
