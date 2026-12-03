import { getDb } from './connection.js';

export function runMigrations(): void {
  const db = getDb();

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      phone TEXT NOT NULL UNIQUE,
      email TEXT UNIQUE,
      password_hash TEXT NOT NULL,
      pin_code TEXT,
      role TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('owner', 'salesperson', 'inventory_staff', 'customer')),
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS saved_addresses (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      label TEXT NOT NULL,
      recipient_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      area_id TEXT NOT NULL,
      address_line TEXT NOT NULL,
      is_default INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS shop_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      shop_name_bn TEXT NOT NULL,
      shop_name_en TEXT NOT NULL,
      address_bn TEXT NOT NULL,
      address_en TEXT NOT NULL,
      phone TEXT NOT NULL,
      whatsapp_number TEXT NOT NULL,
      payment_number TEXT NOT NULL,
      payment_account_type TEXT NOT NULL,
      enabled_payment_methods TEXT NOT NULL,
      delivery_areas TEXT NOT NULL,
      max_salesperson_discount_percent REAL NOT NULL DEFAULT 15,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY,
      category_id TEXT NOT NULL CHECK (category_id IN ('mattress', 'foam', 'pillow', 'mattress_cover', 'foam_cover', 'pillow_cover', 'curtain', 'sofa_cover', 'sofa_mat')),
      slug TEXT NOT NULL UNIQUE,
      name_bn TEXT NOT NULL,
      name_en TEXT NOT NULL,
      description_bn TEXT NOT NULL DEFAULT '',
      description_en TEXT NOT NULL DEFAULT '',
      images TEXT NOT NULL DEFAULT '[]',
      status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('draft', 'active', 'archived')),
      featured INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS product_variants (
      id TEXT PRIMARY KEY,
      product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      sku TEXT NOT NULL UNIQUE,
      size TEXT NOT NULL,
      quality_grade TEXT NOT NULL,
      material_or_color TEXT,
      purchase_cost REAL NOT NULL DEFAULT 0 CHECK (purchase_cost >= 0),
      selling_price REAL NOT NULL CHECK (selling_price > 0),
      offer_price REAL CHECK (offer_price IS NULL OR offer_price > 0),
      stock_qty INTEGER NOT NULL DEFAULT 0 CHECK (stock_qty >= 0),
      low_stock_threshold INTEGER NOT NULL DEFAULT 3 CHECK (low_stock_threshold >= 0),
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS online_orders (
      id TEXT PRIMARY KEY,
      order_ref TEXT NOT NULL UNIQUE,
      client_request_id TEXT NOT NULL UNIQUE,
      tracking_token TEXT NOT NULL UNIQUE,
      customer_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      customer_name TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      delivery_area_id TEXT NOT NULL,
      delivery_area_name TEXT NOT NULL,
      delivery_address TEXT NOT NULL,
      delivery_notes TEXT,
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'packed', 'shipped', 'delivered', 'cancelled', 'returned')),
      payment_status TEXT NOT NULL DEFAULT 'unpaid' CHECK (payment_status IN ('unpaid', 'awaiting_verification', 'partially_paid', 'paid', 'rejected', 'refunded')),
      payment_method TEXT NOT NULL CHECK (payment_method IN ('cod', 'bkash', 'nagad')),
      subtotal REAL NOT NULL CHECK (subtotal >= 0),
      discount REAL NOT NULL DEFAULT 0 CHECK (discount >= 0),
      delivery_fee REAL NOT NULL DEFAULT 0 CHECK (delivery_fee >= 0),
      total_amount REAL NOT NULL CHECK (total_amount >= 0),
      paid_amount REAL NOT NULL DEFAULT 0 CHECK (paid_amount >= 0),
      due_amount REAL NOT NULL DEFAULT 0 CHECK (due_amount >= 0),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id TEXT PRIMARY KEY,
      order_id TEXT NOT NULL REFERENCES online_orders(id) ON DELETE CASCADE,
      variant_id TEXT NOT NULL REFERENCES product_variants(id),
      product_id TEXT NOT NULL REFERENCES products(id),
      sku TEXT NOT NULL,
      product_name_bn TEXT NOT NULL,
      product_name_en TEXT NOT NULL,
      variant_label TEXT NOT NULL,
      qty INTEGER NOT NULL CHECK (qty > 0),
      unit_price REAL NOT NULL CHECK (unit_price >= 0),
      unit_cost_at_sale REAL NOT NULL DEFAULT 0,
      line_total REAL NOT NULL CHECK (line_total >= 0)
    );

    CREATE TABLE IF NOT EXISTS order_status_history (
      id TEXT PRIMARY KEY,
      order_id TEXT NOT NULL REFERENCES online_orders(id) ON DELETE CASCADE,
      from_status TEXT,
      to_status TEXT NOT NULL,
      note TEXT,
      changed_by TEXT REFERENCES users(id) ON DELETE SET NULL,
      changed_by_name TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS payment_submissions (
      id TEXT PRIMARY KEY,
      order_id TEXT REFERENCES online_orders(id) ON DELETE CASCADE,
      pos_sale_id TEXT,
      method TEXT NOT NULL CHECK (method IN ('cod', 'bkash', 'nagad', 'cash', 'bank', 'credit')),
      amount REAL NOT NULL CHECK (amount >= 0),
      sender_number TEXT,
      transaction_id TEXT,
      status TEXT NOT NULL CHECK (status IN ('unpaid', 'awaiting_verification', 'partially_paid', 'paid', 'rejected', 'refunded')),
      rejection_reason TEXT,
      verified_by TEXT REFERENCES users(id) ON DELETE SET NULL,
      verified_by_name TEXT,
      verified_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_active_tx_id
      ON payment_submissions (LOWER(transaction_id))
      WHERE transaction_id IS NOT NULL AND status <> 'rejected';

    CREATE TABLE IF NOT EXISTS order_requests (
      id TEXT PRIMARY KEY,
      order_id TEXT NOT NULL REFERENCES online_orders(id) ON DELETE CASCADE,
      request_type TEXT NOT NULL CHECK (request_type IN ('cancel', 'return')),
      reason TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'requested' CHECK (status IN ('requested', 'approved', 'rejected')),
      staff_note TEXT,
      restock_qty INTEGER NOT NULL DEFAULT 0,
      refund_amount REAL NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS tracking_otps (
      id TEXT PRIMARY KEY,
      order_ref TEXT NOT NULL,
      phone TEXT NOT NULL,
      otp_code TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS pos_sales (
      id TEXT PRIMARY KEY,
      invoice_no TEXT NOT NULL UNIQUE,
      client_request_id TEXT NOT NULL UNIQUE,
      customer_name TEXT,
      customer_phone TEXT,
      subtotal REAL NOT NULL CHECK (subtotal >= 0),
      discount REAL NOT NULL DEFAULT 0 CHECK (discount >= 0),
      total_amount REAL NOT NULL CHECK (total_amount >= 0),
      paid_amount REAL NOT NULL DEFAULT 0 CHECK (paid_amount >= 0),
      due_amount REAL NOT NULL DEFAULT 0 CHECK (due_amount >= 0),
      change_amount REAL NOT NULL DEFAULT 0 CHECK (change_amount >= 0),
      payment_method TEXT NOT NULL,
      payment_status TEXT NOT NULL,
      note TEXT,
      staff_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      staff_name TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS pos_sale_items (
      id TEXT PRIMARY KEY,
      pos_sale_id TEXT NOT NULL REFERENCES pos_sales(id) ON DELETE CASCADE,
      variant_id TEXT NOT NULL REFERENCES product_variants(id),
      product_id TEXT NOT NULL REFERENCES products(id),
      sku TEXT NOT NULL,
      product_name_bn TEXT NOT NULL,
      product_name_en TEXT NOT NULL,
      variant_label TEXT NOT NULL,
      qty INTEGER NOT NULL CHECK (qty > 0),
      unit_price REAL NOT NULL CHECK (unit_price >= 0),
      unit_cost_at_sale REAL NOT NULL DEFAULT 0,
      line_total REAL NOT NULL CHECK (line_total >= 0)
    );

    CREATE TABLE IF NOT EXISTS purchases (
      id TEXT PRIMARY KEY,
      purchase_ref TEXT NOT NULL UNIQUE,
      supplier_name TEXT NOT NULL,
      supplier_phone TEXT,
      purchase_date TEXT NOT NULL,
      total_amount REAL NOT NULL CHECK (total_amount >= 0),
      paid_amount REAL NOT NULL DEFAULT 0 CHECK (paid_amount >= 0),
      unpaid_amount REAL NOT NULL DEFAULT 0 CHECK (unpaid_amount >= 0),
      payment_account TEXT NOT NULL CHECK (payment_account IN ('cash', 'bkash', 'nagad', 'bank')),
      note TEXT,
      staff_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      staff_name TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS purchase_items (
      id TEXT PRIMARY KEY,
      purchase_id TEXT NOT NULL REFERENCES purchases(id) ON DELETE CASCADE,
      variant_id TEXT NOT NULL REFERENCES product_variants(id),
      sku TEXT NOT NULL,
      product_name_bn TEXT NOT NULL,
      variant_label TEXT NOT NULL,
      qty INTEGER NOT NULL CHECK (qty > 0),
      unit_cost REAL NOT NULL CHECK (unit_cost >= 0),
      line_total REAL NOT NULL CHECK (line_total >= 0)
    );

    CREATE TABLE IF NOT EXISTS stock_movements (
      id TEXT PRIMARY KEY,
      variant_id TEXT NOT NULL REFERENCES product_variants(id),
      sku TEXT NOT NULL,
      product_name_bn TEXT NOT NULL,
      variant_label TEXT NOT NULL,
      movement_type TEXT NOT NULL CHECK (movement_type IN ('purchase', 'sale', 'return', 'damage', 'adjustment', 'cancellation_reversal')),
      qty_change INTEGER NOT NULL,
      qty_before INTEGER NOT NULL,
      qty_after INTEGER NOT NULL CHECK (qty_after >= 0),
      unit_cost REAL,
      reason TEXT NOT NULL,
      reference_type TEXT,
      reference_id TEXT,
      reversed_movement_id TEXT REFERENCES stock_movements(id),
      staff_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      staff_name TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS ledger_entries (
      id TEXT PRIMARY KEY,
      ledger_type TEXT NOT NULL CHECK (ledger_type IN ('receivable', 'payable')),
      party_name TEXT NOT NULL,
      party_phone TEXT,
      source_type TEXT NOT NULL CHECK (source_type IN ('pos_sale', 'online_order', 'purchase', 'manual_opening', 'manual_due')),
      source_id TEXT,
      source_ref TEXT,
      original_amount REAL NOT NULL CHECK (original_amount > 0),
      settled_amount REAL NOT NULL DEFAULT 0 CHECK (settled_amount >= 0),
      outstanding_amount REAL NOT NULL CHECK (outstanding_amount >= 0),
      status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'partial', 'settled', 'reversed')),
      entry_date TEXT NOT NULL,
      note TEXT,
      staff_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS ledger_settlements (
      id TEXT PRIMARY KEY,
      ledger_entry_id TEXT NOT NULL REFERENCES ledger_entries(id) ON DELETE CASCADE,
      amount REAL NOT NULL,
      payment_method TEXT NOT NULL,
      account_type TEXT NOT NULL CHECK (account_type IN ('cash', 'bkash', 'nagad', 'bank')),
      reference TEXT,
      note TEXT,
      is_reversal INTEGER NOT NULL DEFAULT 0,
      reversed_settlement_id TEXT REFERENCES ledger_settlements(id),
      settlement_date TEXT NOT NULL,
      staff_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      staff_name TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS money_accounts (
      account_type TEXT PRIMARY KEY CHECK (account_type IN ('cash', 'bkash', 'nagad', 'bank')),
      label_bn TEXT NOT NULL,
      label_en TEXT NOT NULL,
      balance REAL NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS money_transactions (
      id TEXT PRIMARY KEY,
      tx_type TEXT NOT NULL CHECK (tx_type IN ('income', 'expense', 'transfer_in', 'transfer_out', 'refund', 'due_collection', 'supplier_settlement', 'sale', 'purchase')),
      account_type TEXT NOT NULL REFERENCES money_accounts(account_type),
      related_account_type TEXT REFERENCES money_accounts(account_type),
      amount REAL NOT NULL CHECK (amount > 0),
      direction TEXT NOT NULL CHECK (direction IN ('in', 'out')),
      category TEXT NOT NULL,
      description TEXT NOT NULL,
      reference_type TEXT,
      reference_id TEXT,
      tx_date TEXT NOT NULL,
      staff_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      staff_name TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS daily_cash_sessions (
      id TEXT PRIMARY KEY,
      session_date TEXT NOT NULL UNIQUE,
      opening_cash REAL NOT NULL DEFAULT 0,
      closing_cash REAL,
      expected_closing_cash REAL,
      note TEXT,
      opened_by TEXT REFERENCES users(id) ON DELETE SET NULL,
      opened_by_name TEXT NOT NULL,
      closed_by TEXT REFERENCES users(id) ON DELETE SET NULL,
      closed_by_name TEXT,
      closed_at TEXT
    );

    CREATE TABLE IF NOT EXISTS staff_activity_logs (
      id TEXT PRIMARY KEY,
      staff_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      staff_name TEXT NOT NULL,
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      details TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);
}
