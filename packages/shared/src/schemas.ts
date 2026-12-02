import { z } from 'zod';
import {
  CATEGORIES,
  MONEY_ACCOUNTS,
  ONLINE_PAYMENT_METHODS,
  ORDER_STATUSES,
  PAYMENT_METHODS,
  PRODUCT_STATUSES,
} from './constants.js';

export const bdPhoneSchema = z
  .string()
  .trim()
  .regex(/^01[3-9]\d{8}$/, 'সঠিক বাংলাদেশি মোবাইল নম্বর দিন (যেমন: 01617500196)');

export const categoryIdSchema = z.enum(
  CATEGORIES.map((c) => c.id) as [string, ...string[]],
);

export const productStatusSchema = z.enum(PRODUCT_STATUSES);

export const variantInputSchema = z.object({
  id: z.string().optional(),
  sku: z.string().trim().min(2).max(60),
  size: z.string().trim().min(1).max(80),
  qualityGrade: z.string().trim().min(1).max(80),
  materialOrColor: z.string().trim().max(80).optional().nullable(),
  purchaseCost: z.number().min(0),
  sellingPrice: z.number().positive(),
  offerPrice: z.number().positive().optional().nullable(),
  stockQty: z.number().int().min(0),
  lowStockThreshold: z.number().int().min(0).default(3),
  isActive: z.boolean().default(true),
});

export const productInputSchema = z.object({
  categoryId: categoryIdSchema,
  slug: z.string().trim().min(2).max(120).optional(),
  nameBn: z.string().trim().min(2).max(160),
  nameEn: z.string().trim().min(2).max(160),
  descriptionBn: z.string().trim().default(''),
  descriptionEn: z.string().trim().default(''),
  images: z.array(z.string().trim().min(1)).default([]),
  status: productStatusSchema.default('active'),
  featured: z.boolean().default(false),
  variants: z.array(variantInputSchema).min(1, 'কমপক্ষে একটি ভ্যারিয়েন্ট/SKU যোগ করুন'),
});

export const checkoutItemSchema = z.object({
  variantId: z.string().min(1),
  qty: z.number().int().min(1).max(100),
});

export const checkoutSchema = z
  .object({
    clientRequestId: z.string().trim().min(8).max(120),
    customerName: z.string().trim().min(2, 'নাম লিখুন').max(120),
    customerPhone: bdPhoneSchema,
    deliveryAreaId: z.string().trim().min(1, 'ডেলিভারি এলাকা নির্বাচন করুন'),
    deliveryAddress: z.string().trim().min(5, 'বিস্তারিত ঠিকানা লিখুন').max(400),
    deliveryNotes: z.string().trim().max(400).optional().nullable(),
    paymentMethod: z.enum(ONLINE_PAYMENT_METHODS),
    senderNumber: z.string().trim().optional().nullable(),
    transactionId: z.string().trim().optional().nullable(),
    items: z.array(checkoutItemSchema).min(1, 'কার্টে অন্তত একটি পণ্য থাকতে হবে'),
  })
  .superRefine((data, ctx) => {
    if (data.paymentMethod === 'bkash' || data.paymentMethod === 'nagad') {
      if (!data.senderNumber || !/^01[3-9]\d{8}$/.test(data.senderNumber.trim())) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['senderNumber'],
          message: 'প্রেরকের সঠিক ১১ সংখ্যার মোবাইল নম্বর দিন',
        });
      }
      if (!data.transactionId || data.transactionId.trim().length < 5) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['transactionId'],
          message: 'সঠিক ট্রানজেকশন আইডি (Transaction ID) লিখুন',
        });
      }
    }
  });

export const orderStatusUpdateSchema = z.object({
  status: z.enum(ORDER_STATUSES),
  note: z.string().trim().max(400).optional(),
});

export const paymentVerifySchema = z.object({
  action: z.enum(['verify', 'reject']),
  reason: z.string().trim().max(300).optional(),
  accountType: z.enum(MONEY_ACCOUNTS).optional(),
});

export const customerOrderRequestSchema = z.object({
  requestType: z.enum(['cancel', 'return']),
  reason: z.string().trim().min(4, 'কারণ উল্লেখ করুন').max(500),
  trackingToken: z.string().optional(),
});

export const resolveOrderRequestSchema = z.object({
  decision: z.enum(['approved', 'rejected']),
  staffNote: z.string().trim().max(400).optional(),
  restockQty: z.number().int().min(0).optional(),
  refundAmount: z.number().min(0).optional(),
  refundAccount: z.enum(MONEY_ACCOUNTS).optional(),
});

export const posSaleSchema = z
  .object({
    clientRequestId: z.string().trim().min(8).max(120),
    customerName: z.string().trim().max(120).optional().nullable(),
    customerPhone: z.string().trim().optional().nullable(),
    discount: z.number().min(0).default(0),
    paymentMethod: z.enum(PAYMENT_METHODS),
    paidAmount: z.number().min(0),
    note: z.string().trim().max(400).optional().nullable(),
    items: z
      .array(
        z.object({
          variantId: z.string().min(1),
          qty: z.number().int().min(1).max(500),
          unitPriceOverride: z.number().positive().optional(),
        }),
      )
      .min(1, 'অন্তত একটি আইটেম যোগ করুন'),
  })
  .superRefine((data, ctx) => {
    if (data.customerPhone && data.customerPhone.trim().length > 0) {
      if (!/^01[3-9]\d{8}$/.test(data.customerPhone.trim())) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['customerPhone'],
          message: 'সঠিক ১১ সংখ্যার মোবাইল নম্বর দিন',
        });
      }
    }
  });

export const purchaseSchema = z.object({
  supplierName: z.string().trim().min(2, 'সরবরাহকারীর নাম দিন').max(140),
  supplierPhone: z.string().trim().max(20).optional().nullable(),
  purchaseRef: z.string().trim().min(2).max(80),
  purchaseDate: z.string().trim().min(10),
  paidAmount: z.number().min(0),
  paymentAccount: z.enum(MONEY_ACCOUNTS).default('cash'),
  note: z.string().trim().max(400).optional().nullable(),
  items: z
    .array(
      z.object({
        variantId: z.string().min(1),
        qty: z.number().int().min(1),
        unitCost: z.number().min(0),
      }),
    )
    .min(1),
});

export const stockAdjustmentSchema = z.object({
  variantId: z.string().min(1),
  movementType: z.enum(['adjustment', 'damage']),
  qtyChange: z.number().int().refine((v) => v !== 0, 'পরিমাণ ০ হতে পারবে না'),
  reason: z.string().trim().min(3, 'কারণ উল্লেখ করা বাধ্যতামূলক').max(300),
});

export const manualLedgerSchema = z.object({
  ledgerType: z.enum(['receivable', 'payable']),
  partyName: z.string().trim().min(2).max(140),
  partyPhone: z.string().trim().max(20).optional().nullable(),
  sourceType: z.enum(['manual_opening', 'manual_due']).default('manual_due'),
  amount: z.number().positive(),
  entryDate: z.string().trim().min(10),
  note: z.string().trim().max(400).optional().nullable(),
});

export const ledgerSettleSchema = z.object({
  amount: z.number().positive('জমা বা পরিশোধের পরিমাণ ০ এর বেশি হতে হবে'),
  paymentMethod: z.enum(['cash', 'bkash', 'nagad', 'bank']),
  accountType: z.enum(MONEY_ACCOUNTS),
  reference: z.string().trim().max(120).optional().nullable(),
  note: z.string().trim().max(300).optional().nullable(),
  settlementDate: z.string().trim().min(10),
});

export const moneyTxSchema = z.object({
  txType: z.enum(['income', 'expense', 'transfer', 'refund']),
  accountType: z.enum(MONEY_ACCOUNTS),
  toAccountType: z.enum(MONEY_ACCOUNTS).optional().nullable(),
  amount: z.number().positive(),
  category: z.string().trim().min(2).max(100),
  description: z.string().trim().min(2).max(300),
  txDate: z.string().trim().min(10),
});

export const dailyCashSchema = z.object({
  action: z.enum(['open', 'close']),
  sessionDate: z.string().trim().min(10),
  amount: z.number().min(0),
  note: z.string().trim().max(300).optional().nullable(),
});

export const shopSettingsSchema = z.object({
  paymentNumber: bdPhoneSchema,
  paymentAccountType: z.string().trim().min(2).max(40),
  enabledPaymentMethods: z.array(z.enum(ONLINE_PAYMENT_METHODS)).min(1),
  deliveryAreas: z
    .array(
      z.object({
        id: z.string().trim().min(1),
        nameBn: z.string().trim().min(1),
        nameEn: z.string().trim().min(1),
        fee: z.number().min(0),
        enabled: z.boolean(),
      }),
    )
    .min(1),
  maxSalespersonDiscountPercent: z.number().min(0).max(100),
});
