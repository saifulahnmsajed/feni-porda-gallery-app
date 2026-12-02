-- Feni Porda Gallery — Atomic Transactional RPC Functions for PostgreSQL

CREATE OR REPLACE FUNCTION public.accept_online_order(
  p_order_id UUID,
  p_staff_id UUID,
  p_staff_name TEXT,
  p_note TEXT DEFAULT 'অর্ডার গ্রহণ করা হয়েছে এবং স্টক নিশ্চিত হয়েছে'
)
RETURNS public.online_orders
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_order public.online_orders;
  v_item RECORD;
  v_variant public.product_variants;
BEGIN
  SELECT * INTO v_order FROM public.online_orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found';
  END IF;

  IF v_order.status <> 'pending' THEN
    RAISE EXCEPTION 'Order is already %; stock cannot be deducted twice', v_order.status;
  END IF;

  FOR v_item IN SELECT * FROM public.order_items WHERE order_id = p_order_id LOOP
    SELECT * INTO v_variant FROM public.product_variants WHERE id = v_item.variant_id FOR UPDATE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Variant % not found', v_item.sku;
    END IF;
    IF v_variant.stock_qty < v_item.qty THEN
      RAISE EXCEPTION 'Insufficient stock for SKU % (available: %, requested: %)',
        v_variant.sku, v_variant.stock_qty, v_item.qty;
    END IF;

    UPDATE public.product_variants
    SET stock_qty = stock_qty - v_item.qty, updated_at = NOW()
    WHERE id = v_variant.id;

    UPDATE public.order_items
    SET unit_cost_at_sale = v_variant.purchase_cost
    WHERE id = v_item.id;

    INSERT INTO public.stock_movements (
      variant_id, sku, product_name_bn, variant_label, movement_type,
      qty_change, qty_before, qty_after, unit_cost, reason,
      reference_type, reference_id, staff_id, staff_name
    ) VALUES (
      v_variant.id, v_variant.sku, v_item.product_name_bn, v_item.variant_label, 'sale',
      -v_item.qty, v_variant.stock_qty, v_variant.stock_qty - v_item.qty, v_variant.purchase_cost,
      'Online order accepted: ' || v_order.order_ref,
      'online_order', v_order.id::TEXT, p_staff_id, p_staff_name
    );
  END LOOP;

  UPDATE public.online_orders
  SET status = 'accepted', updated_at = NOW()
  WHERE id = p_order_id
  RETURNING * INTO v_order;

  INSERT INTO public.order_status_history (order_id, from_status, to_status, note, changed_by, changed_by_name)
  VALUES (p_order_id, 'pending', 'accepted', p_note, p_staff_id, p_staff_name);

  RETURN v_order;
END;
$$;
