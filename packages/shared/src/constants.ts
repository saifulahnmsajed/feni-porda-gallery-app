export const BUSINESS_INFO = {
  nameBn: 'ফেনী পর্দা গ্যালারী',
  nameEn: 'Feni Porda Gallery',
  proprietor: 'Md. Abdul Motaleb Salim',
  addressBn: 'হক প্লাজা (এবি ব্যাংকের নিচে), এসএসকে রোড, ফেনী - ৩৯০০',
  addressEn: 'Haque Plaza (Below AB Bank), SSK Road, Feni - 3900',
  phone: '01617500196',
  secondaryPhones: ['01818-056354', '01918-244690'] as readonly string[],
  email: 'fenipordagallery.official@gmail.com',
  whatsappUrl: 'https://wa.me/8801617500196',
  facebookUrl: 'https://www.facebook.com/porda.feni',
  youtubeUrl: 'https://youtube.com/@fenipordagallery?si=3t8pFbLI7hmCVcP1',
  taglineBn: 'ফোম, ফোম কভার, পর্দা, গাড়ীর কভার, দেশী-বিদেশী কাপড়, পাইকারী ও খুচরা বিক্রেতা এবং নিজস্ব কারিগর দ্বারা তৈরি।',
  currency: 'BDT',
  currencySymbol: '৳',
  timezone: 'Asia/Dhaka',
  demoPaymentNumber: '01918244690',
  paymentAccountType: 'Merchant',
} as const;

export const CATEGORIES = [
  { id: 'curtain', slug: 'curtain', nameEn: 'Curtain', nameBn: 'পর্দা', label: 'পর্দা (Curtain)' },
  { id: 'sofa_cover', slug: 'sofa-cover', nameEn: 'Sofa Cover', nameBn: 'সোফার কাভার', label: 'সোফার কাভার (Sofa Cover)' },
  { id: 'sofa_mat', slug: 'sofa-mat', nameEn: 'Sofa Mat', nameBn: 'সোফার ম্যাট', label: 'সোফার ম্যাট (Sofa Mat)' },
  { id: 'mattress', slug: 'mattress', nameEn: 'Mattress', nameBn: 'ম্যাট্রেস', label: 'ম্যাট্রেস (Mattress)' },
  { id: 'foam', slug: 'foam', nameEn: 'Foam', nameBn: 'ফোম', label: 'ফোম (Foam)' },
  { id: 'pillow', slug: 'pillow', nameEn: 'Pillow', nameBn: 'বালিশ', label: 'বালিশ (Pillow)' },
  { id: 'pillow_cover', slug: 'pillow-cover', nameEn: 'Pillow Cover', nameBn: 'বালিশের কাভার', label: 'বালিশের কাভার (Pillow Cover)' },
  { id: 'mattress_cover', slug: 'mattress-cover', nameEn: 'Mattress Cover', nameBn: 'ম্যাট্রেসের কাভার', label: 'ম্যাট্রেসের কাভার (Mattress Cover)' },
  { id: 'foam_cover', slug: 'foam-cover', nameEn: 'Foam Cover', nameBn: 'ফোমের কাভার', label: 'ফোমের কাভার (Foam Cover)' },
] as const;

export type CategoryId = (typeof CATEGORIES)[number]['id'];

export const USER_ROLES = ['owner', 'salesperson', 'inventory_staff', 'customer'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const STAFF_ROLES: UserRole[] = ['owner', 'salesperson', 'inventory_staff'];

export const PRODUCT_STATUSES = ['draft', 'active', 'archived'] as const;
export type ProductStatus = (typeof PRODUCT_STATUSES)[number];

export const ORDER_STATUSES = [
  'pending',
  'accepted',
  'packed',
  'shipped',
  'delivered',
  'cancelled',
  'returned',
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const ORDER_STATUS_LABELS: Record<OrderStatus, { bn: string; en: string }> = {
  pending: { bn: 'অপেক্ষমান', en: 'Pending' },
  accepted: { bn: 'গৃহীত', en: 'Accepted' },
  packed: { bn: 'প্যাক করা হয়েছে', en: 'Packed' },
  shipped: { bn: 'পাঠানো হয়েছে', en: 'Shipped' },
  delivered: { bn: 'ডেলিভারি সম্পন্ন', en: 'Delivered' },
  cancelled: { bn: 'বাতিল', en: 'Cancelled' },
  returned: { bn: 'রিটার্ন', en: 'Returned' },
};

export const PAYMENT_STATUSES = [
  'unpaid',
  'awaiting_verification',
  'partially_paid',
  'paid',
  'rejected',
  'refunded',
] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, { bn: string; en: string }> = {
  unpaid: { bn: 'বাকি / অপরিশোধিত', en: 'Unpaid' },
  awaiting_verification: { bn: 'যাচাইয়ের অপেক্ষায়', en: 'Awaiting Verification' },
  partially_paid: { bn: 'আংশিক পরিশোধিত', en: 'Partially Paid' },
  paid: { bn: 'পরিশোধিত', en: 'Paid' },
  rejected: { bn: 'বাতিলকৃত পেমেন্ট', en: 'Rejected' },
  refunded: { bn: 'ফেরতকৃত', en: 'Refunded' },
};

export const PAYMENT_METHODS = ['cod', 'bkash', 'nagad', 'cash', 'bank', 'credit'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const ONLINE_PAYMENT_METHODS = ['cod', 'bkash', 'nagad'] as const;
export type OnlinePaymentMethod = (typeof ONLINE_PAYMENT_METHODS)[number];

export const MONEY_ACCOUNTS = ['cash', 'bkash', 'nagad', 'bank'] as const;
export type MoneyAccountType = (typeof MONEY_ACCOUNTS)[number];

export const STOCK_MOVEMENT_TYPES = [
  'purchase',
  'sale',
  'return',
  'damage',
  'adjustment',
  'cancellation_reversal',
] as const;
export type StockMovementType = (typeof STOCK_MOVEMENT_TYPES)[number];

export const DEFAULT_DELIVERY_AREAS = [
  { id: 'feni-town', nameBn: 'ফেনী শহর', nameEn: 'Feni Town', fee: 60, enabled: true },
  { id: 'feni-upazila', nameBn: 'ফেনী সদর ও উপজেলা', nameEn: 'Feni Upazila', fee: 120, enabled: true },
  { id: 'chattogram-highway', nameBn: 'চট্টগ্রাম / কুমিল্লা হাইওয়ে', nameEn: 'Chattogram / Cumilla', fee: 200, enabled: true },
  { id: 'outside-feni', nameBn: 'সারা বাংলাদেশ (কুরিয়ার)', nameEn: 'All Bangladesh (Courier)', fee: 250, enabled: true },
  { id: 'shop-pickup', nameBn: 'দোকান থেকে সংগ্রহ (হক প্লাজা)', nameEn: 'Shop Pickup (Haque Plaza)', fee: 0, enabled: true },
] as const;
