import type { Product, ProductVariant, ShopSettings } from '@feni/shared';
import { getDb } from '../db/connection.js';

export function getShopSettings(): ShopSettings {
  const db = getDb();
  const row = db.prepare('SELECT * FROM shop_settings WHERE id = 1').get() as any;
  if (!row) {
    throw new Error('Shop settings not initialized');
  }
  return {
    shopNameBn: row.shop_name_bn,
    shopNameEn: row.shop_name_en,
    addressBn: row.address_bn,
    addressEn: row.address_en,
    phone: row.phone,
    whatsappNumber: row.whatsapp_number,
    paymentNumber: row.payment_number,
    paymentAccountType: row.payment_account_type,
    enabledPaymentMethods: JSON.parse(row.enabled_payment_methods),
    deliveryAreas: JSON.parse(row.delivery_areas),
    maxSalespersonDiscountPercent: Number(row.max_salesperson_discount_percent),
  };
}

export function mapVariantRow(row: any, includeStaffFields: boolean): ProductVariant {
  const variant: ProductVariant = {
    id: row.id,
    productId: row.product_id,
    sku: row.sku,
    size: row.size,
    qualityGrade: row.quality_grade,
    materialOrColor: row.material_or_color,
    sellingPrice: Number(row.selling_price),
    offerPrice: row.offer_price !== null && row.offer_price !== undefined ? Number(row.offer_price) : null,
    stockQty: Number(row.stock_qty),
    lowStockThreshold: Number(row.low_stock_threshold),
    isActive: Boolean(row.is_active),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
  if (includeStaffFields) {
    variant.purchaseCost = Number(row.purchase_cost);
  }
  return variant;
}

export function listProducts(params: {
  includeStaffFields: boolean;
  includeNonActiveProducts: boolean;
  q?: string;
  category?: string;
  size?: string;
  grade?: string;
  minPrice?: number;
  maxPrice?: number;
  inStock?: boolean;
  featured?: boolean;
  status?: string;
  sort?: string;
}): Product[] {
  const db = getDb();
  const conditions: string[] = [];
  const args: any[] = [];

  if (!params.includeNonActiveProducts) {
    conditions.push("p.status = 'active'");
  } else if (params.status && params.status !== 'all') {
    conditions.push('p.status = ?');
    args.push(params.status);
  }

  if (params.category && params.category !== 'all') {
    conditions.push('p.category_id = ?');
    args.push(params.category);
  }

  if (params.featured) {
    conditions.push('p.featured = 1');
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const productRows = db
    .prepare(`SELECT * FROM products p ${whereClause} ORDER BY p.featured DESC, p.created_at DESC`)
    .all(...args) as any[];

  const variantRows = db
    .prepare('SELECT * FROM product_variants ORDER BY selling_price ASC')
    .all() as any[];

  const variantsByProduct = new Map<string, ProductVariant[]>();
  for (const vr of variantRows) {
    if (!params.includeNonActiveProducts && !vr.is_active) continue;
    const mapped = mapVariantRow(vr, params.includeStaffFields);
    const list = variantsByProduct.get(vr.product_id) ?? [];
    list.push(mapped);
    variantsByProduct.set(vr.product_id, list);
  }

  let products: Product[] = productRows.map((row) => ({
    id: row.id,
    categoryId: row.category_id,
    slug: row.slug,
    nameBn: row.name_bn,
    nameEn: row.name_en,
    descriptionBn: row.description_bn,
    descriptionEn: row.description_en,
    images: JSON.parse(row.images || '[]'),
    status: row.status,
    featured: Boolean(row.featured),
    variants: variantsByProduct.get(row.id) ?? [],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));

  if (params.q) {
    const query = params.q.trim().toLowerCase();
    products = products.filter(
      (p) =>
        p.nameBn.toLowerCase().includes(query) ||
        p.nameEn.toLowerCase().includes(query) ||
        p.descriptionBn.toLowerCase().includes(query) ||
        p.variants.some((v) => v.sku.toLowerCase().includes(query) || v.size.toLowerCase().includes(query)),
    );
  }

  if (params.size) {
    const s = params.size.toLowerCase();
    products = products.filter((p) => p.variants.some((v) => v.size.toLowerCase().includes(s)));
  }

  if (params.grade) {
    const g = params.grade.toLowerCase();
    products = products.filter((p) => p.variants.some((v) => v.qualityGrade.toLowerCase() === g));
  }

  if (params.inStock) {
    products = products.filter((p) => p.variants.some((v) => v.stockQty > 0));
  }

  if (params.minPrice !== undefined || params.maxPrice !== undefined) {
    products = products.filter((p) =>
      p.variants.some((v) => {
        const eff = v.offerPrice ?? v.sellingPrice;
        if (params.minPrice !== undefined && eff < params.minPrice) return false;
        if (params.maxPrice !== undefined && eff > params.maxPrice) return false;
        return true;
      }),
    );
  }

  if (params.sort === 'price_asc') {
    products.sort((a, b) => {
      const pa = Math.min(...a.variants.map((v) => v.offerPrice ?? v.sellingPrice));
      const pb = Math.min(...b.variants.map((v) => v.offerPrice ?? v.sellingPrice));
      return pa - pb;
    });
  } else if (params.sort === 'price_desc') {
    products.sort((a, b) => {
      const pa = Math.min(...a.variants.map((v) => v.offerPrice ?? v.sellingPrice));
      const pb = Math.min(...b.variants.map((v) => v.offerPrice ?? v.sellingPrice));
      return pb - pa;
    });
  }

  return products;
}

export function getProductBySlugOrId(slugOrId: string, includeStaffFields: boolean, includeNonActive: boolean): Product | null {
  const db = getDb();
  const row = db
    .prepare('SELECT * FROM products WHERE slug = ? OR id = ?')
    .get(slugOrId, slugOrId) as any;
  if (!row) return null;
  if (!includeNonActive && row.status !== 'active') return null;

  const variantRows = db
    .prepare('SELECT * FROM product_variants WHERE product_id = ? ORDER BY selling_price ASC')
    .all(row.id) as any[];

  return {
    id: row.id,
    categoryId: row.category_id,
    slug: row.slug,
    nameBn: row.name_bn,
    nameEn: row.name_en,
    descriptionBn: row.description_bn,
    descriptionEn: row.description_en,
    images: JSON.parse(row.images || '[]'),
    status: row.status,
    featured: Boolean(row.featured),
    variants: variantRows
      .filter((v) => includeNonActive || v.is_active)
      .map((v) => mapVariantRow(v, includeStaffFields)),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
