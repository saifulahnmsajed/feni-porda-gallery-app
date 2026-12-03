import type {
  CategoryId,
  MoneyAccountType,
  OnlinePaymentMethod,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  ProductStatus,
  StockMovementType,
  UserRole,
} from './constants.js';

export interface UserProfile {
  id: string;
  name: string;
  phone: string;
  email?: string | null;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
}

export interface AuthResponse {
  token: string;
  user: UserProfile;
}

export interface SavedAddress {
  id: string;
  userId: string;
  label: string;
  recipientName: string;
  phone: string;
  areaId: string;
  addressLine: string;
  isDefault: boolean;
}

export interface ProductVariant {
  id: string;
  productId: string;
  sku: string;
  size: string;
  qualityGrade: string;
  materialOrColor?: string | null;
  purchaseCost?: number; // stripped for public customers
  sellingPrice: number;
  offerPrice?: number | null;
  stockQty: number;
  lowStockThreshold: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Product {
  id: string;
  categoryId: CategoryId;
  slug: string;
  nameBn: string;
  nameEn: string;
  descriptionBn: string;
  descriptionEn: string;
  images: string[];
  status: ProductStatus;
  featured: boolean;
  variants: ProductVariant[];
  createdAt: string;
  updatedAt: string;
}

export interface CartItem {
  variantId: string;
  productId: string;
  productSlug: string;
  nameBn: string;
  nameEn: string;
  sku: string;
  size: string;
  qualityGrade: string;
  materialOrColor?: string | null;
  image?: string;
  unitPrice: number;
  qty: number;
}

export interface DeliveryArea {
  id: string;
  nameBn: string;
  nameEn: string;
  fee: number;
  enabled: boolean;
}

export interface ShopSettings {
  shopNameBn: string;
  shopNameEn: string;
  addressBn: string;
  addressEn: string;
  phone: string;
  whatsappNumber: string;
  paymentNumber: string;
  paymentAccountType: string;
  enabledPaymentMethods: OnlinePaymentMethod[];
  deliveryAreas: DeliveryArea[];
  maxSalespersonDiscountPercent: number;
}

export interface OrderItemSnapshot {
  id: string;
  orderId: string;
  variantId: string;
  productId: string;
  sku: string;
  productNameBn: string;
  productNameEn: string;
  productImage?: string | null;
  variantLabel: string;
  qty: number;
  unitPrice: number;
  unitCostAtSale?: number; // staff only
  lineTotal: number;
}

export interface OrderStatusHistoryItem {
  id: string;
  orderId: string;
  fromStatus?: OrderStatus | null;
  toStatus: OrderStatus;
  note?: string | null;
  changedByName?: string | null;
  createdAt: string;
}

export interface PaymentSubmission {
  id: string;
  orderId?: string | null;
  posSaleId?: string | null;
  method: PaymentMethod;
  amount: number;
  senderNumber?: string | null;
  transactionId?: string | null;
  status: PaymentStatus;
  rejectionReason?: string | null;
  verifiedByName?: string | null;
  verifiedAt?: string | null;
  createdAt: string;
}

export interface OrderRequestTicket {
  id: string;
  orderId: string;
  requestType: 'cancel' | 'return';
  reason: string;
  status: 'requested' | 'approved' | 'rejected';
  staffNote?: string | null;
  restockQty?: number;
  refundAmount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface OnlineOrder {
  id: string;
  orderRef: string;
  trackingToken?: string;
  customerId?: string | null;
  customerName: string;
  customerPhone: string;
  deliveryAreaId: string;
  deliveryAreaName: string;
  deliveryAddress: string;
  deliveryNotes?: string | null;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentMethod: OnlinePaymentMethod;
  subtotal: number;
  discount: number;
  deliveryFee: number;
  totalAmount: number;
  paidAmount: number;
  dueAmount: number;
  items: OrderItemSnapshot[];
  payments: PaymentSubmission[];
  statusHistory: OrderStatusHistoryItem[];
  requests: OrderRequestTicket[];
  createdAt: string;
  updatedAt: string;
}

export interface PosSaleItem {
  id: string;
  posSaleId: string;
  variantId: string;
  productId: string;
  sku: string;
  productNameBn: string;
  productNameEn: string;
  productImage?: string | null;
  variantLabel: string;
  qty: number;
  unitPrice: number;
  unitCostAtSale?: number;
  lineTotal: number;
}

export interface PosSale {
  id: string;
  invoiceNo: string;
  customerName?: string | null;
  customerPhone?: string | null;
  subtotal: number;
  discount: number;
  totalAmount: number;
  paidAmount: number;
  dueAmount: number;
  changeAmount: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  note?: string | null;
  staffId: string;
  staffName: string;
  items: PosSaleItem[];
  createdAt: string;
}

export interface PurchaseItem {
  id: string;
  purchaseId: string;
  variantId: string;
  sku: string;
  productNameBn: string;
  productImage?: string | null;
  variantLabel: string;
  qty: number;
  unitCost: number;
  lineTotal: number;
}

export interface PurchaseRecord {
  id: string;
  purchaseRef: string;
  supplierName: string;
  supplierPhone?: string | null;
  purchaseDate: string;
  totalAmount: number;
  paidAmount: number;
  unpaidAmount: number;
  paymentAccount: MoneyAccountType;
  note?: string | null;
  staffName: string;
  items: PurchaseItem[];
  createdAt: string;
}

export interface StockMovement {
  id: string;
  variantId: string;
  sku: string;
  productNameBn: string;
  productImage?: string | null;
  variantLabel: string;
  movementType: StockMovementType;
  qtyChange: number;
  qtyBefore: number;
  qtyAfter: number;
  unitCost?: number | null;
  reason: string;
  referenceType?: string | null;
  referenceId?: string | null;
  reversedMovementId?: string | null;
  staffId?: string | null;
  staffName?: string | null;
  createdAt: string;
}

export interface LedgerSettlement {
  id: string;
  ledgerEntryId: string;
  amount: number;
  paymentMethod: PaymentMethod;
  accountType: MoneyAccountType;
  reference?: string | null;
  note?: string | null;
  isReversal: boolean;
  reversedSettlementId?: string | null;
  settlementDate: string;
  staffName: string;
  createdAt: string;
}

export interface LedgerEntry {
  id: string;
  ledgerType: 'receivable' | 'payable';
  partyName: string;
  partyPhone?: string | null;
  sourceType: 'pos_sale' | 'online_order' | 'purchase' | 'manual_opening' | 'manual_due';
  sourceId?: string | null;
  sourceRef?: string | null;
  originalAmount: number;
  settledAmount: number;
  outstandingAmount: number;
  status: 'open' | 'partial' | 'settled' | 'reversed';
  entryDate: string;
  note?: string | null;
  settlements?: LedgerSettlement[];
  createdAt: string;
}

export interface MoneyAccount {
  accountType: MoneyAccountType;
  labelBn: string;
  labelEn: string;
  balance: number;
  updatedAt: string;
}

export interface MoneyTransaction {
  id: string;
  txType: 'income' | 'expense' | 'transfer_in' | 'transfer_out' | 'refund' | 'due_collection' | 'supplier_settlement' | 'sale' | 'purchase';
  accountType: MoneyAccountType;
  relatedAccountType?: MoneyAccountType | null;
  amount: number;
  direction: 'in' | 'out';
  category: string;
  description: string;
  referenceType?: string | null;
  referenceId?: string | null;
  txDate: string;
  staffName: string;
  createdAt: string;
}

export interface DailyCashSession {
  id: string;
  sessionDate: string; // YYYY-MM-DD in Asia/Dhaka
  openingCash: number;
  closingCash?: number | null;
  expectedClosingCash?: number | null;
  note?: string | null;
  openedByName: string;
  closedByName?: string | null;
  closedAt?: string | null;
}

export interface DashboardSummary {
  fromDate: string;
  toDate: string;
  totalSales: number;
  onlineSales: number;
  posSalesTotal: number;
  cashCollected: number;
  grossProfit: number;
  customerReceivables: number;
  supplierPayables: number;
  inventoryValueAtCost: number;
  onlineOrdersCount: number;
  pendingOrdersCount: number;
  posSalesCount: number;
  lowStockCount: number;
  outOfStockCount: number;
  expensesTotal: number;
  purchasesTotal: number;
  accountBalances: MoneyAccount[];
}

export interface InvoiceData {
  invoiceType: 'online' | 'pos';
  invoiceNo: string;
  date: string;
  customerName: string;
  customerPhone: string;
  customerAddress?: string | null;
  paymentMethod: string;
  paymentStatus: PaymentStatus;
  orderStatus?: OrderStatus;
  items: {
    sku: string;
    productNameBn: string;
    productNameEn: string;
    variantLabel: string;
    qty: number;
    unitPrice: number;
    lineTotal: number;
  }[];
  subtotal: number;
  discount: number;
  deliveryFee: number;
  totalAmount: number;
  paidAmount: number;
  dueAmount: number;
  shop: {
    nameBn: string;
    nameEn: string;
    addressBn: string;
    addressEn: string;
    phone: string;
  };
}
