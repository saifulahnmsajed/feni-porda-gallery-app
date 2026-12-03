import {
  getDhakaDateString,
  type DashboardSummary,
  type MoneyAccount,
  type MoneyAccountType,
  type OnlineOrder,
  type PosSale,
  type Product,
  type PurchaseRecord,
  type ShopSettings,
  type StockMovement,
  type UserProfile,
} from '@feni/shared';
import { STATIC_DEMO_PRODUCTS, STATIC_DEMO_SETTINGS } from './staticDemoData';

const NOW = new Date().toISOString();
const TODAY = getDhakaDateString();

const DEMO_USERS: Record<string, UserProfile> = {
  '1234': {
    id: 'user-owner-demo',
    name: 'আব্দুল করিম (মালিক)',
    phone: '01617500196',
    email: 'owner@feniporda.com',
    role: 'owner',
    isActive: true,
    createdAt: NOW,
  },
  '2345': {
    id: 'user-sales-demo',
    name: 'রহিম উদ্দিন (বিক্রয়)',
    phone: '01711000222',
    email: 'sales@feniporda.com',
    role: 'salesperson',
    isActive: true,
    createdAt: NOW,
  },
  '3456': {
    id: 'user-inv-demo',
    name: 'জাহিদ হাসান (স্টক ম্যানেজার)',
    phone: '01711000333',
    email: 'stock@feniporda.com',
    role: 'inventory_staff',
    isActive: true,
    createdAt: NOW,
  },
  customer: {
    id: 'user-cust-demo',
    name: 'সাজ্জাদ হোসেন (কাস্টমার)',
    phone: '01812345678',
    email: 'customer@demo.com',
    role: 'customer',
    isActive: true,
    createdAt: NOW,
  },
};

// Mutable in-memory demo store for static GitHub Pages / PWA preview
const demoProducts: Product[] = STATIC_DEMO_PRODUCTS.map((p) => ({
  ...p,
  variants: p.variants.map((v) => ({ ...v, purchaseCost: Math.round((v.offerPrice ?? v.sellingPrice) * 0.72) })),
}));

let demoSettings: ShopSettings = { ...STATIC_DEMO_SETTINGS };

const demoOrders: OnlineOrder[] = [
  {
    id: 'ord-demo-pending',
    orderRef: 'FPG-2611-1001',
    trackingToken: 'demo-track-1001',
    customerId: 'user-cust-demo',
    customerName: 'সাজ্জাদ হোসেন',
    customerPhone: '01812345678',
    deliveryAreaId: 'feni-sadar',
    deliveryAreaName: 'ফেনী সদর',
    deliveryAddress: 'ট্রাংক রোড, ফেনী',
    deliveryNotes: 'বিকেল ৫টার পর ডেলিভারি',
    status: 'pending',
    paymentStatus: 'awaiting_verification',
    paymentMethod: 'bkash',
    subtotal: 12500,
    discount: 0,
    deliveryFee: 100,
    totalAmount: 12600,
    paidAmount: 0,
    dueAmount: 12600,
    items: [
      {
        id: 'oi-demo-1',
        orderId: 'ord-demo-pending',
        variantId: 'var-ortho-67-prem',
        productId: 'prod-ortho-mattress',
        sku: 'FPG-MAT-67-PRM',
        productNameBn: 'অর্থোপেডিক ম্যাট্রেস ৬/৭ প্রিমিয়াম',
        productNameEn: 'Orthopedic Mattress 6/7 Premium',
        productImage: '/images/products/orthopedic-mattress.svg',
        variantLabel: '6x7 ft (৬/৭ ফিট) / Premium',
        qty: 1,
        unitPrice: 12500,
        unitCostAtSale: 9500,
        lineTotal: 12500,
      },
    ],
    payments: [
      {
        id: 'pay-demo-1',
        orderId: 'ord-demo-pending',
        method: 'bkash',
        amount: 12600,
        senderNumber: '01812345678',
        transactionId: 'TRX98451234',
        status: 'awaiting_verification',
        createdAt: NOW,
      },
    ],
    statusHistory: [
      {
        id: 'hist-1',
        orderId: 'ord-demo-pending',
        toStatus: 'pending',
        note: 'বিকাশ পেমেন্ট ভেরিফিকেশনের অপেক্ষায়',
        createdAt: NOW,
      },
    ],
    requests: [],
    createdAt: NOW,
    updatedAt: NOW,
  },
];

const demoPosSales: PosSale[] = [
  {
    id: 'pos-demo-1',
    invoiceNo: 'POS-2612-001',
    customerName: 'কামাল উদ্দিন',
    customerPhone: '01819000111',
    subtotal: 2300,
    discount: 0,
    totalAmount: 2300,
    paidAmount: 2300,
    dueAmount: 0,
    changeAmount: 0,
    paymentMethod: 'cash',
    paymentStatus: 'paid',
    staffId: 'user-owner-demo',
    staffName: 'আব্দুল করিম (মালিক)',
    items: [
      {
        id: 'psi-demo-1',
        posSaleId: 'pos-demo-1',
        variantId: 'var-indo-mat-1',
        productId: 'prod-indo-sofa-mat-1',
        sku: 'FPG-INDO-MAT-01',
        productNameBn: 'ইন্দো সোফার ম্যাট — ব্রাউন ফ্লোরাল (১৩ পিস সেট)',
        productNameEn: 'Indo Sofa Mat — Brown Floral Vase (13 Pcs Full Set)',
        variantLabel: '১৩ পিস সেট',
        qty: 1,
        unitPrice: 2300,
        unitCostAtSale: 1750,
        lineTotal: 2300,
      },
    ],
    createdAt: NOW,
  },
];

const demoMovements: StockMovement[] = [
  {
    id: 'sm-demo-1',
    variantId: 'var-ortho-67-prem',
    sku: 'FPG-MAT-67-PRM',
    productNameBn: 'অর্থোপেডিক ম্যাট্রেস ৬/৭ প্রিমিয়াম',
    productImage: '/images/products/orthopedic-mattress.svg',
    variantLabel: '6x7 ft (৬/৭ ফিট) / Premium',
    movementType: 'purchase',
    qtyChange: 5,
    qtyBefore: 7,
    qtyAfter: 12,
    unitCost: 9500,
    reason: 'Supplier restock PUR-2026-001',
    referenceType: 'purchase',
    referenceId: 'pur-demo-1',
    staffName: 'আব্দুল করিম (মালিক)',
    createdAt: NOW,
  },
];

const demoPurchases: PurchaseRecord[] = [
  {
    id: 'pur-demo-1',
    purchaseRef: 'PUR-2026-001',
    supplierName: 'ঢাকা ফোম অ্যান্ড ম্যাট্রেস ইন্ডাস্ট্রিজ',
    supplierPhone: '01715000999',
    purchaseDate: TODAY,
    totalAmount: 47500,
    paidAmount: 40000,
    unpaidAmount: 7500,
    paymentAccount: 'bank',
    note: 'অর্থোপেডিক ম্যাট্রেস রিস্টক',
    staffName: 'আব্দুল করিম (মালিক)',
    items: [],
    createdAt: NOW,
  },
];

const accountBalances: Record<MoneyAccountType, number> = {
  cash: 45200,
  bkash: 18500,
  nagad: 7400,
  bank: 112000,
};

function buildDemoAccounts(): MoneyAccount[] {
  return [
    { accountType: 'cash', labelBn: 'নগদ ক্যাশ (Cash)', labelEn: 'Cash', balance: accountBalances.cash, updatedAt: NOW },
    { accountType: 'bkash', labelBn: 'বিকাশ (bKash)', labelEn: 'bKash', balance: accountBalances.bkash, updatedAt: NOW },
    { accountType: 'nagad', labelBn: 'নগদ (Nagad)', labelEn: 'Nagad', balance: accountBalances.nagad, updatedAt: NOW },
    { accountType: 'bank', labelBn: 'ব্যাংক (Bank)', labelEn: 'Bank', balance: accountBalances.bank, updatedAt: NOW },
  ];
}

function buildDemoSummary(fromDate = '2020-01-01', toDate = TODAY): DashboardSummary {
  const allVariants = demoProducts.flatMap((p) => p.variants);
  const lowStockCount = allVariants.filter((v) => v.stockQty > 0 && v.stockQty <= v.lowStockThreshold).length;
  const outOfStockCount = allVariants.filter((v) => v.stockQty === 0).length;
  const inventoryValueAtCost = allVariants.reduce((s, v) => s + (v.purchaseCost ?? 0) * v.stockQty, 0);
  const posSalesTotal = demoPosSales.reduce((s, x) => s + x.totalAmount, 0);
  const onlineSales = demoOrders.reduce((s, x) => s + x.totalAmount, 0);
  const totalSales = posSalesTotal + onlineSales;
  return {
    fromDate,
    toDate,
    totalSales,
    onlineSales,
    posSalesTotal,
    cashCollected: demoPosSales.reduce((s, x) => s + x.paidAmount, 0),
    grossProfit: Math.round(totalSales * 0.24),
    customerReceivables: 0,
    supplierPayables: 7500,
    inventoryValueAtCost,
    onlineOrdersCount: demoOrders.length,
    pendingOrdersCount: demoOrders.filter((o) => o.status === 'pending').length,
    posSalesCount: demoPosSales.length,
    lowStockCount,
    outOfStockCount,
    expensesTotal: 450,
    purchasesTotal: demoPurchases.reduce((s, p) => s + p.totalAmount, 0),
    accountBalances: buildDemoAccounts(),
  };
}

function currentDemoUser(token: string | null): UserProfile {
  if (token?.startsWith('demo-token-')) {
    const pin = token.replace('demo-token-', '');
    if (DEMO_USERS[pin]) return DEMO_USERS[pin];
  }
  return DEMO_USERS['1234'];
}

export function getStaticDemoHandler(prop: string | symbol, getToken: () => string | null): ((...args: any[]) => Promise<any>) | null {
  switch (prop) {
    case 'loginWithDemoPin':
      return async (pin: string) => {
        const user = DEMO_USERS[pin] || DEMO_USERS['1234'];
        return { token: `demo-token-${pin}`, user };
      };
    case 'loginWithPassword':
      return async (identifier: string) => {
        const matched =
          Object.values(DEMO_USERS).find((u) => u.phone === identifier || u.email === identifier) ||
          DEMO_USERS['1234'];
        const pin = matched.role === 'owner' ? '1234' : matched.role === 'salesperson' ? '2345' : '3456';
        return { token: `demo-token-${pin}`, user: matched };
      };
    case 'registerCustomer':
      return async (payload: { name: string; phone: string; email?: string }) => ({
        token: 'demo-token-customer',
        user: { ...DEMO_USERS.customer, name: payload.name, phone: payload.phone, email: payload.email },
      });
    case 'getMe':
      return async () => ({ user: currentDemoUser(getToken()) });

    case 'getSettings':
      return async () => demoSettings;
    case 'updateSettings':
      return async (patch: Partial<ShopSettings>) => {
        demoSettings = { ...demoSettings, ...patch };
        return demoSettings;
      };

    case 'getProducts':
      return async (params?: any) => {
        let list = [...demoProducts];
        if (!params?.includeAll) {
          list = list.filter((p) => p.status === 'active');
        }
        if (params?.status && params.status !== 'all') {
          list = list.filter((p) => p.status === params.status);
        }
        if (params?.category && params.category !== 'all') {
          list = list.filter((p) => p.categoryId === params.category);
        }
        if (params?.featured) list = list.filter((p) => p.featured);
        if (params?.q) {
          const q = String(params.q).toLowerCase();
          list = list.filter(
            (p) =>
              p.nameBn.toLowerCase().includes(q) ||
              p.nameEn.toLowerCase().includes(q) ||
              p.variants.some((v) => v.sku.toLowerCase().includes(q)),
          );
        }
        if (params?.inStock) {
          list = list.filter((p) => p.variants.some((v) => v.stockQty > 0));
        }
        return { products: list };
      };
    case 'getProductBySlug':
      return async (slug: string) => {
        const product = demoProducts.find((p) => p.slug === slug || p.id === slug);
        if (!product) throw new Error('পণ্য পাওয়া যায়নি');
        return { product };
      };
    case 'saveProduct':
      return async (payload: any, existingId?: string) => {
        if (existingId) {
          const idx = demoProducts.findIndex((p) => p.id === existingId);
          if (idx >= 0) {
            demoProducts[idx] = { ...demoProducts[idx], ...payload, updatedAt: new Date().toISOString() };
            return { product: demoProducts[idx] };
          }
        }
        const created: Product = {
          id: `prod-demo-${Date.now()}`,
          slug: `demo-${Date.now()}`,
          status: 'active',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          ...payload,
        };
        demoProducts.unshift(created);
        return { product: created };
      };
    case 'quickUpdateProduct':
      return async (id: string, patch: { status?: string; featured?: boolean }) => {
        const p = demoProducts.find((x) => x.id === id);
        if (p) {
          if (patch.status) p.status = patch.status as any;
          if (patch.featured !== undefined) p.featured = patch.featured;
        }
        return { product: p };
      };
    case 'bulkUpdateProductStatus':
      return async (productIds: string[], status: string) => {
        demoProducts.forEach((p) => {
          if (productIds.includes(p.id)) p.status = status as any;
        });
        return { updated: productIds.length };
      };
    case 'deleteOrArchiveProduct':
      return async (id: string) => {
        const idx = demoProducts.findIndex((p) => p.id === id);
        if (idx >= 0) demoProducts.splice(idx, 1);
        return { action: 'deleted' };
      };
    case 'uploadImage':
      return async (file: File) => ({ url: URL.createObjectURL(file) });
    case 'importProductsCsv':
      return async () => ({ imported: 0, errors: [] });

    case 'getDashboardSummary':
      return async (fromDate?: string, toDate?: string): Promise<DashboardSummary> =>
        buildDemoSummary(fromDate || '2020-01-01', toDate || TODAY);

    case 'getAdminOrders':
      return async () => ({ orders: demoOrders });
    case 'updateOrderStatus':
      return async (id: string, payload: { status: any; note?: string }) => {
        const ord = demoOrders.find((o) => o.id === id);
        if (ord) {
          ord.status = payload.status;
          ord.updatedAt = new Date().toISOString();
        }
        return { order: ord };
      };
    case 'verifyOrderPayment':
      return async (id: string, payload: { paymentId: string; decision: 'verified' | 'rejected' }) => {
        const ord = demoOrders.find((o) => o.id === id);
        if (ord) {
          const nextStatus = payload.decision === 'verified' ? 'paid' : 'rejected';
          const p = ord.payments.find((x) => x.id === payload.paymentId);
          if (p) p.status = nextStatus;
          ord.paymentStatus = nextStatus;
          if (payload.decision === 'verified') {
            ord.paidAmount = ord.totalAmount;
            ord.dueAmount = 0;
          }
        }
        return { order: ord };
      };
    case 'resolveOrderRequest':
      return async () => ({ ok: true });

    case 'createOnlineOrder':
      return async (payload: any) => {
        const ref = `FPG-${Date.now().toString().slice(-6)}`;
        const created: OnlineOrder = {
          id: `ord-${Date.now()}`,
          orderRef: ref,
          trackingToken: `demo-${Date.now()}`,
          customerName: payload.customerName,
          customerPhone: payload.customerPhone,
          deliveryAreaId: payload.deliveryAreaId,
          deliveryAreaName: 'ফেনী সদর',
          deliveryAddress: payload.deliveryAddress,
          deliveryNotes: payload.deliveryNotes,
          status: 'pending',
          paymentStatus: payload.paymentMethod === 'cod' ? 'unpaid' : 'awaiting_verification',
          paymentMethod: payload.paymentMethod,
          subtotal: 2300,
          discount: 0,
          deliveryFee: 100,
          totalAmount: 2400,
          paidAmount: 0,
          dueAmount: 2400,
          items: [],
          payments: [],
          statusHistory: [],
          requests: [],
          createdAt: NOW,
          updatedAt: NOW,
        };
        demoOrders.unshift(created);
        return { order: created };
      };
    case 'getMyOrders':
      return async () => ({ orders: demoOrders });
    case 'trackOrder':
      return async () => ({ order: demoOrders[0] });

    case 'getStockMovements':
      return async () => ({ movements: demoMovements });
    case 'getPurchases':
      return async () => ({ purchases: demoPurchases });
    case 'createPurchase':
      return async (payload: any) => {
        const total = payload.items.reduce((s: number, i: any) => s + i.qty * i.unitCost, 0);
        const rec: PurchaseRecord = {
          id: `pur-${Date.now()}`,
          purchaseRef: payload.purchaseRef,
          supplierName: payload.supplierName,
          supplierPhone: payload.supplierPhone,
          purchaseDate: payload.purchaseDate,
          totalAmount: total,
          paidAmount: payload.paidAmount,
          unpaidAmount: Math.max(0, total - payload.paidAmount),
          paymentAccount: payload.paymentAccount,
          note: payload.note,
          staffName: 'আব্দুল করিম (মালিক)',
          items: [],
          createdAt: new Date().toISOString(),
        };
        demoPurchases.unshift(rec);
        return { purchase: rec };
      };
    case 'createStockAdjustment':
      return async (payload: any) => {
        const p = demoProducts.find((pr) => pr.variants.some((v) => v.id === payload.variantId));
        const v = p?.variants.find((vr) => vr.id === payload.variantId);
        if (v && p) {
          const before = v.stockQty;
          v.stockQty = Math.max(0, before + payload.qtyChange);
          demoMovements.unshift({
            id: `sm-${Date.now()}`,
            variantId: v.id,
            sku: v.sku,
            productNameBn: p.nameBn,
            productImage: p.images[0] || null,
            variantLabel: v.size,
            movementType: payload.movementType || payload.type || 'adjustment',
            qtyChange: payload.qtyChange,
            qtyBefore: before,
            qtyAfter: v.stockQty,
            reason: payload.reason,
            staffName: 'আব্দুল করিম (মালিক)',
            createdAt: new Date().toISOString(),
          });
        }
        return { ok: true };
      };

    case 'getPosSales':
      return async () => ({ sales: demoPosSales });
    case 'createPosSale':
      return async (payload: any) => {
        const items = payload.items.map((i: any, idx: number) => {
          const p = demoProducts.find((pr) => pr.variants.some((v) => v.id === i.variantId));
          const v = p?.variants.find((vr) => vr.id === i.variantId);
          const price = v ? v.offerPrice ?? v.sellingPrice : 0;
          if (v) v.stockQty = Math.max(0, v.stockQty - i.qty);
          return {
            id: `psi-${Date.now()}-${idx}`,
            posSaleId: `pos-${Date.now()}`,
            variantId: i.variantId,
            productId: p?.id || '',
            sku: v?.sku || '',
            productNameBn: p?.nameBn || '',
            productNameEn: p?.nameEn || '',
            variantLabel: v?.size || '',
            qty: i.qty,
            unitPrice: price,
            unitCostAtSale: v?.purchaseCost || 0,
            lineTotal: price * i.qty,
          };
        });
        const subtotal = items.reduce((s: number, i: any) => s + i.lineTotal, 0);
        const total = Math.max(0, subtotal - (payload.discount || 0));
        const dueAmount = Math.max(0, total - payload.paidAmount);
        const changeAmount = Math.max(0, payload.paidAmount - total);
        const sale: PosSale = {
          id: `pos-${Date.now()}`,
          invoiceNo: `POS-${Date.now().toString().slice(-6)}`,
          customerName: payload.customerName,
          customerPhone: payload.customerPhone,
          subtotal,
          discount: payload.discount || 0,
          totalAmount: total,
          paidAmount: payload.paidAmount,
          dueAmount,
          changeAmount,
          paymentMethod: payload.paymentMethod,
          paymentStatus: dueAmount === 0 ? 'paid' : payload.paidAmount > 0 ? 'partially_paid' : 'unpaid',
          staffId: 'user-owner-demo',
          staffName: 'আব্দুল করিম (মালিক)',
          items,
          createdAt: new Date().toISOString(),
        };
        demoPosSales.unshift(sale);
        return { sale };
      };
    case 'getInvoice':
      return async (_type: string, idOrRef: string) => {
        const sale = demoPosSales.find((s) => s.id === idOrRef || s.invoiceNo === idOrRef) || demoPosSales[0];
        return {
          invoice: {
            invoiceType: 'pos',
            invoiceNo: sale.invoiceNo,
            date: sale.createdAt,
            customerName: sale.customerName || 'Walk-in Customer',
            customerPhone: sale.customerPhone,
            paymentMethod: sale.paymentMethod,
            items: sale.items,
            subtotal: sale.subtotal,
            discount: sale.discount,
            deliveryFee: 0,
            totalAmount: sale.totalAmount,
            paidAmount: sale.paidAmount,
            dueAmount: sale.dueAmount,
          },
        };
      };

    case 'getLedgerEntries':
      return async () => ({ entries: [] });
    case 'createManualLedger':
    case 'settleLedgerEntry':
    case 'reverseLedgerSettlement':
      return async () => ({ ok: true });

    case 'getMoneyOverview':
      return async () => ({
        accounts: buildDemoAccounts(),
        transactions: [],
        dailyCashSessions: [],
      });
    case 'recordMoneyTransaction':
    case 'submitDailyCash':
      return async () => ({ ok: true });

    case 'getReports':
      return async (fromDate?: string, toDate?: string) => ({
        summary: buildDemoSummary(fromDate || '2020-01-01', toDate || TODAY),
        collectionsByMethod: [
          { method: 'cash', amount: demoPosSales.reduce((s, x) => s + x.paidAmount, 0) },
          { method: 'bkash', amount: 0 },
        ],
        topProducts: [
          {
            sku: 'FPG-INDO-MAT-01',
            productNameBn: 'ইন্দো সোফার ম্যাট — ব্রাউন ফ্লোরাল (১৩ পিস সেট)',
            variantLabel: '১৩ পিস সেট',
            qtySold: 1,
            revenue: 2300,
          },
        ],
        expenses: [],
        purchases: demoPurchases,
        movements: demoMovements,
        dues: [],
      });

    default:
      return null;
  }
}
