-- Feni Porda Gallery — Row-Level Security (RLS) & Storage Policies

CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS TEXT
LANGUAGE SQL
STABLE
SECURITY DEFINER
AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid() AND is_active = TRUE;
$$;

CREATE OR REPLACE FUNCTION public.is_staff()
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
AS $$
  SELECT COALESCE(public.current_user_role() IN ('owner', 'salesperson', 'inventory_staff'), FALSE);
$$;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saved_addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shop_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.online_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pos_sales ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pos_sale_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purchases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purchase_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ledger_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ledger_settlements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.money_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.money_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_cash_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_activity_logs ENABLE ROW LEVEL SECURITY;

-- Profiles: users read/update own profile; owner manages all
CREATE POLICY "profiles_self_read" ON public.profiles
  FOR SELECT USING (id = auth.uid() OR public.current_user_role() = 'owner');

CREATE POLICY "profiles_owner_manage" ON public.profiles
  FOR ALL USING (public.current_user_role() = 'owner');

-- Saved addresses: owner of address only
CREATE POLICY "addresses_own" ON public.saved_addresses
  FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- Shop settings: public read, owner write
CREATE POLICY "settings_public_read" ON public.shop_settings
  FOR SELECT USING (TRUE);

CREATE POLICY "settings_owner_write" ON public.shop_settings
  FOR UPDATE USING (public.current_user_role() = 'owner');

-- Products: public sees active products only; staff sees all
CREATE POLICY "products_public_active_read" ON public.products
  FOR SELECT USING (status = 'active' OR public.is_staff());

CREATE POLICY "products_staff_manage" ON public.products
  FOR ALL USING (public.current_user_role() IN ('owner', 'inventory_staff'));

-- Variants: restrict raw table to staff so purchase_cost is never exposed to customers;
-- customers read public_product_variants view or through server API.
CREATE POLICY "variants_staff_only" ON public.product_variants
  FOR ALL USING (public.is_staff());

-- Orders: customers read only their own orders; staff reads all
CREATE POLICY "orders_customer_own_read" ON public.online_orders
  FOR SELECT USING (customer_id = auth.uid() OR public.is_staff());

CREATE POLICY "orders_staff_update" ON public.online_orders
  FOR UPDATE USING (public.current_user_role() IN ('owner', 'salesperson'));

CREATE POLICY "order_items_read" ON public.order_items
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.online_orders o
      WHERE o.id = order_items.order_id AND (o.customer_id = auth.uid() OR public.is_staff())
    )
  );

CREATE POLICY "order_history_read" ON public.order_status_history
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.online_orders o
      WHERE o.id = order_status_history.order_id AND (o.customer_id = auth.uid() OR public.is_staff())
    )
  );

CREATE POLICY "payments_read" ON public.payment_submissions
  FOR SELECT USING (
    public.is_staff() OR EXISTS (
      SELECT 1 FROM public.online_orders o
      WHERE o.id = payment_submissions.order_id AND o.customer_id = auth.uid()
    )
  );

-- Staff-only financial & inventory tables
CREATE POLICY "pos_staff_access" ON public.pos_sales
  FOR ALL USING (public.current_user_role() IN ('owner', 'salesperson'));

CREATE POLICY "pos_items_staff_access" ON public.pos_sale_items
  FOR ALL USING (public.current_user_role() IN ('owner', 'salesperson'));

CREATE POLICY "purchases_staff_access" ON public.purchases
  FOR ALL USING (public.current_user_role() IN ('owner', 'inventory_staff'));

CREATE POLICY "purchase_items_staff_access" ON public.purchase_items
  FOR ALL USING (public.current_user_role() IN ('owner', 'inventory_staff'));

CREATE POLICY "stock_movements_staff_read" ON public.stock_movements
  FOR SELECT USING (public.is_staff());

CREATE POLICY "ledger_staff_access" ON public.ledger_entries
  FOR ALL USING (public.current_user_role() IN ('owner', 'salesperson'));

CREATE POLICY "ledger_settlements_staff_access" ON public.ledger_settlements
  FOR ALL USING (public.current_user_role() IN ('owner', 'salesperson'));

CREATE POLICY "money_accounts_owner_sales" ON public.money_accounts
  FOR ALL USING (public.current_user_role() IN ('owner', 'salesperson'));

CREATE POLICY "money_tx_owner_sales" ON public.money_transactions
  FOR ALL USING (public.current_user_role() IN ('owner', 'salesperson'));

CREATE POLICY "daily_cash_owner_sales" ON public.daily_cash_sessions
  FOR ALL USING (public.current_user_role() IN ('owner', 'salesperson'));

CREATE POLICY "activity_logs_staff_read" ON public.staff_activity_logs
  FOR SELECT USING (public.is_staff());
