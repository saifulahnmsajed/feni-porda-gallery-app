import assert from 'node:assert/strict';
import test, { after, before } from 'node:test';
import type { AddressInfo } from 'node:net';
import http from 'node:http';
import { createApp } from '../app.js';
import { closeDb } from '../db/connection.js';
import { seedDemoData } from '../db/seed.js';

let server: http.Server;
let baseUrl = '';
let ownerToken = '';
let salesToken = '';
let invToken = '';
let customerToken = '';

async function api(path: string, opts: { method?: string; token?: string; body?: any } = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    method: opts.method || 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(opts.token ? { Authorization: `Bearer ${opts.token}` } : {}),
    },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const data = await res.json();
  return { status: res.status, data };
}

before(async () => {
  process.env.SQLITE_DB_PATH = ':memory:';
  process.env.DEMO_MODE = 'true';
  seedDemoData(true);

  const app = createApp();
  server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address() as AddressInfo;
  baseUrl = `http://127.0.0.1:${addr.port}`;

  ownerToken = (await api('/api/auth/demo-pin', { method: 'POST', body: { pin: '1234', role: 'owner' } })).data.token;
  salesToken = (await api('/api/auth/demo-pin', { method: 'POST', body: { pin: '2345', role: 'salesperson' } })).data.token;
  invToken = (await api('/api/auth/demo-pin', { method: 'POST', body: { pin: '3456', role: 'inventory_staff' } })).data.token;
  customerToken = (
    await api('/api/auth/login', {
      method: 'POST',
      body: { identifier: 'customer@feniporda.com', password: 'DemoCust!2026' },
    })
  ).data.token;
});

after(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  closeDb();
});

test('1. Public catalog hides purchaseCost and draft/archived products', async () => {
  const pubRes = await api('/api/products?q=FPG-MAT-67-PRM');
  assert.equal(pubRes.status, 200);
  assert.equal(pubRes.data.products.length, 1);
  assert.equal(pubRes.data.products[0].variants[0].purchaseCost, undefined);

  // Create a draft product as inventory staff
  const draftRes = await api('/api/admin/products', {
    method: 'POST',
    token: invToken,
    body: {
      categoryId: 'pillow',
      nameBn: 'ড্রাফট বালিশ',
      nameEn: 'Draft Pillow',
      status: 'draft',
      variants: [
        { sku: 'DRAFT-PIL-1', size: 'Std', qualityGrade: 'Standard', purchaseCost: 200, sellingPrice: 400, stockQty: 5 },
      ],
    },
  });
  assert.equal(draftRes.status, 201);

  const pubSearchDraft = await api('/api/products?q=DRAFT-PIL-1');
  assert.equal(pubSearchDraft.data.products.length, 0);

  const staffSearchDraft = await api('/api/products?includeAll=true&q=DRAFT-PIL-1', { token: invToken });
  assert.equal(staffSearchDraft.data.products.length, 1);
  assert.equal(staffSearchDraft.data.products[0].variants[0].purchaseCost, 200);
});

test('2. Manual bKash payment waits verification, prevents duplicate TRX, and Pending does not deduct stock', async () => {
  const prodBefore = await api('/api/products/orthopedic-mattress-6-7-premium');
  const variant = prodBefore.data.product.variants[0];
  const initialStock = variant.stockQty;

  const orderRes = await api('/api/orders', {
    method: 'POST',
    body: {
      clientRequestId: 'test-bkash-order-1',
      customerName: 'তানভীর আহমেদ',
      customerPhone: '01799887766',
      deliveryAreaId: 'feni-town',
      deliveryAddress: 'ট্রাঙ্ক রোড, ফেনী',
      paymentMethod: 'bkash',
      senderNumber: '01799887766',
      transactionId: 'TRXTEST998811',
      items: [{ variantId: variant.id, qty: 2 }],
    },
  });
  assert.equal(orderRes.status, 201);
  assert.equal(orderRes.data.order.status, 'pending');
  assert.equal(orderRes.data.order.paymentStatus, 'awaiting_verification');

  // Stock unchanged while pending
  const prodAfter = await api('/api/products/orthopedic-mattress-6-7-premium');
  assert.equal(prodAfter.data.product.variants[0].stockQty, initialStock);

  // Duplicate transaction ID rejected
  const dupRes = await api('/api/orders', {
    method: 'POST',
    body: {
      clientRequestId: 'test-bkash-order-2',
      customerName: 'তানভীর আহমেদ',
      customerPhone: '01799887766',
      deliveryAreaId: 'feni-town',
      deliveryAddress: 'ট্রাঙ্ক রোড, ফেনী',
      paymentMethod: 'bkash',
      senderNumber: '01799887766',
      transactionId: 'trxtest998811',
      items: [{ variantId: variant.id, qty: 1 }],
    },
  });
  assert.equal(dupRes.status, 409);
});

test('3. Order accept deducts stock once, prevents double accept, and cancel restores stock once', async () => {
  const prod = (await api('/api/products/royal-pocket-spring-mattress')).data.product;
  const variant = prod.variants[0];
  const stock0 = variant.stockQty;

  const createRes = await api('/api/orders', {
    method: 'POST',
    body: {
      clientRequestId: 'test-cod-accept-cancel',
      customerName: 'কামাল উদ্দিন',
      customerPhone: '01812345678',
      deliveryAreaId: 'shop-pickup',
      deliveryAddress: 'হক প্লাজা, ফেনী',
      paymentMethod: 'cod',
      items: [{ variantId: variant.id, qty: 2 }],
    },
  });
  assert.equal(createRes.status, 201);
  const orderId = createRes.data.order.id;
  assert.equal(createRes.data.order.dueAmount, createRes.data.order.totalAmount);

  // Accept order
  const acc1 = await api(`/api/admin/orders/${orderId}/status`, {
    method: 'POST',
    token: salesToken,
    body: { status: 'accepted' },
  });
  assert.equal(acc1.status, 200);
  const stock1 = (await api('/api/products/royal-pocket-spring-mattress')).data.product.variants[0].stockQty;
  assert.equal(stock1, stock0 - 2);

  // Second accept fails without deducting twice
  const acc2 = await api(`/api/admin/orders/${orderId}/status`, {
    method: 'POST',
    token: salesToken,
    body: { status: 'accepted' },
  });
  assert.equal(acc2.status, 409);

  // Cancel accepted order -> restores stock once
  const can1 = await api(`/api/admin/orders/${orderId}/status`, {
    method: 'POST',
    token: ownerToken,
    body: { status: 'cancelled', note: 'Customer cancelled' },
  });
  assert.equal(can1.status, 200);
  const stock2 = (await api('/api/products/royal-pocket-spring-mattress')).data.product.variants[0].stockQty;
  assert.equal(stock2, stock0);
});

test('4. POS partial payment creates one receivable & settlement updates cash without inflating sales', async () => {
  const summaryBefore = (await api('/api/admin/dashboard', { token: ownerToken })).data;
  const prod = (await api('/api/products/hotel-microfiber-pillow')).data.product;
  const variant = prod.variants[0];
  const price = variant.offerPrice ?? variant.sellingPrice;

  const posRes = await api('/api/admin/pos/sales', {
    method: 'POST',
    token: salesToken,
    body: {
      clientRequestId: 'pos-test-partial-1',
      customerName: 'রফিক মিয়া',
      customerPhone: '01733445566',
      discount: 0,
      paymentMethod: 'cash',
      paidAmount: price,
      items: [{ variantId: variant.id, qty: 2 }],
    },
  });
  assert.equal(posRes.status, 201);
  assert.equal(posRes.data.sale.dueAmount, price);

  const summaryAfterSale = (await api('/api/admin/dashboard', { token: ownerToken })).data;
  assert.equal(summaryAfterSale.totalSales, summaryBefore.totalSales + price * 2);

  const ledger = (await api('/api/admin/ledger?ledgerType=receivable', { token: ownerToken })).data.entries;
  const matching = ledger.filter((e: any) => e.sourceId === posRes.data.sale.id);
  assert.equal(matching.length, 1);
  assert.equal(matching[0].outstandingAmount, price);

  const cashBeforeSettle = summaryAfterSale.accountBalances.find((a: any) => a.accountType === 'cash').balance;

  const settleRes = await api(`/api/admin/ledger/${matching[0].id}/settle`, {
    method: 'POST',
    token: ownerToken,
    body: {
      amount: price,
      paymentMethod: 'cash',
      accountType: 'cash',
      settlementDate: '2026-11-30',
      note: 'Full collection',
    },
  });
  assert.equal(settleRes.status, 200);
  assert.equal(settleRes.data.entry.outstandingAmount, 0);

  const summaryAfterSettle = (await api('/api/admin/dashboard', { token: ownerToken })).data;
  const cashAfterSettle = summaryAfterSettle.accountBalances.find((a: any) => a.accountType === 'cash').balance;
  assert.equal(cashAfterSettle, cashBeforeSettle + price);
  assert.equal(summaryAfterSettle.totalSales, summaryAfterSale.totalSales);
});

test('5. Security: Guest tracking isolation & RBAC enforcement', async () => {
  // Phone-only tracking must fail
  const trackNoAuth = await api('/api/orders/track?orderRef=FPG-2611-1002&phone=01855667788');
  assert.equal(trackNoAuth.status, 403);

  // Customer cannot view another customer's order
  const trackOtherCust = await api('/api/orders/track?orderRef=FPG-2611-1002', { token: customerToken });
  assert.equal(trackOtherCust.status, 403);

  // Customer cannot access admin dashboard
  const custDash = await api('/api/admin/dashboard', { token: customerToken });
  assert.equal(custDash.status, 403);

  // Inventory staff cannot accept online orders or access POS
  const invPos = await api('/api/admin/pos/sales', { token: invToken });
  assert.equal(invPos.status, 403);

  // Salesperson cannot update shop settings
  const salesSettings = await api('/api/admin/settings', { method: 'PUT', token: salesToken, body: {} });
  assert.equal(salesSettings.status, 403);
});

test('6. bKash gateway status returns Merchant 01918244690 and create guards missing credentials', async () => {
  const statusRes = await api('/api/payments/bkash/status');
  assert.equal(statusRes.status, 200);
  assert.equal(statusRes.data.merchantNumber, '01918244690');
  assert.equal(statusRes.data.accountType, 'Merchant');
  assert.equal(statusRes.data.gatewayConfigured, false);

  const createRes = await api('/api/payments/bkash/create', {
    method: 'POST',
    body: { orderId: 'ord-demo-pending' },
  });
  assert.equal(createRes.status, 503);
});
