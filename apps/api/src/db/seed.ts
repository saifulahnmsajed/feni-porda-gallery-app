import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import { DEFAULT_DELIVERY_AREAS, BUSINESS_INFO, getDhakaDateString, TURKI_SOFA_COVERS } from '@feni/shared';
import { getDb, withTransaction } from './connection.js';
import { runMigrations } from './schema.js';

function hashPassword(pwd: string): string {
  return bcrypt.hashSync(pwd, 10);
}

export function seedDemoData(force = false): { seeded: boolean } {
  runMigrations();
  const db = getDb();

  const existingProducts = db.prepare('SELECT COUNT(*) as cnt FROM products').get() as { cnt: number };
  if (existingProducts.cnt > 0 && !force) {
    return { seeded: false };
  }

  return withTransaction(() => {
    if (force) {
      db.exec(`
        DELETE FROM staff_activity_logs;
        DELETE FROM daily_cash_sessions;
        DELETE FROM money_transactions;
        DELETE FROM ledger_settlements;
        DELETE FROM ledger_entries;
        DELETE FROM stock_movements;
        DELETE FROM purchase_items;
        DELETE FROM purchases;
        DELETE FROM pos_sale_items;
        DELETE FROM pos_sales;
        DELETE FROM order_requests;
        DELETE FROM payment_submissions;
        DELETE FROM order_status_history;
        DELETE FROM order_items;
        DELETE FROM online_orders;
        DELETE FROM product_variants;
        DELETE FROM products;
        DELETE FROM saved_addresses;
        DELETE FROM users;
        DELETE FROM money_accounts;
        DELETE FROM shop_settings;
      `);
    }

    const now = new Date().toISOString();
    const todayDhaka = getDhakaDateString();

    // 1. Shop Settings
    db.prepare(`
      INSERT OR REPLACE INTO shop_settings (
        id, shop_name_bn, shop_name_en, address_bn, address_en,
        phone, whatsapp_number, payment_number, payment_account_type,
        enabled_payment_methods, delivery_areas, max_salesperson_discount_percent, updated_at
      ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      BUSINESS_INFO.nameBn,
      BUSINESS_INFO.nameEn,
      BUSINESS_INFO.addressBn,
      BUSINESS_INFO.addressEn,
      BUSINESS_INFO.phone,
      BUSINESS_INFO.phone,
      BUSINESS_INFO.demoPaymentNumber,
      'Merchant',
      JSON.stringify(['cod', 'bkash', 'nagad']),
      JSON.stringify(DEFAULT_DELIVERY_AREAS),
      15,
      now,
    );

    // 2. Money Accounts
    const accounts = [
      ['cash', 'নগদ ক্যাশ (Cash)', 'Cash Counter', 45000],
      ['bkash', 'বিকাশ (bKash)', 'bKash 01617500196', 18500],
      ['nagad', 'নগদ (Nagad)', 'Nagad 01617500196', 9200],
      ['bank', 'ব্যাংক হিসাব (Bank)', 'Islami Bank Feni', 120000],
    ];
    for (const [type, labelBn, labelEn, balance] of accounts) {
      db.prepare(`
        INSERT OR REPLACE INTO money_accounts (account_type, label_bn, label_en, balance, updated_at)
        VALUES (?, ?, ?, ?, ?)
      `).run(type, labelBn, labelEn, balance, now);
    }

    // 3. Users (Owner, Salesperson, Inventory Staff, Demo Customer)
    const ownerId = 'usr-owner-1';
    const salesId = 'usr-sales-1';
    const invId = 'usr-inv-1';
    const custId = 'usr-cust-1';

    const users = [
      [ownerId, 'আব্দুল করিম (মালিক)', '01617500196', 'owner@feniporda.com', hashPassword('DemoOwner!2026'), '1234', 'owner'],
      [salesId, 'মোঃ রাশেদ (বিক্রয়কর্মী)', '01811223344', 'sales@feniporda.com', hashPassword('DemoSales!2026'), '2345', 'salesperson'],
      [invId, 'জাহিদ হাসান (স্টক ম্যানেজার)', '01911223344', 'inventory@feniporda.com', hashPassword('DemoStock!2026'), '3456', 'inventory_staff'],
      [custId, 'ফারহানা আক্তার', '01711223344', 'customer@feniporda.com', hashPassword('DemoCust!2026'), null, 'customer'],
    ];

    for (const [id, name, phone, email, pwdHash, pin, role] of users) {
      db.prepare(`
        INSERT OR IGNORE INTO users (id, name, phone, email, password_hash, pin_code, role, is_active, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
      `).run(id, name, phone, email, pwdHash, pin, role, now, now);
    }

    db.prepare(`
      INSERT OR IGNORE INTO saved_addresses (id, user_id, label, recipient_name, phone, area_id, address_line, is_default, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)
    `).run('addr-1', custId, 'বাসা (Home)', 'ফারহানা আক্তার', '01711223344', 'feni-town', 'মাস্টার পাড়া, রোড ০৩, বাসা ১৪, ফেনী', now);

    // 4. Demo Products (9 products covering all 7 categories + Orthopedic Mattress 6/7 Premium)
    const productsData = [
      {
        id: 'prod-ortho-mattress',
        categoryId: 'mattress',
        slug: 'orthopedic-mattress-6-7-premium',
        nameBn: 'অর্থোপেডিক ম্যাট্রেস ৬/৭ প্রিমিয়াম',
        nameEn: 'Orthopedic Mattress 6/7 Premium',
        descriptionBn: 'কোমর ও মেরুদণ্ডের আরামের জন্য হাই-ডেনসিটি রিবন্ডেড ফোম ও সফট কুইল্টেড জ্যাকার্ড কাপড়ে তৈরি প্রিমিয়াম অর্থোপেডিক ম্যাট্রেস।',
        descriptionEn: 'High-density rebonded core orthopedic mattress with breathable quilted jacquard fabric for optimal spinal support.',
        images: ['/images/products/orthopedic-mattress.svg'],
        featured: 1,
        variants: [
          { id: 'var-ortho-67-prem', sku: 'FPG-MAT-67-PRM', size: '6x7 ft (৬/৭ ফিট)', qualityGrade: 'Premium', materialOrColor: 'Jacquard Cream', purchaseCost: 9500, sellingPrice: 13500, offerPrice: 12500, stockQty: 12, lowStockThreshold: 3 },
          { id: 'var-ortho-57-prem', sku: 'FPG-MAT-57-PRM', size: '5x7 ft (৫/৭ ফিট)', qualityGrade: 'Premium', materialOrColor: 'Jacquard Cream', purchaseCost: 8200, sellingPrice: 11800, offerPrice: 10900, stockQty: 8, lowStockThreshold: 3 },
        ],
      },
      {
        id: 'prod-pocket-spring',
        categoryId: 'mattress',
        slug: 'royal-pocket-spring-mattress',
        nameBn: 'রয়্যাল পকেট স্প্রিং ম্যাট্রেস',
        nameEn: 'Royal Pocket Spring Mattress',
        descriptionBn: 'ইউরোপীয় স্টাইলের ইন্ডিভিজুয়াল পকেট স্প্রিং ও মেমোরি ফোম লেয়ার যুক্ত হোটেল-গ্রেড ম্যাট্রেস।',
        descriptionEn: 'Luxury hotel-grade pocket spring mattress with zero partner disturbance and plush memory foam top.',
        images: ['/images/products/spring-mattress.svg'],
        featured: 1,
        variants: [
          { id: 'var-spr-67-lux', sku: 'FPG-SPR-67-LUX', size: '6x7 ft (৬/৭ ফিট)', qualityGrade: 'Luxury', materialOrColor: 'Euro Top White', purchaseCost: 14500, sellingPrice: 19500, offerPrice: null, stockQty: 5, lowStockThreshold: 2 },
        ],
      },
      {
        id: 'prod-soft-pe-mattress',
        categoryId: 'mattress',
        slug: 'soft-pe-foam-mattress-6-7',
        nameBn: 'সফট পিই ফোম ম্যাট্রেস (লাইটওয়েট ও অ্যান্টি-অ্যালার্জিক)',
        nameEn: 'Soft PE Foam Mattress — Lightweight, Comfortable, Anti-Allergic & Dust Resistant',
        descriptionBn: 'হালকা, নরম ও আরামদায়ক পিই (PE) ফোম ম্যাট্রেস। অ্যান্টি-অ্যালার্জিক ও ধুলাবালি প্রতিরোধী কুইল্টেড ডিজাইন — ৬×৭ ফিট ডাবল বেডের জন্য উপযোগী।',
        descriptionEn: 'Lightweight, comfortable PE Foam Mattress with anti-allergic and dust-resistant quilted finish (6×7 feet).',
        images: ['/images/products/soft-pe-foam-mattress.jpg'],
        featured: 1,
        variants: [
          { id: 'var-soft-pe-67', sku: 'FPG-MAT-PE-67', size: '6×7 feet (৬×৭ ফিট)', qualityGrade: 'Standard', materialOrColor: 'Maroon Red Quilted', purchaseCost: 4500, sellingPrice: 5850, offerPrice: null, stockQty: 12, lowStockThreshold: 3 },
        ],
      },
      {
        id: 'prod-soft-pe-mattress-57',
        categoryId: 'mattress',
        slug: 'soft-pe-foam-mattress-5-7',
        nameBn: 'সফট পিই ফোম ম্যাট্রেস ৫×৭ ফিট (লাইটওয়েট ও অ্যান্টি-অ্যালার্জিক)',
        nameEn: 'Soft PE Foam Mattress 5×7 ft — Lightweight, Comfortable, Anti-Allergic & Dust Resistant',
        descriptionBn: 'হালকা, নরম ও আরামদায়ক পিই (PE) ফোম ম্যাট্রেস। অ্যান্টি-অ্যালার্জিক ও ধুলাবালি প্রতিরোধী কুইল্টেড ডিজাইন — ৫×৭ ফিট সেমি-ডাবল বেডের জন্য উপযোগী।',
        descriptionEn: 'Lightweight, comfortable PE Foam Mattress with anti-allergic and dust-resistant quilted finish (5×7 feet).',
        images: ['/images/products/soft-pe-foam-mattress-5-7.jpg'],
        featured: 1,
        variants: [
          { id: 'var-soft-pe-57', sku: 'FPG-MAT-PE-57', size: '5×7 feet (৫×৭ ফিট)', qualityGrade: 'Standard', materialOrColor: 'Maroon & Royal Blue Corner', purchaseCost: 3750, sellingPrice: 4875, offerPrice: null, stockQty: 14, lowStockThreshold: 3 },
        ],
      },
      {
        id: 'prod-rebonded-foam',
        categoryId: 'foam',
        slug: 'super-hard-rebonded-foam',
        nameBn: 'সুপার হার্ড রিবন্ডেড ফোম (৪ ইঞ্চি)',
        nameEn: 'Super Hard Rebonded Foam 4 Inch',
        descriptionBn: 'টেকসই এবং বসে না যাওয়া ১০০ ডেনসিটির রিবন্ডেড ফোম। দীর্ঘদিন ব্যবহারেও আকৃতি ঠিক থাকে।',
        descriptionEn: 'Durable 100-density rebonded foam sheet engineered against sagging for long-term support.',
        images: ['/images/products/rebonded-foam.svg'],
        featured: 1,
        variants: [
          { id: 'var-rfm-67-std', sku: 'FPG-FM-67-RBD', size: '6x7 ft × 4"', qualityGrade: 'Standard', materialOrColor: 'Mixed Rebonded', purchaseCost: 5200, sellingPrice: 7200, offerPrice: 6800, stockQty: 14, lowStockThreshold: 4 },
          { id: 'var-rfm-57-std', sku: 'FPG-FM-57-RBD', size: '5x7 ft × 4"', qualityGrade: 'Standard', materialOrColor: 'Mixed Rebonded', purchaseCost: 4400, sellingPrice: 6200, offerPrice: null, stockQty: 9, lowStockThreshold: 3 },
        ],
      },
      {
        id: 'prod-soft-foam',
        categoryId: 'foam',
        slug: 'comfy-soft-pu-foam',
        nameBn: 'কম্ফি সফট পিইউ ফোম (৫ ইঞ্চি)',
        nameEn: 'Comfy Soft PU Foam 5 Inch',
        descriptionBn: 'নরম ও আরামদায়ক ৩২ ডেনসিটি সফট পিইউ ফোম, প্রতিদিনের ঘুম ও গেস্ট রুমের জন্য আদর্শ।',
        descriptionEn: 'Plush 32-density PU soft foam offering cozy cushioning for everyday bedrooms.',
        images: ['/images/products/soft-foam.svg'],
        featured: 0,
        variants: [
          { id: 'var-sfm-67-std', sku: 'FPG-FM-67-SFT', size: '6x7 ft × 5"', qualityGrade: 'Premium', materialOrColor: 'Teal Core PU', purchaseCost: 4800, sellingPrice: 6800, offerPrice: null, stockQty: 6, lowStockThreshold: 2 },
        ],
      },
      {
        id: 'prod-swan-super-foam',
        categoryId: 'foam',
        slug: 'swan-super-foam',
        nameBn: 'সোয়ান সুপার ফোম (Swan Super Foam)',
        nameEn: 'Swan Super Foam',
        descriptionBn: 'অফিসিয়াল সোয়ান (Swan) টপ গ্রেড হাই-ডেনসিটি সুপার ফোম। কোমর ও পিঠের সাপোর্টের জন্য দীর্ঘস্থায়ী, নন-অ্যালার্জিক এবং আরামদায়ক সোফা ও বেড ফোম।',
        descriptionEn: 'Official Swan Super top-grade high-density foam engineered for firm back support, accurate measurements, non-allergic comfort, and long-lasting durability.',
        images: ['/images/products/swan-super-foam.jpg'],
        featured: 1,
        variants: [
          { id: 'var-swan-set-10', sku: 'FPG-SWAN-SUP-SET', size: '1 Set (5 Back + 5 Seat)', qualityGrade: 'Top Grade', materialOrColor: 'Charcoal Black High-Density', purchaseCost: 6900, sellingPrice: 8633, offerPrice: null, stockQty: 12, lowStockThreshold: 3 },
          { id: 'var-swan-67-4', sku: 'FPG-SWAN-SUP-67', size: '6x7 ft × 4"', qualityGrade: 'Top Grade', materialOrColor: 'Charcoal Black High-Density', purchaseCost: 6100, sellingPrice: 7800, offerPrice: 7400, stockQty: 8, lowStockThreshold: 2 },
          { id: 'var-swan-57-4', sku: 'FPG-SWAN-SUP-57', size: '5x7 ft × 4"', qualityGrade: 'Top Grade', materialOrColor: 'Charcoal Black High-Density', purchaseCost: 5300, sellingPrice: 6800, offerPrice: null, stockQty: 10, lowStockThreshold: 2 },
        ],
      },
      {
        id: 'prod-swan-comfort-foam',
        categoryId: 'foam',
        slug: 'swan-comfort-foam',
        nameBn: 'সোয়ান কম্ফোর্ট ফোম (Swan Comfort Foam)',
        nameEn: 'Swan Comfort Foam',
        descriptionBn: 'অফিসিয়াল সোয়ান (Swan) মিডিয়াম গ্রেড কম্ফোর্ট ফোম। নরম ও আরামদায়ক সাপোর্টের জন্য টেকসই, নন-অ্যালার্জিক এবং দীর্ঘস্থায়ী সোফা ও বেড ফোম।',
        descriptionEn: 'Official Swan Comfort medium-grade foam delivering balanced softness, high-density support, accurate measurements, non-allergic comfort, and lasting durability.',
        images: ['/images/products/swan-comfort-foam.jpg'],
        featured: 1,
        variants: [
          { id: 'var-swan-cmf-set', sku: 'FPG-SWAN-CMF-SET', size: '1 Set (5 Back + 5 Seat)', qualityGrade: 'Medium Grade', materialOrColor: 'Rose Pink Medium-Density', purchaseCost: 5600, sellingPrice: 6979, offerPrice: null, stockQty: 14, lowStockThreshold: 3 },
          { id: 'var-swan-cmf-67', sku: 'FPG-SWAN-CMF-67', size: '6x7 ft × 4"', qualityGrade: 'Medium Grade', materialOrColor: 'Rose Pink Medium-Density', purchaseCost: 5000, sellingPrice: 6400, offerPrice: null, stockQty: 9, lowStockThreshold: 2 },
        ],
      },
      {
        id: 'prod-swan-standard-foam',
        categoryId: 'foam',
        slug: 'swan-standard-foam',
        nameBn: 'সোয়ান স্ট্যান্ডার্ড ফোম (Swan Standard Foam)',
        nameEn: 'Swan Standard Foam',
        descriptionBn: 'অফিসিয়াল সোয়ান (Swan) স্ট্যান্ডার্ড গ্রেড ফোম। প্রতিদিনের সোফা ও বেড ব্যবহারের জন্য সাশ্রয়ী, টেকসই ও আরামদায়ক ফোম।',
        descriptionEn: 'Official Swan Standard grade foam crafted for reliable everyday sofa and bedding support with durable density and non-allergic finish.',
        images: ['/images/products/swan-standard-foam.jpg'],
        featured: 1,
        variants: [
          { id: 'var-swan-std-set', sku: 'FPG-SWAN-STD-SET', size: '1 Set (5 Back + 5 Seat)', qualityGrade: 'Standard Grade', materialOrColor: 'Emerald Green Standard', purchaseCost: 4800, sellingPrice: 6003, offerPrice: null, stockQty: 16, lowStockThreshold: 4 },
          { id: 'var-swan-std-67', sku: 'FPG-SWAN-STD-67', size: '6x7 ft × 4"', qualityGrade: 'Standard Grade', materialOrColor: 'Emerald Green Standard', purchaseCost: 4300, sellingPrice: 5500, offerPrice: null, stockQty: 10, lowStockThreshold: 3 },
        ],
      },
      {
        id: 'prod-swan-exclusive-foam',
        categoryId: 'foam',
        slug: 'swan-exclusive-foam',
        nameBn: 'সোয়ান এক্সক্লুসিভ ফোম (Swan Exclusive Foam)',
        nameEn: 'Swan Exclusive Foam',
        descriptionBn: 'অফিসিয়াল সোয়ান (Swan) প্রিমিয়াম এক্সক্লুসিভ গ্রেড হাই-ডেনসিটি ফোম। সর্বোচ্চ টেকসই ক্ষমতা, অর্থোপেডিক সাপোর্ট এবং লাক্সারি সোফা ও ম্যাট্রেস ব্যবহারের জন্য।',
        descriptionEn: 'Official Swan Exclusive flagship high-density foam offering maximum durability, superior back support, and luxury cushioning.',
        images: ['/images/products/swan-exclusive-foam.jpg'],
        featured: 1,
        variants: [
          { id: 'var-swan-exc-set', sku: 'FPG-SWAN-EXC-SET', size: '1 Set (5 Back + 5 Seat)', qualityGrade: 'Exclusive Grade', materialOrColor: 'Burgundy Wine High-Density', purchaseCost: 11200, sellingPrice: 13922, offerPrice: null, stockQty: 8, lowStockThreshold: 2 },
          { id: 'var-swan-exc-67', sku: 'FPG-SWAN-EXC-67', size: '6x7 ft × 5"', qualityGrade: 'Exclusive Grade', materialOrColor: 'Burgundy Wine High-Density', purchaseCost: 10200, sellingPrice: 12800, offerPrice: null, stockQty: 6, lowStockThreshold: 2 },
        ],
      },
      {
        id: 'prod-fiber-pillow',
        categoryId: 'pillow',
        slug: 'hotel-microfiber-pillow',
        nameBn: 'হোটেল গ্রেড মাইক্রোফাইবার বালিশ',
        nameEn: 'Hotel Grade Microfiber Pillow',
        descriptionBn: 'অ্যান্টি-অ্যালার্জিক সিলিকনাইজড মাইক্রোফাইবার ফিলিং সহ নরম ও ফ্লাফি বালিশ।',
        descriptionEn: 'Hypoallergenic siliconized microfiber pillow with breathable cotton shell.',
        images: ['/images/products/fiber-pillow.svg'],
        featured: 1,
        variants: [
          { id: 'var-pil-std-prm', sku: 'FPG-PIL-STD-PRM', size: '18x28 inch (স্ট্যান্ডার্ড)', qualityGrade: 'Premium', materialOrColor: 'Pure White Cotton', purchaseCost: 420, sellingPrice: 750, offerPrice: 650, stockQty: 35, lowStockThreshold: 8 },
          { id: 'var-pil-king-lux', sku: 'FPG-PIL-KNG-LUX', size: '20x30 inch (কিং)', qualityGrade: 'Luxury', materialOrColor: 'Stripe Satin', purchaseCost: 580, sellingPrice: 980, offerPrice: null, stockQty: 18, lowStockThreshold: 5 },
        ],
      },
      {
        id: 'prod-fiber-cushion-14',
        categoryId: 'pillow',
        slug: 'fiber-cushion-balish-14-14',
        nameBn: 'ফাইবার কুশন বালিশ (১৪×১৪ ইঞ্চি)',
        nameEn: 'Fiber Cushion Balish (14×14 inch)',
        descriptionBn: 'নরম ও ফ্লাফি হাই-গ্রেড ফাইবার ফিলিং সহ ১৪×১৪ ইঞ্চি কুশন বালিশ — সোফা, বিছানা ও ড্রয়িং রুমের কুশন কাভারের জন্য উপযোগী।',
        descriptionEn: 'Soft and fluffy 14×14 inch fiber cushion pillow insert for sofa, bed, and living room cushion covers.',
        images: ['/images/products/fiber-cushion-balish.png'],
        featured: 1,
        variants: [
          { id: 'var-fcsh-14-14', sku: 'FPG-CSH-14-14', size: '14×14 inch (১৪×১৪ ইঞ্চি)', qualityGrade: 'Standard', materialOrColor: 'Pure White Fiber', purchaseCost: 85, sellingPrice: 120, offerPrice: null, stockQty: 60, lowStockThreshold: 10 },
        ],
      },
      {
        id: 'prod-fiber-cushion-16',
        categoryId: 'pillow',
        slug: 'fiber-cushion-balish-16-16',
        nameBn: 'ফাইবার কুশন বালিশ (১৬×১৬ ইঞ্চি)',
        nameEn: 'Fiber Cushion Balish (16×16 inch)',
        descriptionBn: 'নরম ও ফ্লাফি হাই-গ্রেড ফাইবার ফিলিং সহ ১৬×১৬ ইঞ্চি কুশন বালিশ — সোফা, বিছানা ও ড্রয়িং রুমের কুশন কাভারের জন্য উপযোগী।',
        descriptionEn: 'Soft and fluffy 16×16 inch fiber cushion pillow insert for sofa, bed, and living room cushion covers.',
        images: ['/images/products/fiber-cushion-balish-16.jpg'],
        featured: 1,
        variants: [
          { id: 'var-fcsh-16-16', sku: 'FPG-CSH-16-16', size: '16×16 inch (১৬×১৬ ইঞ্চি)', qualityGrade: 'Standard', materialOrColor: 'Pure White Fiber', purchaseCost: 115, sellingPrice: 160, offerPrice: null, stockQty: 50, lowStockThreshold: 10 },
        ],
      },
      {
        id: 'prod-fiber-cushion-18',
        categoryId: 'pillow',
        slug: 'fiber-cushion-balish-18-18',
        nameBn: 'ফাইবার কুশন বালিশ (১৮×১৮ ইঞ্চি)',
        nameEn: 'Fiber Cushion Balish (18×18 inch)',
        descriptionBn: 'নরম ও ফ্লাফি হাই-গ্রেড ফাইবার ফিলিং সহ ১৮×১৮ ইঞ্চি বড় কুশন বালিশ — সোফা, ডিভান ও বেডের কুশন কাভারের জন্য উপযোগী।',
        descriptionEn: 'Soft and fluffy 18×18 inch large fiber cushion pillow insert for sofa, divan, and bed cushion covers.',
        images: ['/images/products/fiber-cushion-balish-18.png'],
        featured: 1,
        variants: [
          { id: 'var-fcsh-18-18', sku: 'FPG-CSH-18-18', size: '18×18 inch (১৮×১৮ ইঞ্চি)', qualityGrade: 'Standard', materialOrColor: 'Pure White Fiber', purchaseCost: 145, sellingPrice: 200, offerPrice: null, stockQty: 45, lowStockThreshold: 8 },
        ],
      },
      {
        id: 'prod-mattress-cover',
        categoryId: 'mattress_cover',
        slug: 'waterproof-zipper-mattress-cover',
        nameBn: 'ওয়াটারপ্রুফ জিপার ম্যাট্রেস কাভার',
        nameEn: 'Waterproof Zipper Mattress Cover',
        descriptionBn: 'পানি প্রতিরোধী টিপিইউ লেমিনেটেড জিপার যুক্ত ম্যাট্রেস কাভার, যা ম্যাট্রেসকে দাগ ও ধুলাবালি থেকে সুরক্ষা দেয়।',
        descriptionEn: 'Waterproof zippered mattress protector guarding against spills, dust mites, and stains.',
        images: ['/images/products/mattress-cover.svg'],
        featured: 0,
        variants: [
          { id: 'var-mcov-67-prm', sku: 'FPG-MCOV-67-PRM', size: '6x7 ft × 6"', qualityGrade: 'Premium', materialOrColor: 'Emerald Teal', purchaseCost: 950, sellingPrice: 1450, offerPrice: 1290, stockQty: 16, lowStockThreshold: 4 },
          { id: 'var-mcov-57-std', sku: 'FPG-MCOV-57-STD', size: '5x7 ft × 6"', qualityGrade: 'Standard', materialOrColor: 'Navy Blue', purchaseCost: 820, sellingPrice: 1250, offerPrice: null, stockQty: 11, lowStockThreshold: 4 },
        ],
      },
      {
        id: 'prod-foam-cover',
        categoryId: 'foam_cover',
        slug: 'heavy-cotton-foam-cover',
        nameBn: 'হেভি টুইল কটন ফোমের কাভার',
        nameEn: 'Heavy Twill Cotton Foam Cover',
        descriptionBn: 'মজবুত চেইন ও প্রিমিয়াম টুইল কটন ফ্যাব্রিকের তৈরি ধোয়াযোগ্য ফোম কাভার।',
        descriptionEn: 'Washable heavy twill cotton foam cover with reinforced concealed zipper.',
        images: ['/images/products/foam-cover.svg'],
        featured: 0,
        variants: [
          { id: 'var-fcov-67-std', sku: 'FPG-FCOV-67-STD', size: '6x7 ft × 4"', qualityGrade: 'Standard', materialOrColor: 'Maroon Geometric', purchaseCost: 650, sellingPrice: 990, offerPrice: null, stockQty: 20, lowStockThreshold: 5 },
        ],
      },
      {
        id: 'prod-pillow-cover',
        categoryId: 'pillow_cover',
        slug: 'egyptian-cotton-pillow-cover-pair',
        nameBn: 'সুতি এমব্রয়ডারি বালিশের কাভার (২ পিস)',
        nameEn: 'Cotton Embroidered Pillow Cover (Pair)',
        descriptionBn: '১০০% কম্বড কটন ফেব্রিকে সূক্ষ্ম পাতার এমব্রয়ডারি করা আরামদায়ক বালিশের কাভার (জোড়া)।',
        descriptionEn: 'Soft 100% combed cotton pillow cover pair with subtle botanical trim.',
        images: ['/images/products/pillow-cover.svg'],
        featured: 0,
        variants: [
          { id: 'var-pcov-std-prm', sku: 'FPG-PCOV-STD-PRM', size: '18x28 inch (Pair)', qualityGrade: 'Premium', materialOrColor: 'Sage & Ivory', purchaseCost: 240, sellingPrice: 450, offerPrice: 390, stockQty: 28, lowStockThreshold: 6 },
        ],
      },
      {
        id: 'prod-sofa-cover-turkish',
        categoryId: 'sofa_cover',
        slug: 'turkish-stretch-sofa-cover',
        nameBn: 'তুর্কি স্ট্রেচ সোফার কাভার (৩+১+১ সিট)',
        nameEn: 'Turkish Stretch Sofa Cover (5 Seater)',
        descriptionBn: 'ধোয়াযোগ্য প্রিমিয়াম তুর্কি জ্যাকার্ড স্ট্রেচ সোফার কাভার — আপনার সোফাকে ধুলাবালি ও দাগ থেকে সুরক্ষা দেয়।',
        descriptionEn: 'Washable premium Turkish jacquard stretchable sofa cover set.',
        images: ['/images/products/foam-cover.svg'],
        featured: 1,
        variants: [
          { id: 'var-scov-5s-prm', sku: 'FPG-SCOV-5S-PRM', size: '৫ সিট (৩+১+১ সেট)', qualityGrade: 'Premium', materialOrColor: 'Emerald Teal', purchaseCost: 2200, sellingPrice: 3200, offerPrice: 2850, stockQty: 14, lowStockThreshold: 3 },
          { id: 'var-scov-3s-std', sku: 'FPG-SCOV-3S-STD', size: '৩ সিট (Single Piece)', qualityGrade: 'Standard', materialOrColor: 'Royal Maroon', purchaseCost: 1100, sellingPrice: 1650, offerPrice: 1450, stockQty: 18, lowStockThreshold: 4 },
        ],
      },
      {
        id: 'prod-sofa-cover-lshape',
        categoryId: 'sofa_cover',
        slug: 'quilted-l-shape-sofa-cover',
        nameBn: 'কুইল্টেড L-শেপ সোফার কাভার',
        nameEn: 'Quilted L-Shape Sofa Cover',
        descriptionBn: 'আধুনিক L-শেপ কর্নার সোফার জন্য নরম ও টেকসই কুইল্টেড কাভার।',
        descriptionEn: 'Soft quilted protector cover for L-shape corner sofas.',
        images: ['/images/products/mattress-cover.svg'],
        featured: 0,
        variants: [
          { id: 'var-scov-ls-prm', sku: 'FPG-SCOV-LS-PRM', size: 'L-Shape (৭ সিট)', qualityGrade: 'Luxury', materialOrColor: 'Coffee Brown', purchaseCost: 2600, sellingPrice: 3800, offerPrice: 3400, stockQty: 8, lowStockThreshold: 2 },
        ],
      },
      {
        id: 'prod-indo-sofa-mat-1',
        categoryId: 'sofa_mat',
        slug: 'indo-sofa-mat-brown-floral-13pcs',
        nameBn: 'ইন্দো সোফার ম্যাট — ব্রাউন ফ্লোরাল (১৩ পিস সেট)',
        nameEn: 'Indo Sofa Mat — Brown Floral Vase (13 Pcs Full Set)',
        descriptionBn: 'প্রিমিয়াম জ্যাকার্ড ও হেভি চেনিল ফ্যাব্রিকের ইন্দো সোফার ম্যাট ফুল সেট। প্রতি সেটে থাকছে: ৫ পিস কুশন/বালিশ কাভার + ৫ পিস সোফা ম্যাট + ৩ পিস টি-টেবিল কাভার = মোট ১৩ পিস।',
        descriptionEn: 'Premium woven jacquard Indo Sofa Mat 13-piece full set: 5 pillow/cushion covers + 5 sofa mats + 3 T-table covers.',
        images: ['/images/products/indo-sofa-mat-1.jpg'],
        featured: 1,
        variants: [
          { id: 'var-indo-mat-1', sku: 'FPG-INDO-MAT-01', size: '১৩ পিস সেট (৫ ম্যাট + ৫ বালিশ কাভার + ৩ টি-টেবিল কাভার)', qualityGrade: 'Indo Premium', materialOrColor: 'Brown Floral Vase', purchaseCost: 1750, sellingPrice: 2300, offerPrice: null, stockQty: 15, lowStockThreshold: 3 },
        ],
      },
      {
        id: 'prod-indo-sofa-mat-2',
        categoryId: 'sofa_mat',
        slug: 'indo-sofa-mat-maroon-check-13pcs',
        nameBn: 'ইন্দো সোফার ম্যাট — মেরুন গোল্ড চেক (১৩ পিস সেট)',
        nameEn: 'Indo Sofa Mat — Maroon & Gold Check (13 Pcs Full Set)',
        descriptionBn: 'প্রিমিয়াম জ্যাকার্ড ও হেভি চেনিল ফ্যাব্রিকের ইন্দো সোফার ম্যাট ফুল সেট। প্রতি সেটে থাকছে: ৫ পিস কুশন/বালিশ কাভার + ৫ পিস সোফা ম্যাট + ৩ পিস টি-টেবিল কাভার = মোট ১৩ পিস।',
        descriptionEn: 'Premium woven jacquard Indo Sofa Mat 13-piece full set: 5 pillow/cushion covers + 5 sofa mats + 3 T-table covers.',
        images: ['/images/products/indo-sofa-mat-2.jpg'],
        featured: 1,
        variants: [
          { id: 'var-indo-mat-2', sku: 'FPG-INDO-MAT-02', size: '১৩ পিস সেট (৫ ম্যাট + ৫ বালিশ কাভার + ৩ টি-টেবিল কাভার)', qualityGrade: 'Indo Premium', materialOrColor: 'Maroon & Gold Check', purchaseCost: 1750, sellingPrice: 2300, offerPrice: null, stockQty: 15, lowStockThreshold: 3 },
        ],
      },
      {
        id: 'prod-indo-sofa-mat-3',
        categoryId: 'sofa_mat',
        slug: 'indo-sofa-mat-maroon-sunburst-13pcs',
        nameBn: 'ইন্দো সোফার ম্যাট — মেরুন সানবার্স্ট (১৩ পিস সেট)',
        nameEn: 'Indo Sofa Mat — Maroon Sunburst Floral (13 Pcs Full Set)',
        descriptionBn: 'প্রিমিয়াম জ্যাকার্ড ও হেভি চেনিল ফ্যাব্রিকের ইন্দো সোফার ম্যাট ফুল সেট। প্রতি সেটে থাকছে: ৫ পিস কুশন/বালিশ কাভার + ৫ পিস সোফা ম্যাট + ৩ পিস টি-টেবিল কাভার = মোট ১৩ পিস।',
        descriptionEn: 'Premium woven jacquard Indo Sofa Mat 13-piece full set: 5 pillow/cushion covers + 5 sofa mats + 3 T-table covers.',
        images: ['/images/products/indo-sofa-mat-3.jpg'],
        featured: 1,
        variants: [
          { id: 'var-indo-mat-3', sku: 'FPG-INDO-MAT-03', size: '১৩ পিস সেট (৫ ম্যাট + ৫ বালিশ কাভার + ৩ টি-টেবিল কাভার)', qualityGrade: 'Indo Premium', materialOrColor: 'Maroon Sunburst Floral', purchaseCost: 1750, sellingPrice: 2300, offerPrice: null, stockQty: 15, lowStockThreshold: 3 },
        ],
      },
      {
        id: 'prod-indo-sofa-mat-4',
        categoryId: 'sofa_mat',
        slug: 'indo-sofa-mat-brown-medallion-13pcs',
        nameBn: 'ইন্দো সোফার ম্যাট — ব্রাউন মেডেলিয়ন (১৩ পিস সেট)',
        nameEn: 'Indo Sofa Mat — Brown Medallion (13 Pcs Full Set)',
        descriptionBn: 'প্রিমিয়াম জ্যাকার্ড ও হেভি চেনিল ফ্যাব্রিকের ইন্দো সোফার ম্যাট ফুল সেট। প্রতি সেটে থাকছে: ৫ পিস কুশন/বালিশ কাভার + ৫ পিস সোফা ম্যাট + ৩ পিস টি-টেবিল কাভার = মোট ১৩ পিস।',
        descriptionEn: 'Premium woven jacquard Indo Sofa Mat 13-piece full set: 5 pillow/cushion covers + 5 sofa mats + 3 T-table covers.',
        images: ['/images/products/indo-sofa-mat-4.jpg'],
        featured: 1,
        variants: [
          { id: 'var-indo-mat-4', sku: 'FPG-INDO-MAT-04', size: '১৩ পিস সেট (৫ ম্যাট + ৫ বালিশ কাভার + ৩ টি-টেবিল কাভার)', qualityGrade: 'Indo Premium', materialOrColor: 'Brown Medallion', purchaseCost: 1750, sellingPrice: 2300, offerPrice: null, stockQty: 15, lowStockThreshold: 3 },
        ],
      },
      {
        id: 'prod-sofa-mat-velvet',
        categoryId: 'sofa_mat',
        slug: 'turkish-velvet-sofa-mat',
        nameBn: 'তুর্কি ভেলভেট নন-স্লিপ সোফার ম্যাট',
        nameEn: 'Turkish Velvet Non-Slip Sofa Mat',
        descriptionBn: 'পিছনে অ্যান্টি-স্লিপ গ্রিপ যুক্ত বিলাসবহুল ভেলভেট সোফার ম্যাট — সোফার সিটকে রাখে নতুনের মতো।',
        descriptionEn: 'Luxury velvet sofa seat mat with anti-slip backing.',
        images: ['/images/products/soft-foam.svg'],
        featured: 1,
        variants: [
          { id: 'var-smat-5s-lux', sku: 'FPG-SMAT-5S-LUX', size: '৫ সিট সেট (৩+১+১)', qualityGrade: 'Luxury', materialOrColor: 'Teal & Gold Border', purchaseCost: 1600, sellingPrice: 2400, offerPrice: 2100, stockQty: 16, lowStockThreshold: 4 },
          { id: 'var-smat-3s-prm', sku: 'FPG-SMAT-3S-PRM', size: '৩ সিট (৭০×২৮ ইঞ্চি)', qualityGrade: 'Premium', materialOrColor: 'Ivory Cream', purchaseCost: 850, sellingPrice: 1250, offerPrice: 1090, stockQty: 20, lowStockThreshold: 4 },
        ],
      },
      {
        id: 'prod-sofa-mat-cotton',
        categoryId: 'sofa_mat',
        slug: 'heavy-cotton-sofa-mat',
        nameBn: 'হেভি কটন জ্যাকার্ড সোফার ম্যাট',
        nameEn: 'Heavy Cotton Jacquard Sofa Mat',
        descriptionBn: 'আরামদায়ক ও সহজে ধোয়াযোগ্য হেভি কটন জ্যাকার্ড সোফার ম্যাট।',
        descriptionEn: 'Breathable heavy cotton jacquard sofa mat.',
        images: ['/images/products/rebonded-foam.svg'],
        featured: 0,
        variants: [
          { id: 'var-smat-cot-std', sku: 'FPG-SMAT-COT-STD', size: '৫ সিট সেট', qualityGrade: 'Standard', materialOrColor: 'Geometric Grey', purchaseCost: 1100, sellingPrice: 1650, offerPrice: null, stockQty: 12, lowStockThreshold: 3 },
        ],
      },
      {
        id: 'prod-curtain-blackout',
        categoryId: 'curtain',
        slug: 'turkish-velvet-blackout-curtain',
        nameBn: 'ফেনী পর্দা গ্যালারী স্পেশাল কালেকশন পর্দা',
        nameEn: 'Feni Porda Gallery Special Collection Curtain',
        descriptionBn: 'আমাদের শোরুমের বিশাল কালেকশন থেকে বাছাইকৃত আধুনিক ও টেকসই ডিজাইনের পর্দা, আইলেট রিং সহ রেডি-টু-হ্যাং।',
        descriptionEn: 'Signature curtain collection from Feni Porda Gallery with stainless steel grommet rings.',
        images: ['/images/fb/curtain-col-1.jpg', '/images/fb/curtain-col-2.jpg', '/images/fb/curtain-col-1.jpg'],
        featured: 1,
        variants: [
          { id: 'var-cur-57-lux', sku: 'FPG-CUR-57-TEAL', size: '5x7 ft (প্রতি পিস)', qualityGrade: 'Luxury', materialOrColor: 'Special Emerald Design', purchaseCost: 850, sellingPrice: 1350, offerPrice: 1190, stockQty: 22, lowStockThreshold: 5 },
          { id: 'var-cur-57-gold', sku: 'FPG-CUR-57-GOLD', size: '5x7 ft (প্রতি পিস)', qualityGrade: 'Luxury', materialOrColor: 'Royal Champagne', purchaseCost: 850, sellingPrice: 1350, offerPrice: null, stockQty: 2, lowStockThreshold: 4 },
        ],
      },
      {
        id: 'prod-china-curtain',
        categoryId: 'curtain',
        slug: 'china-designer-curtain',
        nameBn: 'আধুনিক চায়না ডিজাইনার পর্দা',
        nameEn: 'Modern China Designer Curtain',
        descriptionBn: 'সাশ্রয়ী মূল্যে বিভিন্ন ডিজাইনের আকর্ষণীয় চায়না পর্দা — বিভিন্ন কালার ও আধুনিক ডিজাইনে নিজস্ব কারিগর দ্বারা তৈরি।',
        descriptionEn: 'Affordable modern China designer curtain panels crafted in multiple colors and patterns.',
        images: ['/images/fb/china-curtain-1.jpg', '/images/fb/china-curtain-2.jpg'],
        featured: 1,
        variants: [
          { id: 'var-chn-cur-std', sku: 'FPG-CHN-CUR-01', size: '5x7 ft (৪ কুচি)', qualityGrade: 'Premium', materialOrColor: 'China Designer', purchaseCost: 620, sellingPrice: 950, offerPrice: 850, stockQty: 30, lowStockThreshold: 6 },
        ],
      },
      {
        id: 'prod-silk-net-jhalor',
        categoryId: 'curtain',
        slug: 'silk-net-jhalor-curtain-4-kuchi',
        nameBn: 'সিল্ক নেট ঝালর পর্দা (৪ কুচি)',
        nameEn: 'Silk Net Jhalor Curtain (4 Pleats)',
        descriptionBn: 'আকর্ষণীয় সিল্ক নেট ঝালর পর্দা (৪ কুচি) — ঘরের জানালা ও দরজার জন্য চমৎকার লুক।',
        descriptionEn: 'Elegant 4-pleat silk net jhalor curtain panel for windows and doors.',
        images: ['/images/fb/silk-net-1.jpg', '/images/fb/silk-net-2.jpg'],
        featured: 1,
        variants: [
          { id: 'var-slk-net-4k', sku: 'FPG-SLK-NET-4K', size: '৪ কুচি (প্রতি পিস)', qualityGrade: 'Standard', materialOrColor: 'Silk Net Jhalor', purchaseCost: 380, sellingPrice: 550, offerPrice: null, stockQty: 40, lowStockThreshold: 8 },
        ],
      },
    ];

    // Add all downloaded Facebook Curtain gallery photos as real Curtain products
    const galleryDir = path.resolve(process.cwd(), '../web/public/images/fb/gallery');
    if (fs.existsSync(galleryDir)) {
      const files = fs.readdirSync(galleryDir).filter((f) => f.endsWith('.jpg')).sort();
      files.forEach((fname, idx) => {
        const num = String(idx + 1).padStart(3, '0');
        const tiers = [
          { label: 'সিল্ক ও নেট পর্দা', grade: 'Standard', cost: 380, sell: 550, offer: null },
          { label: 'চায়না ডিজাইনার পর্দা', grade: 'Premium', cost: 600, sell: 950, offer: 850 },
          { label: 'প্রিমিয়াম ভেলভেট/ব্ল্যাকআউট পর্দা', grade: 'Luxury', cost: 820, sell: 1350, offer: 1190 },
        ];
        const t = tiers[idx % tiers.length];
        productsData.push({
          id: `prod-fb-curtain-${num}`,
          categoryId: 'curtain',
          slug: `curtain-design-${num}`,
          nameBn: `${t.label} #${num}`,
          nameEn: `Feni Porda Curtain Design #${num}`,
          descriptionBn: `ফেনী পর্দা গ্যালারীর নিজস্ব কারিগর দ্বারা তৈরি পর্দা ডিজাইন #${num}। ৪ কুচি ও ৬ কুচি উভয় সাইজে অর্ডার করা যাবে।`,
          descriptionEn: `Feni Porda Gallery custom curtain design #${num}, available in 4-pleat and 6-pleat sizes.`,
          images: [`/images/fb/gallery/${fname}`],
          featured: 0,
          variants: [
            {
              id: `var-fb-cur-${num}-4k`,
              sku: `FPG-CUR-${num}-4K`,
              size: '5x7 ft (৪ কুচি)',
              qualityGrade: t.grade,
              materialOrColor: `Design #${num}`,
              purchaseCost: t.cost,
              sellingPrice: t.sell,
              offerPrice: t.offer,
              stockQty: 15,
              lowStockThreshold: 4,
            },
            {
              id: `var-fb-cur-${num}-6k`,
              sku: `FPG-CUR-${num}-6K`,
              size: '6x7 ft (৬ কুচি)',
              qualityGrade: t.grade,
              materialOrColor: `Design #${num}`,
              purchaseCost: t.cost + 150,
              sellingPrice: t.sell + 250,
              offerPrice: t.offer ? t.offer + 200 : null,
              stockQty: 10,
              lowStockThreshold: 3,
            },
          ],
        });
      });
    }

    // Add all Turki Sofa Cover products from bismillahparda.com catalog
    TURKI_SOFA_COVERS.forEach((sc, idx) => {
      productsData.push({
        id: `prod-turki-sc-${sc.num}`,
        categoryId: 'sofa_cover',
        slug: `turki-sofa-cover-${sc.num}`,
        nameBn: sc.title,
        nameEn: `Turki Sofa Cover #${sc.num}`,
        descriptionBn: `${sc.title} — প্রিমিয়াম তুর্কি স্ট্রেচ ও জ্যাকার্ড সোফা কাভার। সহজে ধোয়া যায় এবং সোফাকে ধুলাবালি ও দাগ থেকে সুরক্ষা দেয়।`,
        descriptionEn: `Premium Turkish sofa cover (${sc.title}) — washable, stretchable, and dust-resistant.`,
        images: [sc.file],
        featured: idx < 4 ? 1 : 0,
        variants: [
          {
            id: `var-turki-sc-${sc.num}`,
            sku: `FPG-TRK-SC-${sc.num}`,
            size: 'Standard Fit',
            qualityGrade: 'Turkish Premium',
            materialOrColor: `Design #${sc.num}`,
            purchaseCost: Math.round(sc.price * 0.72),
            sellingPrice: sc.price,
            offerPrice: null,
            stockQty: 15,
            lowStockThreshold: 3,
          },
        ],
      });
    });

    for (const p of productsData) {
      db.prepare(`
        INSERT INTO products (id, category_id, slug, name_bn, name_en, description_bn, description_en, images, status, featured, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?, ?)
      `).run(p.id, p.categoryId, p.slug, p.nameBn, p.nameEn, p.descriptionBn, p.descriptionEn, JSON.stringify(p.images), p.featured, now, now);

      for (const v of p.variants) {
        db.prepare(`
          INSERT INTO product_variants (id, product_id, sku, size, quality_grade, material_or_color, purchase_cost, selling_price, offer_price, stock_qty, low_stock_threshold, is_active, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
        `).run(
          v.id,
          p.id,
          v.sku,
          v.size,
          v.qualityGrade,
          v.materialOrColor,
          v.purchaseCost,
          v.sellingPrice,
          v.offerPrice,
          v.stockQty,
          v.lowStockThreshold,
          now,
          now,
        );
      }
    }

    // 5. Example Purchase & Stock Adjustment
    const purchaseId = 'pur-demo-1';
    db.prepare(`
      INSERT INTO purchases (id, purchase_ref, supplier_name, supplier_phone, purchase_date, total_amount, paid_amount, unpaid_amount, payment_account, note, staff_id, staff_name, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      purchaseId,
      'PUR-2026-001',
      'ঢাকা ফোম অ্যান্ড ম্যাট্রেস ইন্ডাস্ট্রিজ',
      '01715000999',
      todayDhaka,
      67000,
      40000,
      27000,
      'bank',
      'অর্থোপেডিক ম্যাট্রেস এবং ফোম রিস্টক (আংশিক বাকি)',
      ownerId,
      'আব্দুল করিম (মালিক)',
      now,
    );

    db.prepare(`
      INSERT INTO purchase_items (id, purchase_id, variant_id, sku, product_name_bn, variant_label, qty, unit_cost, line_total)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('pi-demo-1', purchaseId, 'var-ortho-67-prem', 'FPG-MAT-67-PRM', 'অর্থোপেডিক ম্যাট্রেস ৬/৭ প্রিমিয়াম', '6x7 ft (৬/৭ ফিট) / Premium', 5, 9500, 47500);

    db.prepare(`
      INSERT INTO purchase_items (id, purchase_id, variant_id, sku, product_name_bn, variant_label, qty, unit_cost, line_total)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('pi-demo-2', purchaseId, 'var-rfm-67-std', 'FPG-FM-67-RBD', 'সুপার হার্ড রিবন্ডেড ফোম (৪ ইঞ্চি)', '6x7 ft × 4" / Standard', 3, 5200, 15600);

    db.prepare(`
      INSERT INTO stock_movements (id, variant_id, sku, product_name_bn, variant_label, movement_type, qty_change, qty_before, qty_after, unit_cost, reason, reference_type, reference_id, staff_id, staff_name, created_at)
      VALUES (?, ?, ?, ?, ?, 'purchase', 5, 7, 12, 9500, 'Supplier restock PUR-2026-001', 'purchase', ?, ?, ?, ?)
    `).run('sm-demo-1', 'var-ortho-67-prem', 'FPG-MAT-67-PRM', 'অর্থোপেডিক ম্যাট্রেস ৬/৭ প্রিমিয়াম', '6x7 ft (৬/৭ ফিট) / Premium', purchaseId, ownerId, 'আব্দুল করিম (মালিক)', now);

    db.prepare(`
      INSERT INTO stock_movements (id, variant_id, sku, product_name_bn, variant_label, movement_type, qty_change, qty_before, qty_after, unit_cost, reason, reference_type, reference_id, staff_id, staff_name, created_at)
      VALUES (?, ?, ?, ?, ?, 'adjustment', -1, 3, 2, 850, 'শোরুম ডিসপ্লে স্যাম্পল হিসেবে আলাদা করা হয়েছে', 'manual_adjustment', 'ADJ-001', ?, ?, ?)
    `).run('sm-demo-2', 'var-cur-57-gold', 'FPG-CUR-57-GOLD', 'তুর্কি ব্ল্যাকআউট ভেলভেট পর্দা', '5x7 ft (প্রতি পিস) / Luxury', invId, 'জাহিদ হাসান (স্টক ম্যানেজার)', now);

    // 6. Demo Online Orders: 1 Pending (bKash TRX98451234) + 1 Accepted (COD)
    const ord1Id = 'ord-demo-pending';
    db.prepare(`
      INSERT INTO online_orders (
        id, order_ref, client_request_id, tracking_token, customer_id, customer_name, customer_phone,
        delivery_area_id, delivery_area_name, delivery_address, delivery_notes,
        status, payment_status, payment_method, subtotal, discount, delivery_fee, total_amount, paid_amount, due_amount, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', 'awaiting_verification', 'bkash', 12500, 0, 60, 12560, 0, 12560, ?, ?)
    `).run(
      ord1Id,
      'FPG-2611-1001',
      'seed-req-1001',
      'trk-demo-1001-bkash',
      custId,
      'ফারহানা আক্তার',
      '01711223344',
      'feni-town',
      'ফেনী শহর',
      'মাস্টার পাড়া, রোড ০৩, বাসা ১৪, ফেনী',
      'বিকেল ৪টার পরে ডেলিভারি দিলে ভালো হয়',
      now,
      now,
    );

    db.prepare(`
      INSERT INTO order_items (id, order_id, variant_id, product_id, sku, product_name_bn, product_name_en, variant_label, qty, unit_price, unit_cost_at_sale, line_total)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, 12500, 0, 12500)
    `).run('oi-demo-1', ord1Id, 'var-ortho-67-prem', 'prod-ortho-mattress', 'FPG-MAT-67-PRM', 'অর্থোপেডিক ম্যাট্রেস ৬/৭ প্রিমিয়াম', 'Orthopedic Mattress 6/7 Premium', '6x7 ft (৬/৭ ফিট) / Premium');

    db.prepare(`
      INSERT INTO order_status_history (id, order_id, from_status, to_status, note, changed_by_name, created_at)
      VALUES (?, ?, NULL, 'pending', 'গ্রাহক অর্ডার সম্পন্ন করেছেন — পেমেন্ট যাচাইয়ের অপেক্ষায়', 'ফারহানা আক্তার', ?)
    `).run('osh-demo-1', ord1Id, now);

    db.prepare(`
      INSERT INTO payment_submissions (id, order_id, method, amount, sender_number, transaction_id, status, created_at)
      VALUES (?, ?, 'bkash', 12560, '01711223344', 'TRX98451234', 'awaiting_verification', ?)
    `).run('pay-demo-1', ord1Id, now);

    // Accepted order #2
    const ord2Id = 'ord-demo-accepted';
    db.prepare(`
      INSERT INTO online_orders (
        id, order_ref, client_request_id, tracking_token, customer_id, customer_name, customer_phone,
        delivery_area_id, delivery_area_name, delivery_address, delivery_notes,
        status, payment_status, payment_method, subtotal, discount, delivery_fee, total_amount, paid_amount, due_amount, created_at, updated_at
      ) VALUES (?, ?, ?, ?, NULL, ?, ?, ?, ?, ?, NULL, 'accepted', 'unpaid', 'cod', 2380, 0, 120, 2500, 0, 2500, ?, ?)
    `).run(
      ord2Id,
      'FPG-2611-1002',
      'seed-req-1002',
      'trk-demo-1002-cod',
      'নাজমুল হুদা',
      '01855667788',
      'feni-upazila',
      'ফেনী সদর ও উপজেলা',
      'দক্ষিণ চাড়িপুর, ফেনী সদর',
      now,
      now,
    );

    db.prepare(`
      INSERT INTO order_items (id, order_id, variant_id, product_id, sku, product_name_bn, product_name_en, variant_label, qty, unit_price, unit_cost_at_sale, line_total)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 2, 1190, 850, 2380)
    `).run('oi-demo-2', ord2Id, 'var-cur-57-lux', 'prod-curtain-blackout', 'FPG-CUR-57-TEAL', 'তুর্কি ব্ল্যাকআউট ভেলভেট পর্দা', 'Turkish Blackout Velvet Curtain', '5x7 ft (প্রতি পিস) / Luxury');

    db.prepare(`
      INSERT INTO order_status_history (id, order_id, from_status, to_status, note, changed_by_name, created_at)
      VALUES (?, ?, NULL, 'pending', 'ক্যাশ অন ডেলিভারি অর্ডার', 'নাজমুল হুদা', ?)
    `).run('osh-demo-2a', ord2Id, now);

    db.prepare(`
      INSERT INTO order_status_history (id, order_id, from_status, to_status, note, changed_by, changed_by_name, created_at)
      VALUES (?, ?, 'pending', 'accepted', 'দোকান থেকে স্টক নিশ্চিত করে অর্ডার গ্রহণ করা হয়েছে', ?, 'আব্দুল করিম (মালিক)', ?)
    `).run('osh-demo-2b', ord2Id, ownerId, now);

    db.prepare(`
      INSERT INTO stock_movements (id, variant_id, sku, product_name_bn, variant_label, movement_type, qty_change, qty_before, qty_after, unit_cost, reason, reference_type, reference_id, staff_id, staff_name, created_at)
      VALUES (?, ?, ?, ?, ?, 'sale', -2, 24, 22, 850, 'Online order accepted: FPG-2611-1002', 'online_order', ?, ?, 'আব্দুল করিম (মালিক)', ?)
    `).run('sm-demo-3', 'var-cur-57-lux', 'FPG-CUR-57-TEAL', 'তুর্কি ব্ল্যাকআউট ভেলভেট পর্দা', '5x7 ft (প্রতি পিস) / Luxury', ord2Id, ownerId, now);

    // 7. Example POS sale with partial payment -> creates 1 Customer Receivable + 1 partial settlement
    const posId = 'pos-demo-1';
    db.prepare(`
      INSERT INTO pos_sales (
        id, invoice_no, client_request_id, customer_name, customer_phone,
        subtotal, discount, total_amount, paid_amount, due_amount, change_amount,
        payment_method, payment_status, note, staff_id, staff_name, created_at
      ) VALUES (?, ?, ?, ?, ?, 6800, 300, 6500, 4000, 2500, 0, 'cash', 'partially_paid', 'কাউন্টার থেকে ফোম বিক্রয় (আংশিক বাকি)', ?, 'আব্দুল করিম (মালিক)', ?)
    `).run(posId, 'INV-POS-1001', 'seed-pos-1001', 'হাজী সাইফুল ইসলাম', '01722334455', ownerId, now);

    db.prepare(`
      INSERT INTO pos_sale_items (id, pos_sale_id, variant_id, product_id, sku, product_name_bn, product_name_en, variant_label, qty, unit_price, unit_cost_at_sale, line_total)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, 6800, 5200, 6800)
    `).run('psi-demo-1', posId, 'var-rfm-67-std', 'prod-rebonded-foam', 'FPG-FM-67-RBD', 'সুপার হার্ড রিবন্ডেড ফোম (৪ ইঞ্চি)', 'Super Hard Rebonded Foam 4 Inch', '6x7 ft × 4" / Standard');

    db.prepare(`
      INSERT INTO stock_movements (id, variant_id, sku, product_name_bn, variant_label, movement_type, qty_change, qty_before, qty_after, unit_cost, reason, reference_type, reference_id, staff_id, staff_name, created_at)
      VALUES (?, ?, ?, ?, ?, 'sale', -1, 15, 14, 5200, 'POS Sale INV-POS-1001', 'pos_sale', ?, ?, 'আব্দুল করিম (মালিক)', ?)
    `).run('sm-demo-4', 'var-rfm-67-std', 'FPG-FM-67-RBD', 'সুপার হার্ড রিবন্ডেড ফোম (৪ ইঞ্চি)', '6x7 ft × 4" / Standard', posId, ownerId, now);

    // 8. Customer Receivable & Supplier Payable + Partial Payment record
    const recId = 'led-rec-1';
    db.prepare(`
      INSERT INTO ledger_entries (id, ledger_type, party_name, party_phone, source_type, source_id, source_ref, original_amount, settled_amount, outstanding_amount, status, entry_date, note, staff_id, created_at)
      VALUES (?, 'receivable', 'হাজী সাইফুল ইসলাম', '01722334455', 'pos_sale', ?, 'INV-POS-1001', 2500, 1000, 1500, 'partial', ?, 'INV-POS-1001 এর বাকি (১,০০০ টাকা পরবর্তীতে জমা)', ?, ?)
    `).run(recId, posId, todayDhaka, ownerId, now);

    db.prepare(`
      INSERT INTO ledger_settlements (id, ledger_entry_id, amount, payment_method, account_type, reference, note, is_reversal, settlement_date, staff_id, staff_name, created_at)
      VALUES (?, ?, 1000, 'cash', 'cash', 'REC-101', 'আংশিক বাকি আদায়', 0, ?, ?, 'আব্দুল করিম (মালিক)', ?)
    `).run('ls-demo-1', recId, todayDhaka, ownerId, now);

    const payLedId = 'led-pay-1';
    db.prepare(`
      INSERT INTO ledger_entries (id, ledger_type, party_name, party_phone, source_type, source_id, source_ref, original_amount, settled_amount, outstanding_amount, status, entry_date, note, staff_id, created_at)
      VALUES (?, 'payable', 'ঢাকা ফোম অ্যান্ড ম্যাট্রেস ইন্ডাস্ট্রিজ', '01715000999', 'purchase', ?, 'PUR-2026-001', 27000, 0, 27000, 'open', ?, 'ক্রয় বিল PUR-2026-001 এর বকেয়া', ?, ?)
    `).run(payLedId, purchaseId, todayDhaka, ownerId, now);

    // 9. Money transactions matching demo activity
    const txs = [
      ['mtx-1', 'sale', 'cash', 4000, 'in', 'POS Sale', 'কাউন্টার বিক্রয় INV-POS-1001 জমা', 'pos_sale', posId],
      ['mtx-2', 'due_collection', 'cash', 1000, 'in', 'Due Collection', 'বাকি আদায়: হাজী সাইফুল ইসলাম', 'ledger_entry', recId],
      ['mtx-3', 'purchase', 'bank', 40000, 'out', 'Supplier Purchase', 'ক্রয় পরিশোধ PUR-2026-001', 'purchase', purchaseId],
      ['mtx-4', 'expense', 'cash', 850, 'out', 'Shop Expense', 'দোকান বিদ্যুৎ বিল ও চা-নাস্তা', 'expense', 'EXP-001'],
    ];
    for (const [id, txType, acc, amount, dir, cat, desc, refType, refId] of txs) {
      db.prepare(`
        INSERT INTO money_transactions (id, tx_type, account_type, amount, direction, category, description, reference_type, reference_id, tx_date, staff_id, staff_name, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'আব্দুল করিম (মালিক)', ?)
      `).run(id, txType, acc, amount, dir, cat, desc, refType, refId, todayDhaka, ownerId, now);
    }

    // 10. Opening cash session for today
    db.prepare(`
      INSERT INTO daily_cash_sessions (id, session_date, opening_cash, note, opened_by, opened_by_name)
      VALUES (?, ?, 40850, 'সকালের প্রারম্ভিক ক্যাশ', ?, 'আব্দুল করিম (মালিক)')
    `).run(crypto.randomUUID(), todayDhaka, ownerId);

    return { seeded: true };
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const force = process.argv.includes('--force');
  const res = seedDemoData(force);
  console.log(res.seeded ? 'Demo data seeded successfully.' : 'Database already has products; skipped seed (use --force to reset).');
}
