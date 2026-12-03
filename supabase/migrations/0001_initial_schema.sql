-- Feni Porda Gallery (ফেনী পর্দা গ্যালারী) — Initial PostgreSQL Schema
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Profiles & Roles (linked to Supabase auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  phone TEXT NOT NULL UNIQUE,
  email TEXT UNIQUE,
  role TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('owner', 'salesperson', 'inventory_staff', 'customer')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.saved_addresses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  recipient_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  area_id TEXT NOT NULL,
  address_line TEXT NOT NULL,
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Shop Settings
CREATE TABLE IF NOT EXISTS public.shop_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  shop_name_bn TEXT NOT NULL DEFAULT 'ফেনী পর্দা গ্যালারী',
  shop_name_en TEXT NOT NULL DEFAULT 'Feni Porda Gallery',
  address_bn TEXT NOT NULL DEFAULT 'হক প্লাজা, এসএসকে রোড, ফেনী',
  address_en TEXT NOT NULL DEFAULT 'Haque Plaza, SSK Road, Feni',
  phone TEXT NOT NULL DEFAULT '01617500196',
  whatsapp_number TEXT NOT NULL DEFAULT '01617500196',
  payment_number TEXT NOT NULL DEFAULT '01918244690',
  payment_account_type TEXT NOT NULL DEFAULT 'Merchant',
  enabled_payment_methods JSONB NOT NULL DEFAULT '["cod","bkash","nagad"]'::jsonb,
  delivery_areas JSONB NOT NULL DEFAULT '[]'::jsonb,
  max_salesperson_discount_percent NUMERIC(5,2) NOT NULL DEFAULT 15,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Products & SKU Variants
CREATE TABLE IF NOT EXISTS public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id TEXT NOT NULL CHECK (category_id IN ('mattress', 'foam', 'pillow', 'mattress_cover', 'foam_cover', 'pillow_cover', 'curtain', 'sofa_cover', 'sofa_mat')),
  slug TEXT NOT NULL UNIQUE,
  name_bn TEXT NOT NULL,
  name_en TEXT NOT NULL,
  description_bn TEXT NOT NULL DEFAULT '',
  description_en TEXT NOT NULL DEFAULT '',
  images JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('draft', 'active', 'archived')),
  featured BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.product_variants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  sku TEXT NOT NULL UNIQUE,
  size TEXT NOT NULL,
  quality_grade TEXT NOT NULL,
  material_or_color TEXT,
  purchase_cost NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (purchase_cost >= 0),
  selling_price NUMERIC(12,2) NOT NULL CHECK (selling_price > 0),
  offer_price NUMERIC(12,2) CHECK (offer_price IS NULL OR offer_price > 0),
  stock_qty INTEGER NOT NULL DEFAULT 0 CHECK (stock_qty >= 0),
  low_stock_threshold INTEGER NOT NULL DEFAULT 3 CHECK (low_stock_threshold >= 0),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Public-safe view excluding purchase_cost
CREATE OR REPLACE VIEW public.public_product_variants AS
SELECT
  id, product_id, sku, size, quality_grade, material_or_color,
  selling_price, offer_price, stock_qty, low_stock_threshold, is_active, created_at, updated_at
FROM public.product_variants;

-- 4. Online Orders & Payments
CREATE TABLE IF NOT EXISTS public.online_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_ref TEXT NOT NULL UNIQUE,
  client_request_id TEXT NOT NULL UNIQUE,
  tracking_token TEXT NOT NULL UNIQUE,
  customer_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  delivery_area_id TEXT NOT NULL,
  delivery_area_name TEXT NOT NULL,
  delivery_address TEXT NOT NULL,
  delivery_notes TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'packed', 'shipped', 'delivered', 'cancelled', 'returned')),
  payment_status TEXT NOT NULL DEFAULT 'unpaid' CHECK (payment_status IN ('unpaid', 'awaiting_verification', 'partially_paid', 'paid', 'rejected', 'refunded')),
  payment_method TEXT NOT NULL CHECK (payment_method IN ('cod', 'bkash', 'nagad')),
  subtotal NUMERIC(12,2) NOT NULL CHECK (subtotal >= 0),
  discount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (discount >= 0),
  delivery_fee NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (delivery_fee >= 0),
  total_amount NUMERIC(12,2) NOT NULL CHECK (total_amount >= 0),
  paid_amount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (paid_amount >= 0),
  due_amount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (due_amount >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.online_orders(id) ON DELETE CASCADE,
  variant_id UUID NOT NULL REFERENCES public.product_variants(id),
  product_id UUID NOT NULL REFERENCES public.products(id),
  sku TEXT NOT NULL,
  product_name_bn TEXT NOT NULL,
  product_name_en TEXT NOT NULL,
  variant_label TEXT NOT NULL,
  qty INTEGER NOT NULL CHECK (qty > 0),
  unit_price NUMERIC(12,2) NOT NULL CHECK (unit_price >= 0),
  unit_cost_at_sale NUMERIC(12,2) NOT NULL DEFAULT 0,
  line_total NUMERIC(12,2) NOT NULL CHECK (line_total >= 0)
);

CREATE TABLE IF NOT EXISTS public.order_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.online_orders(id) ON DELETE CASCADE,
  from_status TEXT,
  to_status TEXT NOT NULL,
  note TEXT,
  changed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  changed_by_name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.payment_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID REFERENCES public.online_orders(id) ON DELETE CASCADE,
  pos_sale_id UUID,
  method TEXT NOT NULL CHECK (method IN ('cod', 'bkash', 'nagad', 'cash', 'bank', 'credit')),
  amount NUMERIC(12,2) NOT NULL CHECK (amount >= 0),
  sender_number TEXT,
  transaction_id TEXT,
  status TEXT NOT NULL CHECK (status IN ('unpaid', 'awaiting_verification', 'partially_paid', 'paid', 'rejected', 'refunded')),
  rejection_reason TEXT,
  verified_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  verified_by_name TEXT,
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_active_tx_id
  ON public.payment_submissions (LOWER(transaction_id))
  WHERE transaction_id IS NOT NULL AND status <> 'rejected';

CREATE TABLE IF NOT EXISTS public.order_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.online_orders(id) ON DELETE CASCADE,
  request_type TEXT NOT NULL CHECK (request_type IN ('cancel', 'return')),
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'requested' CHECK (status IN ('requested', 'approved', 'rejected')),
  staff_note TEXT,
  restock_qty INTEGER DEFAULT 0,
  refund_amount NUMERIC(12,2) DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Counter Sales / POS
CREATE TABLE IF NOT EXISTS public.pos_sales (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_no TEXT NOT NULL UNIQUE,
  client_request_id TEXT NOT NULL UNIQUE,
  customer_name TEXT,
  customer_phone TEXT,
  subtotal NUMERIC(12,2) NOT NULL CHECK (subtotal >= 0),
  discount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (discount >= 0),
  total_amount NUMERIC(12,2) NOT NULL CHECK (total_amount >= 0),
  paid_amount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (paid_amount >= 0),
  due_amount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (due_amount >= 0),
  change_amount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (change_amount >= 0),
  payment_method TEXT NOT NULL,
  payment_status TEXT NOT NULL,
  note TEXT,
  staff_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  staff_name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.pos_sale_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pos_sale_id UUID NOT NULL REFERENCES public.pos_sales(id) ON DELETE CASCADE,
  variant_id UUID NOT NULL REFERENCES public.product_variants(id),
  product_id UUID NOT NULL REFERENCES public.products(id),
  sku TEXT NOT NULL,
  product_name_bn TEXT NOT NULL,
  product_name_en TEXT NOT NULL,
  variant_label TEXT NOT NULL,
  qty INTEGER NOT NULL CHECK (qty > 0),
  unit_price NUMERIC(12,2) NOT NULL CHECK (unit_price >= 0),
  unit_cost_at_sale NUMERIC(12,2) NOT NULL DEFAULT 0,
  line_total NUMERIC(12,2) NOT NULL CHECK (line_total >= 0)
);

-- 6. Purchases & Stock Movements
CREATE TABLE IF NOT EXISTS public.purchases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  purchase_ref TEXT NOT NULL UNIQUE,
  supplier_name TEXT NOT NULL,
  supplier_phone TEXT,
  purchase_date DATE NOT NULL,
  total_amount NUMERIC(12,2) NOT NULL CHECK (total_amount >= 0),
  paid_amount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (paid_amount >= 0),
  unpaid_amount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (unpaid_amount >= 0),
  payment_account TEXT NOT NULL CHECK (payment_account IN ('cash', 'bkash', 'nagad', 'bank')),
  note TEXT,
  staff_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  staff_name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.purchase_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  purchase_id UUID NOT NULL REFERENCES public.purchases(id) ON DELETE CASCADE,
  variant_id UUID NOT NULL REFERENCES public.product_variants(id),
  sku TEXT NOT NULL,
  product_name_bn TEXT NOT NULL,
  variant_label TEXT NOT NULL,
  qty INTEGER NOT NULL CHECK (qty > 0),
  unit_cost NUMERIC(12,2) NOT NULL CHECK (unit_cost >= 0),
  line_total NUMERIC(12,2) NOT NULL CHECK (line_total >= 0)
);

CREATE TABLE IF NOT EXISTS public.stock_movements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  variant_id UUID NOT NULL REFERENCES public.product_variants(id),
  sku TEXT NOT NULL,
  product_name_bn TEXT NOT NULL,
  variant_label TEXT NOT NULL,
  movement_type TEXT NOT NULL CHECK (movement_type IN ('purchase', 'sale', 'return', 'damage', 'adjustment', 'cancellation_reversal')),
  qty_change INTEGER NOT NULL,
  qty_before INTEGER NOT NULL,
  qty_after INTEGER NOT NULL CHECK (qty_after >= 0),
  unit_cost NUMERIC(12,2),
  reason TEXT NOT NULL,
  reference_type TEXT,
  reference_id TEXT,
  reversed_movement_id UUID REFERENCES public.stock_movements(id),
  staff_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  staff_name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Due Ledger & Money Management
CREATE TABLE IF NOT EXISTS public.ledger_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ledger_type TEXT NOT NULL CHECK (ledger_type IN ('receivable', 'payable')),
  party_name TEXT NOT NULL,
  party_phone TEXT,
  source_type TEXT NOT NULL CHECK (source_type IN ('pos_sale', 'online_order', 'purchase', 'manual_opening', 'manual_due')),
  source_id TEXT,
  source_ref TEXT,
  original_amount NUMERIC(12,2) NOT NULL CHECK (original_amount > 0),
  settled_amount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (settled_amount >= 0),
  outstanding_amount NUMERIC(12,2) NOT NULL CHECK (outstanding_amount >= 0),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'partial', 'settled', 'reversed')),
  entry_date DATE NOT NULL,
  note TEXT,
  staff_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.ledger_settlements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ledger_entry_id UUID NOT NULL REFERENCES public.ledger_entries(id) ON DELETE CASCADE,
  amount NUMERIC(12,2) NOT NULL,
  payment_method TEXT NOT NULL,
  account_type TEXT NOT NULL CHECK (account_type IN ('cash', 'bkash', 'nagad', 'bank')),
  reference TEXT,
  note TEXT,
  is_reversal BOOLEAN NOT NULL DEFAULT FALSE,
  reversed_settlement_id UUID REFERENCES public.ledger_settlements(id),
  settlement_date DATE NOT NULL,
  staff_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  staff_name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.money_accounts (
  account_type TEXT PRIMARY KEY CHECK (account_type IN ('cash', 'bkash', 'nagad', 'bank')),
  label_bn TEXT NOT NULL,
  label_en TEXT NOT NULL,
  balance NUMERIC(14,2) NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.money_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tx_type TEXT NOT NULL CHECK (tx_type IN ('income', 'expense', 'transfer_in', 'transfer_out', 'refund', 'due_collection', 'supplier_settlement', 'sale', 'purchase')),
  account_type TEXT NOT NULL REFERENCES public.money_accounts(account_type),
  related_account_type TEXT REFERENCES public.money_accounts(account_type),
  amount NUMERIC(12,2) NOT NULL CHECK (amount > 0),
  direction TEXT NOT NULL CHECK (direction IN ('in', 'out')),
  category TEXT NOT NULL,
  description TEXT NOT NULL,
  reference_type TEXT,
  reference_id TEXT,
  tx_date DATE NOT NULL,
  staff_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  staff_name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.daily_cash_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_date DATE NOT NULL UNIQUE,
  opening_cash NUMERIC(12,2) NOT NULL DEFAULT 0,
  closing_cash NUMERIC(12,2),
  expected_closing_cash NUMERIC(12,2),
  note TEXT,
  opened_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  opened_by_name TEXT NOT NULL,
  closed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  closed_by_name TEXT,
  closed_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS public.staff_activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  staff_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  staff_name TEXT NOT NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  details JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
